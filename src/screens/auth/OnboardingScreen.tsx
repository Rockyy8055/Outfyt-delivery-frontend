import React from 'react';
import { View, Text, StyleSheet, Dimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';

import { theme } from '../../constants/theme';
import PrimaryButton from '../../components/buttons/PrimaryButton';

const benefits = [
  'Realtime order assignments with neon alerts',
  'Guaranteed payouts every 7 days straight to your bank',
  'SOS support & live tracking for every delivery',
];

const OnboardingScreen: React.FC = () => {
  const navigation = useNavigation();

  return (
    <LinearGradient
      colors={['rgba(5,5,17,0.95)', 'rgba(10,15,46,0.95)', 'rgba(5,5,17,0.98)']}
      style={styles.background}
    >
        <View style={styles.hero}>
          <Text style={styles.badge}>OUTFYT PARTNER</Text>
          <Text style={styles.title}>Deliver faster. Earn smarter.</Text>
          <Text style={styles.subtitle}>
            Join the neon fleet and unlock peak-hour surge boosts, transparent earnings, and advanced safety support.
          </Text>
        </View>

        <View style={styles.benefitsContainer}>
          {benefits.map((item) => (
            <View key={item} style={styles.benefitRow}>
              <LinearGradient
                colors={[theme.palette.primary, theme.palette.primaryNeon]}
                style={styles.iconBadge}
              >
                <Ionicons name="sparkles" size={18} color={theme.palette.background} />
              </LinearGradient>
              <Text style={styles.benefitText}>{item}</Text>
            </View>
          ))}
        </View>

        <PrimaryButton
          label="Get Started"
          onPress={() => navigation.navigate('Login' as never)}
          style={styles.cta}
        />
      </LinearGradient>
    );
};

const styles = StyleSheet.create({
  background: {
    flex: 1,
    paddingHorizontal: theme.spacing.xl,
    paddingVertical: theme.spacing.xxl,
    justifyContent: 'space-between',
  },
  hero: {
    marginTop: theme.spacing.xxl,
  },
  badge: {
    ...theme.typography.caption,
    color: theme.palette.primaryNeon,
    alignSelf: 'flex-start',
    borderRadius: theme.radii.pill,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    backgroundColor: 'rgba(140,255,218,0.08)',
    borderWidth: 1,
    borderColor: theme.palette.border,
  },
  title: {
    ...theme.typography.headingXL,
    fontSize: 36,
    color: theme.palette.textPrimary,
    marginTop: theme.spacing.lg,
    maxWidth: Dimensions.get('window').width * 0.8,
  },
  subtitle: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.md,
    lineHeight: 24,
  },
  benefitsContainer: {
    backgroundColor: theme.palette.surface,
    borderRadius: theme.radii.lg,
    padding: theme.spacing.lg,
    borderWidth: 1,
    borderColor: theme.palette.glassStroke,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 18,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  benefitText: {
    ...theme.typography.body,
    color: theme.palette.textPrimary,
    flex: 1,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: theme.spacing.md,
  },
  cta: {
    marginTop: theme.spacing.xxl,
  },
});

export default OnboardingScreen;
