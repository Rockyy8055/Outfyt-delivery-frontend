import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Pressable,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { theme } from '../../constants/theme';
import { OrderRecord } from '../../types/supabase';
import { formatCurrency, formatDistance } from '../../utils/formatters';
import { useOrderStore } from '../../store/useOrderStore';
import { useAuthStore } from '../../store/useAuthStore';
import { handleSupabaseError } from '../../utils/handleSupabaseError';
import { shallow } from 'zustand/shallow';

type IncomingOrder = OrderRecord & { expiresAt?: number };

interface IncomingOrderModalProps {
  order?: IncomingOrder | null;
  visible: boolean;
  onClose: () => void;
}

const IncomingOrderModal: React.FC<IncomingOrderModalProps> = ({ order, visible, onClose }) => {
  const { countdown, acceptOrder, rejectOrder, setCountdown } = useOrderStore(
    (state) => ({
      countdown: state.countdown,
      acceptOrder: state.acceptOrder,
      rejectOrder: state.rejectOrder,
      setCountdown: state.setCountdown,
    }),
    shallow
  );
  const partnerId = useAuthStore((state) => state.partner?.id ?? null);

  const [actionState, setActionState] = useState<'accept' | 'reject' | null>(null);

  useEffect(() => {
    if (!visible || !order) return;
    if (countdown <= 0) {
      onClose();
      return;
    }

    const timer = setInterval(() => {
      const current = useOrderStore.getState().countdown;
      if (current <= 1) {
        useOrderStore.getState().setCountdown(0);
        clearInterval(timer);
        onClose();
      } else {
        useOrderStore.getState().setCountdown(current - 1);
      }
    }, 1000);

    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, order?.id]);

  useEffect(() => {
    if (!visible || !order) return;
    if (countdown <= 0) {
      onClose();
    }
  }, [countdown, visible, order, onClose]);

  useEffect(() => {
    if (!visible) {
      setActionState(null);
    }
  }, [visible]);

  const timeRemaining = useMemo(() => {
    const minutes = Math.floor(Math.max(countdown, 0) / 60)
      .toString()
      .padStart(2, '0');
    const seconds = (Math.max(countdown, 0) % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }, [countdown]);

  if (!order) {
    return null;
  }

  const handleAccept = useCallback(async () => {
    if (!partnerId || countdown <= 0) return;
    try {
      setActionState('accept');
      await acceptOrder(order.id, partnerId);
      onClose();
    } catch (error) {
      const message = handleSupabaseError(error as Error, 'incoming.accept');
      Alert.alert('Accept failed', message);
    } finally {
      setActionState(null);
    }
  }, [partnerId, countdown, acceptOrder, order?.id, onClose]);

  const handleReject = useCallback(async () => {
    if (countdown <= 0) return;
    try {
      setActionState('reject');
      await rejectOrder(order.id);
      onClose();
    } catch (error) {
      const message = handleSupabaseError(error as Error, 'incoming.reject');
      Alert.alert('Reject failed', message);
    } finally {
      setActionState(null);
    }
  }, [countdown, rejectOrder, order?.id, onClose]);

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.container} onPress={(event) => event.stopPropagation()}>
          <View style={styles.header}>
            <View style={styles.timerBadge}>
              <Ionicons name="time-outline" size={16} color={theme.palette.background} />
              <Text style={styles.timerText}>{timeRemaining}</Text>
            </View>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={22} color={theme.palette.muted} />
            </TouchableOpacity>
          </View>

          <Text style={styles.title}>Incoming delivery request</Text>
          <Text style={styles.subtitle}>Accept to reserve this order before someone else grabs it.</Text>

          <View style={styles.orderRow}>
            <View>
              <Text style={styles.label}>Order ID</Text>
              <Text style={styles.value}>#{order.id.slice(0, 8).toUpperCase()}</Text>
            </View>
            <View>
              <Text style={styles.label}>Distance</Text>
              <Text style={styles.value}>{formatDistance(order.distance_km)}</Text>
            </View>
            <View>
              <Text style={styles.label}>Earnings</Text>
              <Text style={styles.highlight}>{formatCurrency(order.earnings ?? 0)}</Text>
            </View>
          </View>

          <View style={styles.badgeRow}>
            <View style={styles.badge}>
              <Ionicons name="restaurant" size={16} color={theme.palette.primaryNeon} />
              <Text style={styles.badgeText}>Pickup ready</Text>
            </View>
            <View style={styles.badge}>
              <Ionicons name="speedometer" size={16} color={theme.palette.primaryNeon} />
              <Text style={styles.badgeText}>Surge x{order.surge_multiplier ?? 1}</Text>
            </View>
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.rejectButton} onPress={handleReject} disabled={actionState === 'reject'}>
              {actionState === 'reject' ? (
                <ActivityIndicator color={theme.palette.background} />
              ) : (
                <Text style={styles.rejectText}>Reject</Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.acceptButton}
              onPress={handleAccept}
              disabled={!partnerId || actionState === 'accept'}
            >
              {actionState === 'accept' ? (
                <ActivityIndicator color={theme.palette.background} />
              ) : (
                <Text style={styles.acceptText}>Accept</Text>
              )}
            </TouchableOpacity>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'flex-end',
    padding: theme.spacing.xl,
  },
  container: {
    backgroundColor: theme.palette.surfaceElevated,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.xl,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    gap: theme.spacing.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: theme.palette.primary,
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  timerText: {
    ...theme.typography.body,
    color: theme.palette.background,
    fontWeight: '600',
  },
  title: {
    ...theme.typography.headingMd,
    color: theme.palette.textPrimary,
  },
  subtitle: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
  },
  orderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  label: {
    ...theme.typography.caption,
    color: theme.palette.muted,
  },
  value: {
    ...theme.typography.body,
    color: theme.palette.textPrimary,
    marginTop: theme.spacing.xs,
  },
  highlight: {
    ...theme.typography.headingMd,
    color: theme.palette.success,
    marginTop: theme.spacing.xs,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
    backgroundColor: 'rgba(140, 255, 218, 0.12)',
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  badgeText: {
    ...theme.typography.caption,
    color: theme.palette.primaryNeon,
  },
  actionRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  rejectButton: {
    flex: 1,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  rejectText: {
    ...theme.typography.headingMd,
    color: theme.palette.accent,
  },
  acceptButton: {
    flex: 1,
    borderRadius: theme.radii.md,
    backgroundColor: theme.palette.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
  },
  acceptText: {
    ...theme.typography.headingMd,
    color: theme.palette.background,
  },
});

export default memo(IncomingOrderModal);
