import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { theme } from '../../constants/theme';
import NeonTextInput from '../../components/inputs/NeonTextInput';
import PrimaryButton from '../../components/buttons/PrimaryButton';
import { useAuthStore } from '../../store/useAuthStore';
import { AuthStackParamList } from '../../navigation/types';

type LoginNav = NativeStackNavigationProp<AuthStackParamList, 'Login'>;

const LoginScreen: React.FC = () => {
  const navigation = useNavigation<LoginNav>();
  const insets = useSafeAreaInsets();
  const { loginWithOtp } = useAuthStore();

  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const onContinue = async () => {
    const trimmed = phone.replace(/\s+/g, '');
    if (!/^\d{10}$/.test(trimmed)) {
      setError('Enter a valid 10-digit mobile number');
      return;
    }

    try {
      setLoading(true);
      setError(undefined);
      await loginWithOtp(trimmed);
      navigation.navigate('OTPVerification', { phone: trimmed });
    } catch (err) {
      console.warn('OTP request failed', err);
      Alert.alert('Unable to send OTP', 'Please try again in a moment.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top + theme.spacing.xl }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.headingContainer}>
        <Text style={styles.heading}>Sign in to Start Delivering</Text>
        <Text style={styles.subheading}>
          Use your registered mobile number. We will send an OTP to verify your identity.
        </Text>
      </View>

      <View style={styles.form}>
        <NeonTextInput
          label="Mobile Number"
          placeholder="Enter 10-digit number"
          keyboardType="phone-pad"
          maxLength={10}
          value={phone}
          onChangeText={(value: string) => {
            setPhone(value.replace(/[^0-9]/g, ''));
            setError(undefined);
          }}
          error={error}
        />

        <PrimaryButton label="Send OTP" onPress={onContinue} loading={loading} />

        <TouchableOpacity
          style={styles.supportRow}
          onPress={() => Alert.alert('Need help?', 'Contact support@outfyt.com for assistance.')}
        >
          <Text style={styles.supportText}>Need help? Contact support</Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.palette.background,
    paddingHorizontal: theme.spacing.xl,
  },
  headingContainer: {
    marginBottom: theme.spacing.xxl,
  },
  heading: {
    ...theme.typography.headingXL,
    color: theme.palette.textPrimary,
  },
  subheading: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.md,
    lineHeight: 24,
  },
  form: {
    gap: theme.spacing.lg,
  },
  supportRow: {
    marginTop: theme.spacing.lg,
    alignItems: 'center',
  },
  supportText: {
    ...theme.typography.body,
    color: theme.palette.primaryNeon,
    textDecorationLine: 'underline',
  },
});

export default LoginScreen;
