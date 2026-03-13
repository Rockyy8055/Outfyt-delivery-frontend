import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import dayjs from 'dayjs';
import { Ionicons } from '@expo/vector-icons';

import { theme } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { walletService } from '../../services/walletService';
import { WalletTransaction } from '../../types/supabase';
import PrimaryButton from '../../components/buttons/PrimaryButton';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SkeletonBox from '../../components/skeletons/SkeletonBox';

type WalletFilter = 'today' | 'week' | 'month';

const FILTERS: WalletFilter[] = ['today', 'week', 'month'];

const getRange = (filter: WalletFilter) => {
  const today = dayjs();
  switch (filter) {
    case 'today':
      return {
        from: today.startOf('day').toISOString(),
        to: today.endOf('day').toISOString(),
      };
    case 'week':
      return {
        from: today.startOf('week').toISOString(),
        to: today.endOf('week').toISOString(),
      };
    case 'month':
    default:
      return {
        from: today.startOf('month').toISOString(),
        to: today.endOf('month').toISOString(),
      };
  }
};

const WalletScreen: React.FC = () => {
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const partnerId = useAuthStore((state) => state.partner?.id);

  const [summary, setSummary] = useState({ currentBalance: 0, withdrawableAmount: 0, pendingEarnings: 0 });
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<WalletFilter>('today');
  const [monthlyEarnings, setMonthlyEarnings] = useState(0);

  const totals = useMemo(() => {
    const totalCredits = transactions
      .filter((txn) => txn.type === 'credit')
      .reduce((acc, txn) => acc + txn.amount, 0);
    return {
      totalEarnings: totalCredits,
    };
  }, [transactions]);

  const loadData = React.useCallback(
    async (selectedFilter: WalletFilter, showLoader = true) => {
      if (!partnerId) return;
      if (showLoader) {
        setLoading(true);
      }
      try {
        const monthRange = getRange('month');
        const [summaryResponse, rangeTransactions, monthTransactions] = await Promise.all([
          walletService.getSummary(partnerId),
          (async () => {
            const { from, to } = getRange(selectedFilter);
            return walletService.getTransactionsByRange(partnerId, from, to);
          })(),
          walletService.getTransactionsByRange(partnerId, monthRange.from, monthRange.to),
        ]);
        setSummary(summaryResponse);
        setTransactions(rangeTransactions);
        const monthTotal = monthTransactions
          .filter((txn) => txn.type === 'credit')
          .reduce((acc, txn) => acc + txn.amount, 0);
        setMonthlyEarnings(monthTotal);
      } catch (error) {
        console.warn('Wallet load failed', error);
      } finally {
        if (showLoader) {
          setLoading(false);
        }
        setRefreshing(false);
      }
    },
    [partnerId]
  );

  useEffect(() => {
    loadData(filter);
  }, [filter, loadData]);

  useFocusEffect(
    React.useCallback(() => {
      loadData(filter, false);
    }, [filter, loadData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData(filter, false);
  };

  const renderFilter = useCallback(
    (item: WalletFilter) => {
      const active = item === filter;
      return (
        <TouchableOpacity
          key={item}
          style={[styles.filterChip, active && styles.filterChipActive]}
          onPress={() => setFilter(item)}
        >
          <Text style={[styles.filterText, active && styles.filterTextActive]}>{item.toUpperCase()}</Text>
        </TouchableOpacity>
      );
    },
    [filter]
  );

  const renderItem = useCallback(({ item }: { item: WalletTransaction }) => {
    const sign = item.type === 'credit' ? '+' : '-';
    const statusLabel = item.status.replace(/_/g, ' ');
    return (
      <View style={styles.transactionRow}>
        <View>
          <Text style={styles.transactionType}>{item.type === 'credit' ? 'Earning' : 'Withdrawal'}</Text>
          <Text style={styles.transactionMeta}>{formatDate(item.created_at)}</Text>
        </View>
        <View style={styles.transactionRight}>
          <Text style={[styles.transactionAmount, item.type === 'credit' ? styles.amountPositive : styles.amountNegative]}>
            {sign}
            {formatCurrency(item.amount)}
          </Text>
          <Text style={styles.transactionStatus}>{statusLabel}</Text>
        </View>
      </View>
    );
  }, []);

  const getItemLayout = useCallback((_: unknown, index: number) => ({ length: 72, offset: 72 * index, index }), []);

  const openWithdraw = () => {
    navigation.navigate('Withdraw' as never);
  };

  if (loading && !refreshing && transactions.length === 0) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={theme.palette.primaryNeon} size="large" />
        <Text style={styles.loadingText}>Loading wallet…</Text>
      </View>
    );
  }

  return (
    <View style={[styles.containerRoot, { paddingTop: insets.top + theme.spacing.lg }]}>
      <FlatList
        ListHeaderComponent={
          <View style={styles.headerContent}>
            <Text style={styles.heading}>Wallet</Text>

            <View style={styles.balanceGrid}>
              <View style={styles.balanceCard}>
                <Text style={styles.balanceLabel}>Available Balance</Text>
                {loading ? (
                  <SkeletonBox height={28} />
                ) : (
                  <Text style={styles.balanceValue}>{formatCurrency(summary.currentBalance)}</Text>
                )}
              </View>
              <View style={styles.balanceCard}>
                <Text style={styles.balanceLabel}>Pending</Text>
                {loading ? (
                  <SkeletonBox height={28} />
                ) : (
                  <Text style={styles.balanceValue}>{formatCurrency(summary.pendingEarnings)}</Text>
                )}
              </View>
              <View style={styles.balanceCard}>
                <Text style={styles.balanceLabel}>Total ({filter})</Text>
                {loading ? (
                  <SkeletonBox height={28} />
                ) : (
                  <Text style={styles.balanceValue}>{formatCurrency(totals.totalEarnings)}</Text>
                )}
              </View>
              <View style={styles.balanceCard}>
                <Text style={styles.balanceLabel}>This month earnings</Text>
                {loading ? (
                  <SkeletonBox height={28} />
                ) : (
                  <Text style={styles.balanceValue}>{formatCurrency(monthlyEarnings)}</Text>
                )}
              </View>
            </View>

            <View style={styles.filterRow}>{FILTERS.map(renderFilter)}</View>

            <PrimaryButton
              label="Withdraw"
              onPress={openWithdraw}
              disabled={summary.withdrawableAmount < 500}
            />
            <Text style={styles.helperText}>
              Minimum withdraw amount ₹500. Withdrawable balance: {formatCurrency(summary.withdrawableAmount)}
            </Text>
          </View>
        }
        data={transactions}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Ionicons name="receipt-outline" size={32} color={theme.palette.muted} />
            <Text style={styles.emptyTitle}>No transactions</Text>
            <Text style={styles.emptySubtitle}>Transactions for the selected range will appear here.</Text>
          </View>
        }
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.palette.primaryNeon} />}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  containerRoot: {
    flex: 1,
    backgroundColor: theme.palette.background,
  },
  headerContent: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
  heading: {
    ...theme.typography.headingLg,
    color: theme.palette.textPrimary,
  },
  balanceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginHorizontal: -theme.spacing.xs,
  },
  balanceCard: {
    flexBasis: '48%',
    maxWidth: '48%',
    minWidth: 0,
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radii.lg,
    paddingVertical: theme.spacing.lg,
    paddingHorizontal: theme.spacing.lg,
    minHeight: 120,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    gap: theme.spacing.xs,
    marginHorizontal: theme.spacing.xs,
    marginBottom: theme.spacing.lg,
  },
  balanceLabel: {
    ...theme.typography.body,
    fontSize: 14,
    color: theme.palette.textSecondary,
    textTransform: 'none',
  },
  balanceValue: {
    ...theme.typography.headingLg,
    color: theme.palette.primaryNeon,
  },
  filterRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
  },
  filterChip: {
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderRadius: theme.radii.pill,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
  },
  filterChipActive: {
    backgroundColor: theme.palette.primary,
    borderColor: theme.palette.primary,
  },
  filterText: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
  },
  filterTextActive: {
    color: theme.palette.background,
  },
  helperText: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
  },
  listContent: {
    paddingBottom: theme.spacing.xxl,
    paddingHorizontal: theme.spacing.lg,
    flexGrow: 1,
  },
  transactionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.palette.glassStroke,
  },
  transactionType: {
    ...theme.typography.body,
    color: theme.palette.textPrimary,
  },
  transactionMeta: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.xs,
  },
  transactionRight: {
    alignItems: 'flex-end',
    gap: theme.spacing.xs,
  },
  transactionAmount: {
    ...theme.typography.headingMd,
  },
  amountPositive: {
    color: theme.palette.primaryNeon,
  },
  amountNegative: {
    color: theme.palette.accent,
  },
  transactionStatus: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
  },
  emptyState: {
    marginTop: theme.spacing.xxl,
    alignItems: 'center',
    gap: theme.spacing.sm,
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
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.palette.background,
  },
  loadingText: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
  },
});

export default WalletScreen;
