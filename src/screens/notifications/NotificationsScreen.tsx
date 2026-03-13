import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { theme } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../services/supabase';
import { NotificationRecord } from '../../types/supabase';
import { formatDate } from '../../utils/formatters';

const NotificationsScreen: React.FC = () => {
  const { partner } = useAuthStore();
  const partnerId = partner?.id ?? null;

  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const loadNotifications = async (showLoader = true) => {
    if (!partnerId) return;
    if (showLoader) {
      setLoading(true);
    }
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('partner_id', partnerId)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      setNotifications(data ?? []);
    } catch (err) {
      console.warn('Notifications fetch failed', err);
    } finally {
      if (showLoader) {
        setLoading(false);
      }
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, [partnerId]);

  const onRefresh = () => {
    setRefreshing(true);
    loadNotifications(false);
  };

  const markAsRead = async (notification: NotificationRecord) => {
    if (notification.read) return;
    try {
      setNotifications((prev) =>
        prev.map((item) => (item.id === notification.id ? { ...item, read: true } : item))
      );
      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notification.id);

      if (error) {
        throw error;
      }
    } catch (err) {
      console.warn('Mark as read failed', err);
    }
  };

  const renderItem = ({ item }: { item: NotificationRecord }) => {
    return (
      <TouchableOpacity style={[styles.card, item.read && styles.cardRead]} onPress={() => markAsRead(item)}>
        <View style={styles.cardIcon}>
          <Ionicons
            name={item.read ? 'notifications-outline' : 'notifications'}
            size={18}
            color={item.read ? theme.palette.muted : theme.palette.primaryNeon}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.cardTitle, item.read && styles.textMuted]}>{item.title}</Text>
          <Text style={[styles.cardBody, item.read && styles.textMuted]}>{item.body}</Text>
          <Text style={styles.cardMeta}>{formatDate(item.created_at)}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (loading && notifications.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={theme.palette.primaryNeon} />
        <Text style={styles.loadingText}>Fetching notifications…</Text>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.container}
      data={notifications}
      keyExtractor={(item) => item.id}
      renderItem={renderItem}
      ListEmptyComponent={
        <View style={styles.emptyState}>
          <Ionicons name="notifications-off-outline" size={36} color={theme.palette.muted} />
          <Text style={styles.emptyTitle}>No notifications yet</Text>
          <Text style={styles.emptySubtitle}>You’ll see order and earnings alerts here.</Text>
        </View>
      }
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.palette.primaryNeon} />}
      contentContainerStyle={notifications.length === 0 ? styles.emptyContent : undefined}
    />
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.palette.background,
    padding: theme.spacing.xl,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    backgroundColor: theme.palette.background,
  },
  loadingText: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
  },
  emptyState: {
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingTop: theme.spacing.xxl,
  },
  emptyContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: {
    ...theme.typography.headingMd,
    color: theme.palette.textPrimary,
  },
  emptySubtitle: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    textAlign: 'center',
  },
  card: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    backgroundColor: theme.palette.surface,
    padding: theme.spacing.md,
    borderRadius: theme.radii.lg,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    marginBottom: theme.spacing.md,
  },
  cardRead: {
    backgroundColor: theme.palette.surface,
    opacity: 0.7,
  },
  cardIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(140,255,218,0.18)',
  },
  cardTitle: {
    ...theme.typography.body,
    color: theme.palette.textPrimary,
    fontWeight: '600',
  },
  cardBody: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.xs,
  },
  cardMeta: {
    ...theme.typography.caption,
    color: theme.palette.muted,
    marginTop: theme.spacing.sm,
  },
  textMuted: {
    color: theme.palette.textSecondary,
  },
});

export default NotificationsScreen;
