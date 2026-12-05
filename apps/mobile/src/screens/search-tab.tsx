import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { categories } from '@/constants/categories';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { searchBusinesses } from '@/lib/api';
import { errorMessage } from '@/lib/format';
import type { Business } from '@/lib/types';

// Find a business by name, town or type of work.
export function SearchTab() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const [results, setResults] = useState<Business[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Wait a moment after typing stops before searching.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const found = await searchBusinesses(text, category ?? undefined);
        if (!cancelled) {
          setResults(found);
          setError(null);
        }
      } catch (err) {
        if (!cancelled) setError(errorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [text, category]);

  return (
    <ThemedView style={[styles.screen, { paddingTop: insets.top + Spacing.two }]}>
      <View style={styles.header}>
        <TextField
          label="Search businesses"
          value={text}
          onChangeText={setText}
          placeholder="Name, town or type of work"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {categories.map((item) => {
            const selected = item === category;
            return (
              <Pressable
                key={item}
                onPress={() => setCategory(selected ? null : item)}
                style={[styles.chip, { backgroundColor: selected ? theme.accent : theme.backgroundElement }]}>
                <ThemedText type="small" style={{ color: selected ? theme.onAccent : theme.text }}>
                  {item}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
      <FlatList
        data={results}
        keyExtractor={(business) => business.id}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <ThemedText themeColor="textSecondary" style={styles.empty}>
            {loading ? 'Searching…' : (error ?? 'No businesses found. Try a different word or town.')}
          </ThemedText>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => router.push({ pathname: '/business/[id]', params: { id: item.id } })}
            style={[styles.card, { backgroundColor: theme.backgroundElement }]}>
            <ThemedText type="smallBold">{item.name}</ThemedText>
            <ThemedText type="small" themeColor="textSecondary">
              {item.category} · {item.town}
            </ThemedText>
            {!!item.description && (
              <ThemedText type="small" numberOfLines={2}>
                {item.description}
              </ThemedText>
            )}
          </Pressable>
        )}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    paddingHorizontal: Spacing.three,
  },
  chips: {
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    gap: Spacing.two,
  },
  chip: {
    borderRadius: 20,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  list: {
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.four,
    gap: Spacing.two,
  },
  card: {
    borderRadius: 12,
    padding: Spacing.three,
    gap: Spacing.one,
  },
  empty: {
    textAlign: 'center',
    marginTop: Spacing.five,
  },
});
