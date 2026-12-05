import { router, useFocusEffect } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors } from '@/constants/theme';
import { countNewLeads, watchNewLeads } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { FeedTab } from '@/screens/feed-tab';
import { InboxTab } from '@/screens/inbox-tab';
import { ProfileTab } from '@/screens/profile-tab';
import { SearchTab } from '@/screens/search-tab';

type Tab = 'feed' | 'search' | 'inbox' | 'profile';

// The main screen: the swipe feed plus the bar along the bottom.
// Each tab stays loaded once opened, so switching back does not lose your place.
export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { business } = useAuth();
  const [tab, setTab] = useState<Tab>('feed');
  const [opened, setOpened] = useState<Tab[]>(['feed']);
  const [focused, setFocused] = useState(true);
  const [version, setVersion] = useState(0);
  const [newLeads, setNewLeads] = useState(0);

  const businessId = business?.id ?? null;

  const loadNewLeads = useCallback(async () => {
    if (!businessId) {
      setNewLeads(0);
      return;
    }
    try {
      setNewLeads(await countNewLeads(businessId));
    } catch {
      // The badge is a nicety; ignore a failed count.
    }
  }, [businessId]);

  // Coming back from another screen (a lead, the post screen) reloads the lists.
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      setVersion((value) => value + 1);
      loadNewLeads();
      return () => setFocused(false);
    }, [loadNewLeads])
  );

  // A new lead shows up straight away while the app is open.
  useEffect(() => {
    if (!businessId) return;
    return watchNewLeads(businessId, () => {
      setVersion((value) => value + 1);
      loadNewLeads();
    });
  }, [businessId, loadNewLeads]);

  const open = (next: Tab) => {
    setTab(next);
    setOpened((list) => (list.includes(next) ? list : [...list, next]));
    setVersion((value) => value + 1);
  };

  const barItem = (target: Tab, label: string, badge = 0) => {
    const selected = tab === target;
    return (
      <Pressable
        key={target}
        onPress={() => open(target)}
        style={styles.barItem}
        accessibilityRole="tab"
        accessibilityState={{ selected }}>
        <Text style={[styles.barLabel, selected && styles.barLabelSelected]}>{label}</Text>
        {badge > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
      </Pressable>
    );
  };

  return (
    <View style={styles.screen}>
      <StatusBar style={tab === 'feed' ? 'light' : 'auto'} />
      <View style={styles.body}>
        <View style={[styles.pane, tab !== 'feed' && styles.hidden]}>
          <FeedTab active={focused && tab === 'feed'} />
        </View>
        {opened.includes('search') && (
          <View style={[styles.pane, tab !== 'search' && styles.hidden]}>
            <SearchTab />
          </View>
        )}
        {opened.includes('inbox') && (
          <View style={[styles.pane, tab !== 'inbox' && styles.hidden]}>
            <InboxTab version={version} />
          </View>
        )}
        {opened.includes('profile') && (
          <View style={[styles.pane, tab !== 'profile' && styles.hidden]}>
            <ProfileTab version={version} />
          </View>
        )}
      </View>

      <View style={[styles.bar, { paddingBottom: insets.bottom }]}>
        {barItem('feed', 'Home')}
        {barItem('search', 'Search')}
        <Pressable
          onPress={() => router.push('/post')}
          style={styles.barItem}
          accessibilityRole="button"
          accessibilityLabel="Post a video">
          <View style={styles.postButton}>
            <Text style={styles.postPlus}>+</Text>
          </View>
        </Pressable>
        {barItem('inbox', business ? 'Leads' : 'Enquiries', newLeads)}
        {barItem('profile', 'Profile')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000000',
  },
  body: {
    flex: 1,
  },
  pane: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
  },
  hidden: {
    display: 'none',
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: '#0b0b0c',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.15)',
  },
  barItem: {
    flex: 1,
    height: 54,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 13,
    fontWeight: 600,
  },
  barLabelSelected: {
    color: '#ffffff',
  },
  postButton: {
    width: 48,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postPlus: {
    color: '#ffffff',
    fontSize: 26,
    lineHeight: 30,
    fontWeight: 600,
  },
  badge: {
    position: 'absolute',
    top: 8,
    right: '18%',
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Colors.dark.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 700,
  },
});
