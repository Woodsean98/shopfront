import { router, Stack } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';

import { BusinessForm, businessIsReady, businessToInput, emptyBusiness } from '@/components/business-form';
import { Button } from '@/components/button';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { createBusiness, updateBusiness, type BusinessInput } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/format';

// Add a business to your account, or change the details of the one you have.
export default function EditBusinessScreen() {
  const { business, refresh } = useAuth();
  const [value, setValue] = useState<BusinessInput>(business ? businessToInput(business) : emptyBusiness);
  const [busy, setBusy] = useState(false);

  const save = async () => {
    setBusy(true);
    try {
      if (business) {
        await updateBusiness(business.id, value);
      } else {
        await createBusiness(value);
      }
      await refresh();
      router.back();
    } catch (err) {
      Alert.alert('Not saved', errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ThemedView style={styles.screen}>
      <Stack.Screen options={{ title: business ? 'Edit your business' : 'Add your business' }} />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {!business && (
            <ThemedText themeColor="textSecondary">
              Once this is saved you can post videos for your business and enquiries come straight to your Leads tab.
            </ThemedText>
          )}
          <BusinessForm value={value} onChange={setValue} />
          <Button
            title={business ? 'Save changes' : 'Add business'}
            onPress={save}
            busy={busy}
            disabled={!businessIsReady(value)}
          />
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
});
