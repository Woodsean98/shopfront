import { supabase } from '@/lib/supabase';
import type { Business, ButtonLabel, Lead, LeadStatus, ReportReason, VideoCard, VideoStatus } from '@/lib/types';

const businessColumns = 'id, owner_id, name, category, town, description, website, button_label';

const leadColumns =
  'id, business_id, video_id, customer_id, referrer_id, name, phone, message, status, created_at, updated_at, ' +
  'business:businesses(id, name), referrer:profiles!leads_referrer_id_fkey(display_name)';

// ---------------------------------------------------------------------------
// Videos
// ---------------------------------------------------------------------------

// The public web address of a file in the videos bucket.
export function fileUrl(path: string): string {
  return supabase.storage.from('videos').getPublicUrl(path).data.publicUrl;
}

// Newest first. Pass the created_at of the last video you have to get the next page.
export async function listFeed(before?: string, limit = 8): Promise<VideoCard[]> {
  let query = supabase
    .from('video_cards')
    .select('*')
    .eq('status', 'live')
    .order('created_at', { ascending: false })
    .limit(limit);
  if (before) query = query.lt('created_at', before);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as VideoCard[];
}

// A business's videos. The owner also sees ones that have been taken down.
export async function listBusinessVideos(businessId: string, includeTakenDown = false): Promise<VideoCard[]> {
  let query = supabase
    .from('video_cards')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(60);
  if (!includeTakenDown) query = query.eq('status', 'live');
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as VideoCard[];
}

// Everything one person has posted, including ones that have been taken down.
export async function listVideosBy(authorId: string): Promise<VideoCard[]> {
  const { data, error } = await supabase
    .from('video_cards')
    .select('*')
    .eq('author_id', authorId)
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw error;
  return (data ?? []) as VideoCard[];
}

export async function getVideo(id: string): Promise<VideoCard | null> {
  const { data, error } = await supabase.from('video_cards').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as VideoCard | null) ?? null;
}

export async function createVideo(input: {
  businessId: string;
  storagePath: string;
  thumbnailPath: string | null;
  caption: string;
  durationMs: number | null;
}): Promise<void> {
  const { error } = await supabase.from('videos').insert({
    business_id: input.businessId,
    storage_path: input.storagePath,
    thumbnail_path: input.thumbnailPath,
    caption: input.caption.trim() || null,
    duration_ms: input.durationMs,
  });
  if (error) throw error;
}

export async function setVideoStatus(videoId: string, status: VideoStatus): Promise<void> {
  const { error } = await supabase.from('videos').update({ status }).eq('id', videoId);
  if (error) throw error;
}

export async function deleteVideo(video: Pick<VideoCard, 'id' | 'storage_path' | 'thumbnail_path'>): Promise<void> {
  const { error } = await supabase.from('videos').delete().eq('id', video.id);
  if (error) throw error;
  // Clear the files up afterwards. If this fails the video is still gone from the app.
  const paths = [video.storage_path, video.thumbnail_path].filter((path): path is string => !!path);
  await supabase.storage.from('videos').remove(paths);
}

export async function setLiked(videoId: string, userId: string, liked: boolean): Promise<void> {
  if (liked) {
    const { error } = await supabase.from('likes').insert({ video_id: videoId });
    // 23505 means it was already liked, which is fine.
    if (error && error.code !== '23505') throw error;
  } else {
    const { error } = await supabase.from('likes').delete().eq('video_id', videoId).eq('user_id', userId);
    if (error) throw error;
  }
}

// ---------------------------------------------------------------------------
// Profiles and businesses
// ---------------------------------------------------------------------------

export async function createProfile(displayName: string, town: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .insert({ display_name: displayName.trim(), town: town.trim() || null });
  // 23505 means the profile is already there (a second tap on Continue), which is fine.
  if (error && error.code !== '23505') throw error;
}

export async function updateProfile(userId: string, displayName: string, town: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ display_name: displayName.trim(), town: town.trim() || null })
    .eq('id', userId);
  if (error) throw error;
}

export type BusinessInput = {
  name: string;
  category: string;
  town: string;
  description: string;
  website: string;
  buttonLabel: ButtonLabel;
};

function businessRow(input: BusinessInput) {
  return {
    name: input.name.trim(),
    category: input.category,
    town: input.town.trim(),
    description: input.description.trim() || null,
    website: input.website.trim() || null,
    button_label: input.buttonLabel,
  };
}

export async function createBusiness(input: BusinessInput): Promise<void> {
  const { error } = await supabase.from('businesses').insert(businessRow(input));
  // 23505 means this login already has its business, so there is nothing more to do.
  if (error && error.code !== '23505') throw error;
}

