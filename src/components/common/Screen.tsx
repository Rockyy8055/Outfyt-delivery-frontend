import React from 'react';
import { View, StyleSheet, ViewProps } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { theme } from '../../constants/theme';

interface ScreenProps extends ViewProps {
  children: React.ReactNode;
  paddingHorizontal?: number;
  paddingTop?: number;
}

const Screen: React.FC<ScreenProps> = ({
  children,
  style,
  paddingHorizontal = theme.spacing.lg,
  paddingTop = theme.spacing.xl,
  ...rest
}) => {
  return (
    <View style={styles.container}>
      <LinearGradient
        colors={[theme.palette.background, '#0A0F2E', '#050511']}
        style={StyleSheet.absoluteFill}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      />
      <View
        {...rest}
        style={[
          styles.content,
          { paddingHorizontal, paddingTop },
          style,
        ]}
      >
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.palette.background,
  },
  content: {
    flex: 1,
  },
});

export default Screen;
