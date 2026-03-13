import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Switch, Alert, ActivityIndicator, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NavigationProp, useFocusEffect, useNavigation } from '@react-navigation/native';

import { theme } from '../../constants/theme';
import { useAuthStore } from '../../store/useAuthStore';
import { supabase } from '../../services/supabase';
import { useOrderStore } from '../../store/useOrderStore';
import { RootStackParamList } from '../../navigation/types';
import { navigationRef } from '../../navigation/navigationRef';

const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { partner, setOnlineStatus, fetchUserProfile, isProfileComplete, hasDeferredProfile } = useAuthStore();
  const isApproved = partner?.verification_status === 'approved';
  const isRejected = partner?.verification_status === 'rejected';
  const { setIsOnline } = useOrderStore();

  const [loadingStats, setLoadingStats] = useState(false);
  const [stats, setStats] = useState({ totalDeliveries: 0, averageRating: 0 });
  const [online, setOnline] = useState(partner?.online_status ?? false);
  const [toggling, setToggling] = useState(false);
  const showCompleteOnboarding = !isProfileComplete || !partner;

  useFocusEffect(
    useCallback(() => {
      fetchUserProfile();
    }, [fetchUserProfile])
  );

  const verificationBadge = useMemo(() => {
    if (!partner) return { label: 'Not verified', color: theme.palette.muted };
    switch (partner.verification_status) {
      case 'approved':
        return { label: 'Approved', color: theme.palette.primaryNeon };
      case 'pending':
        return { label: 'Pending', color: theme.palette.warning };
      case 'rejected':
        return { label: 'Rejected', color: theme.palette.accent };
      default:
        return { label: 'Unknown', color: theme.palette.muted };
    }
  }, [partner]);

  const handleCompleteOnboarding = useCallback(() => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('Auth');
      return;
    }
    navigation.getParent()?.navigate('Auth');
  }, [navigation]);

  useEffect(() => {
    if (!partner?.id) return;
    const load = async () => {
      setLoadingStats(true);
      try {
        const [{ count: deliveriesCount }, { data: rating }] = await Promise.all([
          supabase
            .from('orders')
            .select('id', { count: 'exact', head: true })
            .eq('assigned_partner_id', partner.id)
            .eq('status', 'completed'),
          supabase
            .from('ratings')
            .select('rating')
            .eq('partner_id', partner.id),
        ]);

        const totalDeliveries = deliveriesCount ?? 0;
        const averageRating = rating && rating.length > 0
          ? rating.reduce((acc, item) => acc + (item.rating ?? 0), 0) / rating.length
          : 0;

        setStats({ totalDeliveries, averageRating });
      } catch (error) {
        console.warn('Profile stats load failed', error);
      } finally {
        setLoadingStats(false);
      }
    };

    load();
  }, [partner?.id]);

  useEffect(() => {
    setOnline(partner?.online_status ?? false);
  }, [partner?.online_status]);

  const handleToggle = async () => {
    if (!partner) return;
    if (!isApproved) {
      Alert.alert('Verification pending', 'You can go online once your documents are approved.');
      return;
    }

    const next = !online;
    try {
      setOnline(next);
      setToggling(true);
      await setOnlineStatus(next);
      setIsOnline(next);
      fetchUserProfile();
    } catch (error) {
      console.warn('Toggle online failed', error);
      setOnline(!next);
      Alert.alert('Unable to update', 'Please try again later.');
    } finally {
      setToggling(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.name}>{partner?.name ?? 'Partner'}</Text>
          <Text style={styles.phone}>{partner?.phone ?? '—'}</Text>
        </View>
        <View style={[styles.badge, { backgroundColor: verificationBadge.color }]}> 
          <Text style={styles.badgeText}>{verificationBadge.label}</Text>
        </View>
      </View>

      {isRejected ? (
        <View style={styles.alertBox}>
          <Ionicons name="alert-circle" size={18} color={theme.palette.background} />
          <Text style={styles.alertText}>Your verification was rejected. Please re-upload documents in the Documents tab.</Text>
        </View>
      ) : null}

      {showCompleteOnboarding ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Complete onboarding</Text>
          <Text style={styles.helper}>Finish your profile setup to unlock payouts and go online without restrictions.</Text>
          <TouchableOpacity style={styles.primaryButton} onPress={handleCompleteOnboarding}>
            <Text style={styles.primaryButtonText}>Continue profile setup</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {!partner ? (
        <View style={styles.placeholderCard}>
          <Ionicons name="document-text-outline" size={24} color={theme.palette.primaryNeon} />
          <Text style={styles.placeholderTitle}>Profile details pending</Text>
          <Text style={styles.placeholderText}>
            We haven’t received your profile information yet. Complete onboarding to unlock payouts and go online.
          </Text>
          <TouchableOpacity style={styles.primaryButton} onPress={handleCompleteOnboarding}>
            <Text style={styles.primaryButtonText}>Start profile setup</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Status</Text>
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>Online</Text>
              <Switch
                value={online}
                onValueChange={handleToggle}
                disabled={!isApproved || toggling}
                trackColor={{ true: theme.palette.primary, false: theme.palette.glassStroke }}
                thumbColor={online ? theme.palette.primaryNeon : '#f4f3f4'}
              />
            </View>
            {!isApproved ? (
              <Text style={styles.helper}>Online status is locked until your verification is approved.</Text>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Performance</Text>
            <View style={styles.statGrid}>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Total deliveries</Text>
                {loadingStats ? (
                  <ActivityIndicator color={theme.palette.primaryNeon} />
                ) : (
                  <Text style={styles.statValue}>{stats.totalDeliveries}</Text>
                )}
              </View>
              <View style={styles.statCard}>
                <Text style={styles.statLabel}>Average rating</Text>
                {loadingStats ? (
                  <ActivityIndicator color={theme.palette.primaryNeon} />
                ) : (
                  <View style={styles.ratingRow}>
                    <Ionicons name="star" size={18} color={theme.palette.primaryNeon} />
                    <Text style={styles.statValue}>{stats.averageRating.toFixed(1)}</Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Payouts</Text>
            <Text style={styles.helper}>View wallet for detailed balances and initiate withdrawals.</Text>
          </View>
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: theme.spacing.xl,
    gap: theme.spacing.xl,
    backgroundColor: theme.palette.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  name: {
    ...theme.typography.headingLg,
    color: theme.palette.textPrimary,
  },
  phone: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.xs,
  },
  badge: {
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  badgeText: {
    ...theme.typography.caption,
    color: theme.palette.background,
  },
  section: {
    gap: theme.spacing.md,
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
  },
  sectionTitle: {
    ...theme.typography.headingMd,
    color: theme.palette.textPrimary,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleLabel: {
    ...theme.typography.body,
    color: theme.palette.textPrimary,
  },
  helper: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
  },
  primaryButton: {
    marginTop: theme.spacing.md,
    paddingVertical: 14,
    borderRadius: theme.radii.md,
    backgroundColor: theme.palette.primary,
    alignItems: 'center',
  },
  primaryButtonText: {
    ...theme.typography.headingMd,
    color: theme.palette.background,
  },
  statGrid: {
    flexDirection: 'row',
    gap: theme.spacing.md,
  },
  statCard: {
    flex: 1,
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radii.md,
    padding: theme.spacing.md,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    gap: theme.spacing.sm,
  },
  statLabel: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
  },
  statValue: {
    ...theme.typography.headingMd,
    color: theme.palette.textPrimary,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.xs,
  },
  alertBox: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    backgroundColor: theme.palette.accent,
    padding: theme.spacing.md,
    borderRadius: theme.radii.md,
    alignItems: 'center',
  },
  alertText: {
    ...theme.typography.body,
    color: theme.palette.background,
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.palette.background,
  },
  placeholderCard: {
    marginTop: theme.spacing.md,
    gap: theme.spacing.md,
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.xl,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    alignItems: 'flex-start',
  },
  placeholderTitle: {
    ...theme.typography.headingMd,
    color: theme.palette.textPrimary,
  },
  placeholderText: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
  },
});

export default ProfileScreen;
