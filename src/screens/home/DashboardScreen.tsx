import React, { memo, useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { theme } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { useOrderStore } from '../../store/useOrderStore';
import { walletService } from '../../services/walletService';
import { formatCurrency, formatDistance } from '../../utils/formatters';
import PrimaryButton from '../../components/buttons/PrimaryButton';
import SkeletonBox from '../../components/skeletons/SkeletonBox';
import { handleSupabaseError } from '../../utils/handleSupabaseError';
import { shallow } from 'zustand/shallow';

const DashboardScreen: React.FC = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { partner, isApproved, setOnlineStatus } = useAuthStore(
    (state) => ({ partner: state.partner, isApproved: state.isApproved, setOnlineStatus: state.setOnlineStatus }),
    shallow
  );
  const { currentActiveOrder, walletNeedsRefresh, acknowledgeWalletRefresh } = useOrderStore(
    (state) => ({
      currentActiveOrder: state.currentActiveOrder,
      walletNeedsRefresh: state.walletNeedsRefresh,
      acknowledgeWalletRefresh: state.acknowledgeWalletRefresh,
    }),
    shallow
  );

  const partnerId = partner?.id ?? null;
  const greetingName = useMemo(() => partner?.name?.split(' ')[0] ?? 'Partner', [partner?.name]);

  const [online, setOnline] = useState(partner?.online_status ?? false);
  const [toggling, setToggling] = useState(false);
  const [walletSummary, setWalletSummary] = useState({
    currentBalance: 0,
    withdrawableAmount: 0,
    pendingEarnings: 0,
    nextPayoutDate: null as string | null,
  });
  const [loadingWallet, setLoadingWallet] = useState(true);

  const activeOrderCard = currentActiveOrder;

  useEffect(() => {
    if (!partnerId) return;
    setLoadingWallet(true);
    walletService
      .getSummary(partnerId)
      .then(setWalletSummary)
      .finally(() => setLoadingWallet(false));
  }, [partnerId]);

  useEffect(() => {
    if (!partnerId || !walletNeedsRefresh) return;

    const refresh = async () => {
      try {
        setLoadingWallet(true);
        const summary = await walletService.getSummary(partnerId);
        setWalletSummary(summary);
        acknowledgeWalletRefresh();
      } catch (error) {
        const message = handleSupabaseError(error as Error, 'wallet.refresh');
        Alert.alert('Wallet refresh failed', message);
      } finally {
        setLoadingWallet(false);
      }
    };

    refresh();
  }, [partnerId, walletNeedsRefresh, acknowledgeWalletRefresh]);

  useEffect(() => {
    if (partner?.online_status === undefined) return;
    setOnline(partner.online_status);
  }, [partner?.online_status]);

  const toggleOnline = useCallback(async () => {
    if (!isApproved) {
      Alert.alert('Awaiting approval', 'You can go online once your profile is verified.');
      return;
    }

    const next = !online;
    try {
      setOnline(next);
      setToggling(true);
      await setOnlineStatus(next);
    } catch (error) {
      const message = handleSupabaseError(error as Error, 'online.toggle');
      Alert.alert('Unable to update', message);
      setOnline(!next);
    } finally {
      setToggling(false);
    }
  }, [isApproved, online, setOnlineStatus]);

  const navigateToOrders = useCallback(() => {
    if (activeOrderCard) {
      navigation.navigate('OrderDetails' as never, { orderId: activeOrderCard.id } as never);
      return;
    }
    navigation.navigate('Orders' as never, { screen: 'OrdersHome' } as never);
  }, [activeOrderCard, navigation]);

  const handleSOS = useCallback(() => {
    Alert.alert('SOS triggered', 'The Outfyt safety desk has been alerted. Stay visible and we will reach out.');
  }, []);

  const stats = useMemo(() => {
    const payoutText = walletSummary.nextPayoutDate
      ? new Date(walletSummary.nextPayoutDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
      : 'Not scheduled';

    return [
      {
        label: 'Current balance',
        value: loadingWallet ? '—' : formatCurrency(walletSummary.currentBalance),
        icon: 'wallet-outline' as const,
        accent: theme.palette.primary,
      },
      {
        label: 'Withdrawable',
        value: loadingWallet ? '—' : formatCurrency(walletSummary.withdrawableAmount),
        icon: 'cash-outline' as const,
        accent: theme.palette.success,
      },
      {
        label: 'Pending earnings',
        value: loadingWallet ? '—' : formatCurrency(walletSummary.pendingEarnings),
        icon: 'time-outline' as const,
        accent: theme.palette.warning,
      },
      {
        label: 'Payout date',
        value: loadingWallet ? '—' : payoutText,
        icon: 'calendar-outline' as const,
        accent: theme.palette.accent,
      },
    ];
  }, [loadingWallet, walletSummary]);

  const quickLinks = useMemo(() => [
    {
      icon: 'cash-outline' as const,
      label: 'Wallet',
      caption: 'Withdraw & history',
      onPress: () => navigation.navigate('Wallet' as never, { screen: 'WalletOverview' } as never),
    },
    {
      icon: 'analytics-outline' as const,
      label: 'Analytics',
      caption: 'Performance trends',
      onPress: () => navigation.navigate('Analytics' as never),
    },
    {
      icon: 'document-text-outline' as const,
      label: 'Documents',
      caption: 'Verification status',
      onPress: () => navigation.navigate('Profile' as never, { screen: 'Documents' } as never),
    },
  ], [navigation]);

  return (
    <View style={[styles.container, { paddingTop: insets.top + theme.spacing.lg }]}
    >
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + theme.spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>Hi, {greetingName} 👋</Text>
            <Text style={styles.helperText}>
              {isApproved
                ? 'Stay online to receive instant assignments.'
                : 'Your profile is under review. We will notify you once approved.'}
            </Text>
          </View>
          <View style={styles.toggleBlock}>
            <Text style={styles.toggleLabel}>{online ? 'Online' : 'Offline'}</Text>
            <Switch
              value={online}
              onValueChange={toggleOnline}
              disabled={toggling}
              trackColor={{ true: theme.palette.primaryNeon, false: theme.palette.glassStroke }}
              thumbColor={online ? theme.palette.primary : '#f4f3f4'}
            />
          </View>
        </View>

        <View style={styles.statsGrid}>
          {stats.map((stat) => (
            <View key={stat.label} style={[styles.statCard, { borderColor: `${stat.accent}33` }]}
            >
              <View style={styles.statLabelRow}>
                <View style={[styles.statIcon, { backgroundColor: `${stat.accent}22` }]}
                >
                  <Ionicons name={stat.icon} size={18} color={stat.accent} />
                </View>
                <Text style={styles.statLabel} numberOfLines={1} ellipsizeMode="tail" adjustsFontSizeToFit>
                  {stat.label}
                </Text>
              </View>
              {loadingWallet ? <SkeletonBox height={28} /> : <Text style={styles.statValue}>{stat.value}</Text>}
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Active Assignment</Text>
            <TouchableOpacity onPress={navigateToOrders}>
              <Text style={styles.sectionAction}>{activeOrderCard ? 'View details' : 'See all orders'}</Text>
            </TouchableOpacity>
          </View>

          {activeOrderCard ? (
            <View style={styles.activeCard}>
              <View style={styles.activeTopRow}>
                <View>
                  <Text style={styles.activeLabel}>Order ID</Text>
                  <Text style={styles.activeValue}>#{activeOrderCard.id.slice(0, 8).toUpperCase()}</Text>
                </View>
                <View>
                  <Text style={styles.activeLabel}>Distance</Text>
                  <Text style={styles.activeValue}>{formatDistance(activeOrderCard.distance_km)}</Text>
                </View>
                <View>
                  <Text style={styles.activeLabel}>Status</Text>
                  <Text style={styles.activeStatus}>{activeOrderCard.status.replace(/_/g, ' ')}</Text>
                </View>
              </View>

              <View style={styles.activeBottomRow}>
                <View>
                  <Text style={styles.activeLabel}>Earnings</Text>
                  <Text style={styles.activeEarnings}>{formatCurrency(activeOrderCard.earnings ?? 0)}</Text>
                </View>
                <PrimaryButton
                  label="Open order"
                  onPress={() => navigation.navigate('OrderDetails' as never, { orderId: activeOrderCard.id } as never)}
                  style={{ flex: 1, marginLeft: theme.spacing.md }}
                />
              </View>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="cube-outline" size={28} color={theme.palette.muted} />
              <Text style={styles.emptyTitle}>No active orders</Text>
              <Text style={styles.emptySubtitle}>Stay online to auto-reserve the next incoming assignment.</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Quick Links</Text>
          </View>
          <View style={styles.quickRow}>
            {quickLinks.map((item) => (
              <TouchableOpacity key={item.label} style={styles.quickCard} onPress={item.onPress}
              >
                <View style={styles.quickIconWrapper}>
                  <Ionicons name={item.icon} size={18} color={theme.palette.primaryNeon} />
                </View>
                <View style={styles.quickTextBlock}>
                  <Text style={styles.quickLabel}>{item.label}</Text>
                  <Text style={styles.quickCaption}>{item.caption}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.sosCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sosTitle}>Emergency SOS</Text>
            <Text style={styles.sosSubtitle}>We will immediately alert our safety desk and share your live location.</Text>
          </View>
          <TouchableOpacity style={styles.sosButton} onPress={handleSOS}>
            <Ionicons name="alert-circle" size={24} color={theme.palette.background} />
            <Text style={styles.sosButtonText}>Trigger SOS</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.palette.background,
  },
  content: {
    paddingHorizontal: theme.spacing.xl,
    gap: theme.spacing.xxl,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  greeting: {
    ...theme.typography.headingLg,
    color: theme.palette.textPrimary,
  },
  helperText: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.xs,
  },
  toggleBlock: {
    alignItems: 'flex-end',
    gap: theme.spacing.xs,
  },
  toggleLabel: {
    ...theme.typography.caption,
    color: theme.palette.primaryNeon,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: theme.spacing.md,
  },
  statCard: {
    width: '48%',
    minWidth: 0,
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
  },
  statCardPlaceholder: {
    opacity: 0,
  },
  statLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    ...theme.typography.headingXL,
    color: theme.palette.textPrimary,
  },
  statLabel: {
    ...theme.typography.body,
    fontSize: 12,
    color: theme.palette.textSecondary,
    flexShrink: 1,
    flexWrap: 'nowrap',
  },
  section: {
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.xl,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    gap: theme.spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    ...theme.typography.headingMd,
    color: theme.palette.textPrimary,
  },
  sectionAction: {
    ...theme.typography.body,
    color: theme.palette.primaryNeon,
    textDecorationLine: 'underline',
  },
  activeCard: {
    backgroundColor: theme.palette.surfaceElevated,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    gap: theme.spacing.lg,
  },
  activeTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  activeBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activeLabel: {
    ...theme.typography.caption,
    color: theme.palette.muted,
  },
  activeValue: {
    ...theme.typography.body,
    color: theme.palette.textPrimary,
    marginTop: theme.spacing.xs,
  },
  activeStatus: {
    ...theme.typography.body,
    color: theme.palette.primaryNeon,
    textTransform: 'capitalize',
    marginTop: theme.spacing.xs,
  },
  activeEarnings: {
    ...theme.typography.headingMd,
    color: theme.palette.success,
    marginTop: theme.spacing.xs,
  },
  emptyState: {
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.lg,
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
  quickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
  },
  quickCard: {
    flexDirection: 'row',
    alignItems: 'center',
    flexBasis: '48%',
    minWidth: 150,
    flexGrow: 1,
    backgroundColor: theme.palette.surfaceElevated,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.md,
    paddingHorizontal: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    gap: theme.spacing.md,
  },
  quickIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(140, 255, 218, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickTextBlock: {
    flex: 1,
    gap: 2,
  },
  quickLabel: {
    ...theme.typography.headingMd,
    color: theme.palette.textPrimary,
  },
  quickCaption: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
  },
  sosCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.lg,
    backgroundColor: theme.palette.surfaceElevated,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.xl,
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 107, 0.35)',
  },
  sosTitle: {
    ...theme.typography.headingMd,
    color: theme.palette.accent,
  },
  sosSubtitle: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.xs,
  },
  sosButton: {
    backgroundColor: theme.palette.accent,
    borderRadius: theme.radii.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
  },
  sosButtonText: {
    ...theme.typography.caption,
    color: theme.palette.background,
    marginTop: theme.spacing.xs,
  },
});

export default memo(DashboardScreen);
