import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BusinessForm, businessIsReady, emptyBusiness } from '@/components/business-form';
import { Button } from '@/components/button';
import { ChoiceChips } from '@/components/choice-chips';
import { TermsSheet } from '@/components/terms-sheet';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { createBusiness, createProfile, type BusinessInput } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/format';
import { supabase } from '@/lib/supabase';

type AccountKind = 'personal' | 'business';

// Shown once, straight after someone creates a login.
export default function OnboardingScreen() {
  const { refresh } = useAuth();
  const [kind, setKind] = useState<AccountKind>('personal');
  const [displayName, setDisplayName] = useState('');
  const [town, setTown] = useState('');
  const [business, setBusiness] = useState<BusinessInput>(emptyBusiness);
  const [busy, setBusy] = useState(false);
  const [showTerms, setShowTerms] = useState(false);

  const ready = displayName.trim().length >= 2 && (kind === 'personal' || businessIsReady(business));

  const finish = async () => {
    setBusy(true);
    try {
      await createProfile(displayName, kind === 'business' ? business.town : town);
      if (kind === 'business') {
        try {
          await createBusiness(business);
        } catch (err) {
          // The account exists, so let them in and they can add the business from their profile.
          Alert.alert('Account created, but the business was not saved', errorMessage(err));
        }
      }
      await refresh();
    } catch (err) {
      Alert.alert('Could not finish setting up', errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.keyboard}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View style={styles.heading}>
              <ThemedText type="subtitle">Welcome</ThemedText>
              <ThemedText themeColor="textSecondary">A few details and you are in.</ThemedText>
            </View>

            <ChoiceChips
              label="What are you here for?"
              options={[
                { value: 'personal', label: 'Watching and booking' },
                { value: 'business', label: 'I have a business' },
              ]}
              value={kind}
              onChange={setKind}
            />

            <TextField
              label={kind === 'business' ? 'Your own name' : 'Your name (shown on your videos)'}
              value={displayName}
              onChangeText={setDisplayName}
              maxLength={40}
              autoCapitalize="words"
              autoComplete="name"
            />

            {kind === 'personal' ? (
              <TextField
                label="Your town (optional)"
                value={town}
                onChangeText={setTown}
                maxLength={60}
                autoCapitalize="words"
              />
            ) : (
              <BusinessForm value={business} onChange={setBusiness} />
            )}

            <ThemedText type="small" themeColor="textSecondary">
              By continuing you agree to the{' '}
              <ThemedText type="small" style={styles.link} onPress={() => setShowTerms(true)}>
                rules and terms
              </ThemedText>
              . No abusive, misleading or illegal content. Videos that break the rules are removed.
            </ThemedText>

            <Button title="Continue" onPress={finish} busy={busy} disabled={!ready} />
            <Button title="Sign out" variant="secondary" onPress={() => supabase.auth.signOut()} />
            <TermsSheet visible={showTerms} onClose={() => setShowTerms(false)} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
    alignItems: 'center',
  },
  keyboard: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  content: {
    padding: Spacing.four,
    gap: Spacing.three,
  },
  heading: {
    gap: Spacing.two,
    marginBottom: Spacing.two,
  },
  link: {
    color: '#3c87f7',
  },
});
