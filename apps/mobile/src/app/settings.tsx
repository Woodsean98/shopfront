import { useCallback, useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { TermsSheet } from '@/components/terms-sheet';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { deleteMyAccount, listBlocked, unblockPerson, updateProfile } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { feedEvents } from '@/lib/events';
import { errorMessage } from '@/lib/format';
import { supabase } from '@/lib/supabase';

export default function SettingsScreen() {
  const theme = useTheme();
  const { profile, session, refresh } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [town, setTown] = useState(profile?.town ?? '');
  const [blocked, setBlocked] = useState<{ id: string; display_name: string }[]>([]);
  const [busy, setBusy] = useState<'save' | 'delete' | null>(null);
  const [showTerms, setShowTerms] = useState(false);

  const myId = profile?.id ?? null;

  const loadBlocked = useCallback(async () => {
    if (!myId) return;
    try {
      setBlocked(await listBlocked(myId));
    } catch {
      // Leave the list empty if it cannot be loaded.
    }
  }, [myId]);

  useEffect(() => {
    loadBlocked();
  }, [loadBlocked]);

  const save = async () => {
    if (!myId) return;
    setBusy('save');
    try {
      await updateProfile(myId, displayName, town);
      await refresh();
      Alert.alert('Saved');
    } catch (err) {
      Alert.alert('Not saved', errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const unblock = async (userId: string) => {
    if (!myId) return;
    try {
      await unblockPerson(myId, userId);
      setBlocked((list) => list.filter((person) => person.id !== userId));
      feedEvents.emit({ type: 'refresh' });
    } catch (err) {
      Alert.alert('Could not unblock', errorMessage(err));
    }
  };

  const deleteAccount = () => {
    Alert.alert(
      'Delete your account?',
      'This removes your login, your videos and your business from Shopfront for good. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete my account',
          style: 'destructive',
          onPress: async () => {
            setBusy('delete');
            try {
              await deleteMyAccount();
            } catch (err) {
              setBusy(null);
              Alert.alert('Could not delete your account', errorMessage(err));
            }
          },
        },
      ]
    );
  };

  const changed = displayName.trim() !== (profile?.display_name ?? '') || town.trim() !== (profile?.town ?? '');

  return (
    <ThemedView style={styles.screen}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.section}>
            <ThemedText type="smallBold">Your details</ThemedText>
            <TextField
              label="Your name"
              value={displayName}
              onChangeText={setDisplayName}
              maxLength={40}
              autoCapitalize="words"
            />
            <TextField label="Your town" value={town} onChangeText={setTown} maxLength={60} autoCapitalize="words" />
            <Button
              title="Save"
              onPress={save}
              busy={busy === 'save'}
              disabled={!changed || displayName.trim().length < 2 || !!busy}
            />
            <ThemedText type="small" themeColor="textSecondary">
              Signed in as {session?.user.email ?? 'unknown'}
            </ThemedText>
          </View>

          <View style={styles.section}>
            <ThemedText type="smallBold">People you have blocked</ThemedText>
            {blocked.length === 0 ? (
              <ThemedText type="small" themeColor="textSecondary">
                Nobody. To block someone, tap the three dots on one of their videos.
              </ThemedText>
            ) : (
              blocked.map((person) => (
                <View key={person.id} style={[styles.row, { backgroundColor: theme.backgroundElement }]}>
                  <ThemedText style={styles.rowText}>{person.display_name}</ThemedText>
                  <ThemedText type="linkPrimary" onPress={() => unblock(person.id)}>
                    Unblock
                  </ThemedText>
                </View>
              ))
            )}
          </View>

          <View style={styles.section}>
            <Button title="Rules and terms" variant="secondary" onPress={() => setShowTerms(true)} />
            <TermsSheet visible={showTerms} onClose={() => setShowTerms(false)} />
            <Button title="Sign out" variant="secondary" onPress={() => supabase.auth.signOut()} disabled={!!busy} />
            <ThemedText
              style={[styles.delete, { color: theme.danger }]}
              onPress={busy ? undefined : deleteAccount}
              accessibilityRole="button">
              {busy === 'delete' ? 'Deleting…' : 'Delete my account'}
            </ThemedText>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    padding: Spacing.three,
    gap: Spacing.five,
  },
  section: {
    gap: Spacing.two,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    gap: Spacing.two,
  },
  rowText: {
    flex: 1,
  },
  delete: {
    textAlign: 'center',
    paddingVertical: Spacing.three,
  },
});
