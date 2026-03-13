import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

import { theme } from '../../constants/theme';

export const NetworkBanner: React.FC = () => (
  <View style={styles.container}>
    <Text style={styles.text}>You are offline. Some actions will retry automatically once you’re back online.</Text>
  </View>
);

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: theme.palette.accent,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.xl,
  },
  text: {
    ...theme.typography.caption,
    color: theme.palette.background,
    textAlign: 'center',
  },
});
