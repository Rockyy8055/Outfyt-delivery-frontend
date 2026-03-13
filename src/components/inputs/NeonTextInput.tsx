import React from 'react';
import { TextInput, View, StyleSheet, TextInputProps, Text } from 'react-native';
import { theme } from '../../constants/theme';

interface NeonTextInputProps extends TextInputProps {
  label?: string;
  hint?: string;
  error?: string;
  style?: TextInputProps['style'];
}

const NeonTextInput: React.FC<NeonTextInputProps> = (props: NeonTextInputProps) => {
  const { label, hint, error, style, ...rest } = props;
  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={theme.palette.muted}
        style={[styles.input, style]}
        {...rest}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: theme.spacing.md,
  },
  label: {
    ...theme.typography.caption,
    color: theme.palette.primaryNeon,
    marginBottom: theme.spacing.xs,
  },
  hint: {
    ...theme.typography.caption,
    color: theme.palette.textSecondary,
    marginTop: theme.spacing.xs,
  },
  error: {
    ...theme.typography.caption,
    color: theme.palette.error,
    marginTop: theme.spacing.xs,
  },
  input: {
    backgroundColor: theme.palette.surfaceElevated,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.palette.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 14,
    color: theme.palette.textPrimary,
    ...theme.typography.body,
  },
});

export default NeonTextInput;
