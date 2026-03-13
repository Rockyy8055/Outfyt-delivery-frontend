import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Alert, ActivityIndicator } from 'react-native';
import { useNavigation } from '@react-navigation/native';

import NeonTextInput from '../../components/inputs/NeonTextInput';
import PrimaryButton from '../../components/buttons/PrimaryButton';
import { theme } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { walletService } from '../../services/walletService';
import { formatCurrency } from '../../utils/formatters';

const MIN_WITHDRAW_AMOUNT = 500;

const WithdrawScreen: React.FC = () => {
  const navigation = useNavigation();
  const { partner } = useAuthStore();
  const partnerId = partner?.id ?? null;

  const [amount, setAmount] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [available, setAvailable] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const parsedAmount = Number(amount);

  useEffect(() => {
    const load = async () => {
      if (!partnerId) return;
      setLoading(true);
      try {
        const summary = await walletService.getSummary(partnerId);
        setAvailable(summary.withdrawableAmount);
      } catch (err) {
        console.warn('Withdraw summary load failed', err);
        setAvailable(0);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [partnerId]);

  const validate = () => {
    if (!partnerId) {
      setError('Session not ready. Please relogin.');
      return false;
    }

    if (!amount || Number.isNaN(parsedAmount)) {
      setError('Enter a valid amount.');
      return false;
    }

    if (parsedAmount < MIN_WITHDRAW_AMOUNT) {
      setError(`Minimum withdraw amount is ₹${MIN_WITHDRAW_AMOUNT}.`);
      return false;
    }

    if (available !== null && parsedAmount > available) {
      setError('Cannot withdraw more than available withdrawable balance.');
      return false;
    }

    return true;
  };

  const handleSubmit = async () => {
    if (!validate()) return;

    try {
      setSubmitting(true);
      await walletService.createWithdrawRequest(partnerId!, parsedAmount);
      const summary = await walletService.getSummary(partnerId!);
      setAvailable(summary.withdrawableAmount);
      Alert.alert('Withdrawal requested', 'We will process your payout shortly.');
      navigation.goBack();
    } catch (err) {
      console.warn('Withdraw request failed', err);
      Alert.alert('Request failed', 'Unable to submit withdrawal right now. Try again later.');
    } finally {
      setSubmitting(false);
    }
  };

  const availableText =
    available !== null ? formatCurrency(available) : 'fetching…';

  if (loading) {
    return (
      <View style={[styles.container, styles.loadingCentered]}>
        <ActivityIndicator color={theme.palette.primaryNeon} />
        <Text style={styles.subheading}>Loading withdrawable balance…</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Withdraw Funds</Text>
      <Text style={styles.subheading}>
        Available for withdrawal: <Text style={styles.highlight}>{availableText}</Text>
      </Text>

      <NeonTextInput
        label="Amount"
        placeholder="Enter amount"
        keyboardType="number-pad"
        value={amount}
        onChangeText={(value) => {
          setError(null);
          setAmount(value.replace(/[^0-9]/g, ''));
        }}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <PrimaryButton
        label="Submit"
        onPress={handleSubmit}
        disabled={submitting || available === null}
        loading={submitting}
      />

      <Text style={styles.helper}>Payouts are processed to your bank account within 1-2 business days.</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.palette.background,
    padding: theme.spacing.xl,
    gap: theme.spacing.lg,
  },
  heading: {
    ...theme.typography.headingLg,
    color: theme.palette.textPrimary,
  },
  subheading: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
  },
  highlight: {
    color: theme.palette.primaryNeon,
    fontWeight: '600',
  },
  error: {
    ...theme.typography.caption,
    color: theme.palette.error,
  },
  helper: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
  },
  loadingCentered: {
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
});

export default WithdrawScreen;