export async function updateBusiness(businessId: string, input: BusinessInput): Promise<void> {
  const { error } = await supabase.from('businesses').update(businessRow(input)).eq('id', businessId);
  if (error) throw error;
}

export async function getBusiness(id: string): Promise<Business | null> {
  const { data, error } = await supabase.from('businesses').select(businessColumns).eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as Business | null) ?? null;
}

// Find businesses by name, town or type of work.
export async function searchBusinesses(text: string, category?: string): Promise<Business[]> {
  let query = supabase.from('businesses').select(businessColumns).order('name').limit(40);
  // Strip anything that has a special meaning in the search filter.
  const cleaned = text.replace(/[^\p{L}\p{N} '&-]/gu, ' ').trim();
  if (cleaned.length > 0) {
    const pattern = `%${cleaned}%`;
    query = query.or(`name.ilike."${pattern}",town.ilike."${pattern}",category.ilike."${pattern}"`);
  }
  if (category) query = query.eq('category', category);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as Business[];
}

// ---------------------------------------------------------------------------
// Leads
// ---------------------------------------------------------------------------

export async function sendLead(input: {
  businessId: string;
  videoId: string | null;
  name: string;
  phone: string;
  message: string;
}): Promise<void> {
  const { error } = await supabase.from('leads').insert({
    business_id: input.businessId,
    video_id: input.videoId,
    name: input.name.trim(),
    phone: input.phone.trim(),
    message: input.message.trim() || null,
  });
  if (error) throw error;
}

// Leads sent to a business, newest first.
export async function listBusinessLeads(businessId: string): Promise<Lead[]> {
  const { data, error } = await supabase
    .from('leads')
    .select(leadColumns)
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (error) throw error;
  return (data ?? []) as unknown as Lead[];
}

// Enquiries this person has sent to businesses.
export async function listMyEnquiries(userId: string): Promise<Lead[]> {
  const { data, error } = await supabase
    .from('leads')
    .select(leadColumns)
    .eq('customer_id', userId)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return (data ?? []) as unknown as Lead[];
}

export async function getLead(id: string): Promise<Lead | null> {
  const { data, error } = await supabase.from('leads').select(leadColumns).eq('id', id).maybeSingle();
  if (error) throw error;
  return (data as unknown as Lead | null) ?? null;
}

export async function setLeadStatus(leadId: string, status: LeadStatus): Promise<void> {
  const { error } = await supabase.from('leads').update({ status }).eq('id', leadId);
  if (error) throw error;
}

export async function countNewLeads(businessId: string): Promise<number> {
  const { count, error } = await supabase
    .from('leads')
    .select('id', { count: 'exact', head: true })
    .eq('business_id', businessId)
    .eq('status', 'new');
  if (error) throw error;
  return count ?? 0;
}

// Calls back whenever a new lead arrives for this business. Returns a function that stops listening.
export function watchNewLeads(businessId: string, onLead: () => void): () => void {
  const channel = supabase
    .channel(`leads-${businessId}`)
    .on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'leads', filter: `business_id=eq.${businessId}` },
      () => onLead()
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}

// ---------------------------------------------------------------------------
// Safety
// ---------------------------------------------------------------------------

export async function reportVideo(videoId: string, reason: ReportReason, details: string): Promise<void> {
  const { error } = await supabase
    .from('reports')
    .insert({ video_id: videoId, reason, details: details.trim() || null });
  // 23505 means this person already reported this video, which is fine.
  if (error && error.code !== '23505') throw error;
}

export async function blockPerson(userId: string): Promise<void> {
  const { error } = await supabase.from('blocks').insert({ blocked_id: userId });
  if (error && error.code !== '23505') throw error;
}

export async function unblockPerson(myId: string, userId: string): Promise<void> {
  const { error } = await supabase.from('blocks').delete().eq('blocker_id', myId).eq('blocked_id', userId);
  if (error) throw error;
}

export async function listBlocked(myId: string): Promise<{ id: string; display_name: string }[]> {
  const { data, error } = await supabase
    .from('blocks')
    .select('blocked:profiles!blocks_blocked_id_fkey(id, display_name)')
    .eq('blocker_id', myId);
  if (error) throw error;
  const rows = (data ?? []) as unknown as { blocked: { id: string; display_name: string } | null }[];
  return rows.map((row) => row.blocked).filter((person): person is { id: string; display_name: string } => !!person);
}

export async function deleteMyAccount(): Promise<void> {
  const { error } = await supabase.rpc('delete_my_account');
  if (error) throw error;
  await supabase.auth.signOut();
}
