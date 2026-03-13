import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuthStore } from '../../store/useAuthStore';
import { theme } from '../../constants/theme';

const SplashScreen: React.FC = () => {
  const navigation = useNavigation();
  const { sessionChecked, isAuthenticated, isProfileComplete, isApproved } = useAuthStore();

  useEffect(() => {
    if (!sessionChecked) return;

    if (!isAuthenticated) {
      navigation.reset({ index: 0, routes: [{ name: 'Auth' as never }] });
      return;
    }

    if (!isProfileComplete) {
      navigation.reset({ index: 0, routes: [{ name: 'Main' as never }] });
      return;
    }

    if (!isApproved) {
      navigation.reset({ index: 0, routes: [{ name: 'Main' as never }] });
      return;
    }

    navigation.reset({ index: 0, routes: [{ name: 'Main' as never }] });
  }, [sessionChecked, isAuthenticated, isProfileComplete, isApproved, navigation]);

  return (
    <View style={styles.container}>
      <ActivityIndicator size="large" color={theme.palette.primaryNeon} />
      <Text style={styles.text}>Preparing your deliveries…</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.palette.background,
  },
  text: {
    ...theme.typography.headingMd,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.md,
  },
});

export default SplashScreen;
