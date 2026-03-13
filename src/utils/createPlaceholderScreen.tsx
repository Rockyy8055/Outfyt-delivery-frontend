// @ts-nocheck
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { theme } from '../constants/theme';

export const createPlaceholderScreen = (title: string, subtitle?: string) => {
  const Screen: React.FC = () => (
    <View style={styles.container}>
      <Text style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      <Text style={styles.helper}>Design and logic pending implementation.</Text>
    </View>
  );

  Screen.displayName = `${title.replace(/\s+/g, '')}Screen`;

  return Screen;
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: theme.spacing.xl,
    backgroundColor: theme.palette.background,
  },
  title: {
    ...theme.typography.headingLg,
    color: theme.palette.primaryNeon,
    textAlign: 'center',
  },
  subtitle: {
    ...theme.typography.body,
    color: theme.palette.textSecondary,
    textAlign: 'center',
    marginTop: theme.spacing.md,
  },
  helper: {
    ...theme.typography.caption,
    color: theme.palette.muted,
    marginTop: theme.spacing.lg,
  },
});
