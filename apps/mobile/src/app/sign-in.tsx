import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/button';
import { TermsSheet } from '@/components/terms-sheet';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'sign-in' | 'sign-up' | null>(null);
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [showTerms, setShowTerms] = useState(false);

  const signIn = async () => {
    setBusy('sign-in');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setBusy(null);
    if (error) Alert.alert('Could not sign in', error.message);
  };

  const signUp = async () => {
    setBusy('sign-up');
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    setBusy(null);
    if (error) {
      Alert.alert('Could not create account', error.message);
    } else if (!data.session) {
      Alert.alert('Check your email', 'Tap the link we sent you, then come back and sign in.');
      setMode('sign-in');
    }
  };

  const ready = email.includes('@') && password.length >= 8;

  return (
    <ThemedView style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.content}>
          <View style={styles.heading}>
            <ThemedText type="subtitle">Shopfront</ThemedText>
            <ThemedText themeColor="textSecondary">
              Watch local businesses at work. Tap to book or get a quote.
            </ThemedText>
          </View>

          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
          <TextField
            label="Password (at least 8 characters)"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password"
          />

          {mode === 'sign-in' ? (
            <>
              <Button title="Sign in" onPress={signIn} busy={busy === 'sign-in'} disabled={!ready} />
              <Button title="Create an account" variant="secondary" onPress={() => setMode('sign-up')} />
            </>
          ) : (
            <>
              <Button title="Create account" onPress={signUp} busy={busy === 'sign-up'} disabled={!ready} />
              <Button title="I already have an account" variant="secondary" onPress={() => setMode('sign-in')} />
            </>
          )}

          <ThemedText type="linkPrimary" style={styles.terms} onPress={() => setShowTerms(true)}>
            Rules and terms
          </ThemedText>
          <TermsSheet visible={showTerms} onClose={() => setShowTerms(false)} />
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
  content: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.three,
  },
  heading: {
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  terms: {
    textAlign: 'center',
  },
});
