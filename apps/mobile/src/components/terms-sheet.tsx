import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';

// PLACEHOLDER WORDING. Before the app goes on the App Store this needs replacing
// with proper terms of use and a privacy policy, with a real contact address.
const sections: { title: string; points: string[] }[] = [
  {
    title: 'What Shopfront is',
    points: [
      'Short videos about real businesses. Every video is tagged to the business it is about.',
      'Tap the button under a video to send that business your name, number and message.',
    ],
  },
  {
    title: 'What you can post',
    points: [
      'Your own videos, about a business you run or have genuinely used.',
      'Honest content. No fake reviews, and nothing that misleads people about a business.',
    ],
  },
  {
    title: 'What is not allowed',
    points: [
      'Abuse, threats, hate or harassment of any kind.',
      'Sexual, violent or illegal content.',
      'Spam, scams or pretending to be a person or business you are not.',
      'Other people’s videos, music or private details without permission.',
    ],
  },
  {
    title: 'If you see something wrong',
    points: [
      'Tap the three dots on any video to report it or block the person who posted it.',
      'Reported videos are reviewed, and ones that break these rules are removed. Accounts that keep breaking them are removed too.',
    ],
  },
  {
    title: 'Your details',
    points: [
      'When you send an enquiry, your name, phone number and message go to that business only.',
      'You can delete your account, with your videos and business, at any time in Settings.',
    ],
  },
];

type TermsSheetProps = {
  visible: boolean;
  onClose: () => void;
};

// The rules and terms, shown over whatever screen asked for them.
// It is a pop-over rather than a screen of its own so it can never be the first thing the app opens on.
export function TermsSheet({ visible, onClose }: TermsSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <ThemedView style={[styles.screen, { paddingTop: insets.top + Spacing.three }]}>
        <View style={styles.header}>
          <ThemedText type="smallBold" style={styles.title}>
            Rules and terms
          </ThemedText>
          <ThemedText type="linkPrimary" onPress={onClose} accessibilityRole="button">
            Close
          </ThemedText>
        </View>
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + Spacing.four }]}>
          {sections.map((section) => (
            <View key={section.title} style={styles.section}>
              <ThemedText type="smallBold">{section.title}</ThemedText>
              {section.points.map((point) => (
                <ThemedText key={point} type="small">
                  • {point}
                </ThemedText>
              ))}
            </View>
          ))}
          <ThemedText type="small" themeColor="textSecondary">
            By using Shopfront you agree to follow these rules.
          </ThemedText>
        </ScrollView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.three,
  },
  title: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.three,
    gap: Spacing.four,
  },
  section: {
    gap: Spacing.one,
  },
});
