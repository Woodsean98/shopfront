export type Profile = {
  id: string;
  display_name: string;
  town: string | null;
  is_admin: boolean;
};

export type ButtonLabel = 'Enquire' | 'Book' | 'Get a quote';

export const buttonLabels: ButtonLabel[] = ['Enquire', 'Book', 'Get a quote'];

export type Business = {
  id: string;
  owner_id: string;
  name: string;
  category: string;
  town: string;
  description: string | null;
  website: string | null;
  button_label: ButtonLabel;
};

export type VideoStatus = 'live' | 'hidden' | 'removed';

// One row of the video_cards view: everything a video shows on screen.
export type VideoCard = {
  id: string;
  storage_path: string;
  thumbnail_path: string | null;
  caption: string | null;
  status: VideoStatus;
  created_at: string;
  like_count: number;
  lead_count: number;
  liked: boolean;
  author_id: string;
  author_name: string;
  business_id: string;
  business_name: string;
  business_category: string;
  business_town: string;
  business_owner_id: string;
  button_label: ButtonLabel;
};

export type LeadStatus = 'new' | 'contacted' | 'won' | 'lost';

export const leadStatuses: LeadStatus[] = ['new', 'contacted', 'won', 'lost'];

export const leadStatusLabels: Record<LeadStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  won: 'Won',
  lost: 'Lost',
};

export type Lead = {
  id: string;
  business_id: string;
  video_id: string | null;
  customer_id: string | null;
  referrer_id: string | null;
  name: string;
  phone: string;
  message: string | null;
  status: LeadStatus;
  created_at: string;
  updated_at: string;
  business?: { id: string; name: string } | null;
  referrer?: { display_name: string } | null;
};

export type ReportReason = 'spam' | 'misleading' | 'offensive' | 'unsafe' | 'not_theirs' | 'other';

export const reportReasons: { value: ReportReason; label: string }[] = [
  { value: 'spam', label: 'Spam or a scam' },
  { value: 'misleading', label: 'Misleading' },
  { value: 'offensive', label: 'Offensive or abusive' },
  { value: 'unsafe', label: 'Dangerous or illegal' },
  { value: 'not_theirs', label: 'Not their video or business' },
  { value: 'other', label: 'Something else' },
];
