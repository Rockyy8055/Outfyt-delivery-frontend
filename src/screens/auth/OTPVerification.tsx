import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Alert,
  TouchableOpacity,
} from 'react-native';
import { RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { AuthStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/useAuthStore';
import { theme } from '../../constants/theme';
import OTPInput from '../../components/inputs/OTPInput';
import PrimaryButton from '../../components/buttons/PrimaryButton';

type OTPScreenNavigation = NativeStackNavigationProp<AuthStackParamList, 'OTPVerification'>;
type OTPScreenRoute = RouteProp<AuthStackParamList, 'OTPVerification'>;

const OTP_DURATION = 45;

const OTPVerification: React.FC = () => {
  const navigation = useNavigation<OTPScreenNavigation>();
  const route = useRoute<OTPScreenRoute>();
  const insets = useSafeAreaInsets();

  const phone = route.params?.phone ?? '';
  const maskedPhone = useMemo(() => `+91 ${phone.slice(0, 3)}‑${phone.slice(3, 6)}‑${phone.slice(6)}`, [phone]);

  const { verifyOtp, loginWithOtp, isAuthenticated, isProfileComplete, skipProfileSetup, hasDeferredProfile } = useAuthStore();

  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(OTP_DURATION);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = otp.length === 6 && !verifying;
  const canResend = countdown === 0 && !resending;

  useEffect(() => {
    if (countdown === 0) return;
    const timer = setInterval(() => setCountdown((prev) => (prev > 0 ? prev - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  useEffect(() => {
    if (!isAuthenticated) return;

    if (isProfileComplete || hasDeferredProfile) {
      navigation.getParent()?.reset({ index: 0, routes: [{ name: 'Main' as never }] });
      return;
    }

    navigation.replace('ProfileSetup');
  }, [isAuthenticated, isProfileComplete, hasDeferredProfile, navigation]);

  const handleSkip = useCallback(async () => {
    if (!isAuthenticated) return;
    await skipProfileSetup();
    navigation.getParent()?.reset({ index: 0, routes: [{ name: 'Main' as never }] });
  }, [isAuthenticated, navigation, skipProfileSetup]);

  const handleVerify = async () => {
    if (!canSubmit) return;
    try {
      setVerifying(true);
      setError(null);
      await verifyOtp(phone, otp);
    } catch (err) {
      console.warn('OTP verification failed', err);
      setError('Incorrect code. Double-check and try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!canResend) return;
    try {
      setResending(true);
      await loginWithOtp(phone);
      setCountdown(OTP_DURATION);
      setOtp('');
      setError(null);
      Alert.alert('OTP sent', `We just sent a fresh code to ${maskedPhone}.`);
    } catch (err) {
      console.warn('OTP resend failed', err);
      Alert.alert('Unable to resend', 'Please wait a moment and try again.');
    } finally {
      setResending(false);
    }
  };

  const renderCountdown = () => {
    const minutes = Math.floor(countdown / 60)
      .toString()
      .padStart(2, '0');
    const seconds = (countdown % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top + theme.spacing.xl }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View>
        <View style={styles.headerRow}>
          <Text style={styles.title}>Enter verification code</Text>
          {isAuthenticated && !isProfileComplete ? (
            <TouchableOpacity onPress={handleSkip} style={styles.skipButton}>
              <Text style={styles.skipText}>Skip for now</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        <Text style={styles.subtitle}>
          We sent a 6-digit code to {maskedPhone}. Enter it below to continue.
        </Text>
      </View>

      <View style={styles.otpBlock}>
        <OTPInput value={otp} onChange={setOtp} length={6} disabled={verifying} />
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <View style={styles.countdownRow}>
          <Text style={styles.countdownLabel}>Code expires in</Text>
          <Text style={styles.countdownValue}>{renderCountdown()}</Text>
        </View>

        <TouchableOpacity onPress={handleResend} disabled={!canResend} style={styles.resendButton}>
          <Text style={[styles.resendText, !canResend && styles.resendDisabled]}>
            {canResend ? 'Resend code' : `Resend available in ${renderCountdown()}`}
          </Text>
        </TouchableOpacity>
      </View>

      <PrimaryButton label="Verify & Continue" onPress={handleVerify} loading={verifying} disabled={!canSubmit} />

      <Text style={styles.helper}>Having trouble? Reach Support from the profile tab once you are in.</Text>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.palette.background,
    paddingHorizontal: theme.spacing.xl,
    justifyContent: 'space-between',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  title: {
    ...theme.typography.headingXL,
    color: theme.palette.textPrimary,
  },
  subtitle: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.md,
    lineHeight: 24,
  },
  otpBlock: {
    marginTop: theme.spacing.xxl,
  },
  error: {
    ...theme.typography.body,
    color: theme.palette.error,
    textAlign: 'center',
    marginTop: theme.spacing.sm,
  },
  countdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing.lg,
  },
  countdownLabel: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
  },
  countdownValue: {
    ...theme.typography.headingMd,
    color: theme.palette.primaryNeon,
  },
  resendButton: {
    marginTop: theme.spacing.md,
    alignItems: 'center',
  },
  resendText: {
    ...theme.typography.body,
    color: theme.palette.primaryNeon,
    textDecorationLine: 'underline',
  },
  resendDisabled: {
    color: theme.palette.muted,
    textDecorationLine: 'none',
  },
  helper: {
    ...theme.typography.caption,
    color: theme.palette.muted,
    textAlign: 'center',
    marginBottom: theme.spacing.xl,
  },
  skipButton: {
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: theme.spacing.xs,
  },
  skipText: {
    ...theme.typography.body,
    color: theme.palette.primaryNeon,
    textDecorationLine: 'underline',
  },
});

export default OTPVerification;
