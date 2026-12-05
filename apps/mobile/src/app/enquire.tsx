import AsyncStorage from '@react-native-async-storage/async-storage';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/button';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { sendLead } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/format';

// Remembers the phone number so people only type it once.
const PHONE_KEY = 'shopfront.enquiry-phone';

// The form a viewer fills in after tapping the button under a video.
export default function EnquireScreen() {
  const params = useLocalSearchParams<{
    businessId: string;
    businessName?: string;
    buttonLabel?: string;
    videoId?: string;
  }>();
  const { profile } = useAuth();
  const businessName = params.businessName ?? 'this business';
  const title = params.buttonLabel ?? 'Enquire';

  const [name, setName] = useState(profile?.display_name ?? '');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(PHONE_KEY)
      .then((saved) => {
        if (saved) setPhone((current) => current || saved);
      })
      .catch(() => {});
  }, []);

  const digits = phone.replace(/\D/g, '');
  const ready = name.trim().length >= 2 && digits.length >= 7 && phone.trim().length <= 20;

  const send = async () => {
    setBusy(true);
    try {
      await sendLead({
        businessId: params.businessId,
        videoId: params.videoId ?? null,
        name,
        phone,
        message,
      });
      AsyncStorage.setItem(PHONE_KEY, phone.trim()).catch(() => {});
      setSent(true);
    } catch (err) {
      Alert.alert('Not sent', errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <ThemedView style={styles.done}>
        <Stack.Screen options={{ title: 'Sent' }} />
        <ThemedText type="subtitle">Sent</ThemedText>
        <ThemedText themeColor="textSecondary" style={styles.doneText}>
          {businessName} has your details and will be in touch.
        </ThemedText>
        <Button title="Back to videos" onPress={() => router.back()} style={styles.doneButton} />
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen options={{ title }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.heading}>
            <ThemedText type="smallBold">{businessName}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              Leave your details and they will get back to you.
            </ThemedText>
          </View>

          <TextField
            label="Your name"
            value={name}
            onChangeText={setName}
            maxLength={60}
            autoCapitalize="words"
            autoComplete="name"
          />
          <TextField
            label="Phone number"
            value={phone}
            onChangeText={setPhone}
            maxLength={20}
            keyboardType="phone-pad"
            autoComplete="tel"
          />
          <TextField
            label="What do you need? (optional)"
            value={message}
            onChangeText={setMessage}
            maxLength={1000}
            multiline
            style={styles.multiline}
          />

          <Button title={`Send to ${businessName}`} onPress={send} busy={busy} disabled={!ready} />
          <ThemedText type="small" themeColor="textSecondary">
            Your name, number and message are shared with {businessName} only.
          </ThemedText>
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
    gap: Spacing.three,
  },
  heading: {
    gap: Spacing.one,
  },
  multiline: {
    minHeight: 110,
    paddingTop: Spacing.two,
    textAlignVertical: 'top',
  },
  done: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.four,
    gap: Spacing.two,
  },
  doneText: {
    textAlign: 'center',
  },
  doneButton: {
    alignSelf: 'stretch',
    marginTop: Spacing.three,
  },
});
