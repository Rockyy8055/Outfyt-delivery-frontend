import React, { useMemo, useRef } from 'react';
import { TextInput, StyleSheet, View, TextInputProps } from 'react-native';
import { theme } from '../../constants/theme';

interface OTPInputProps {
  value: string;
  length?: number;
  onChange: (value: string) => void;
  disabled?: boolean;
  inputProps?: TextInputProps;
}

const OTPInput: React.FC<OTPInputProps> = ({ value, length = 6, onChange, disabled, inputProps }) => {
  const inputs = useMemo(() => new Array(length).fill(null), [length]);
  const refs = useRef<TextInput[]>([]);

  const handleChange = (text: string, index: number) => {
    const sanitized = text.replace(/[^0-9]/g, '');

    if (!sanitized) {
      const chars = value.split('');
      chars[index] = '';
      onChange(chars.join(''));
      return;
    }

    if (sanitized.length === length) {
      onChange(sanitized.slice(0, length));
      refs.current[length - 1]?.blur();
      return;
    }

    const chars = value.split('');
    sanitized.split('').forEach((char, offset) => {
      const targetIndex = index + offset;
      if (targetIndex < length) {
        chars[targetIndex] = char;
      }
    });

    const nextValue = chars.join('').slice(0, length);
    onChange(nextValue);

    const nextIndex = Math.min(index + sanitized.length, length - 1);
    refs.current[nextIndex]?.focus();
  };

  const handleKeyPress = (e: { nativeEvent: { key: string } }, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !value[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  };

  return (
    <View style={styles.container}>
      {inputs.map((_, index) => (
        <TextInput
          key={index}
          ref={(ref) => {
            if (ref) refs.current[index] = ref;
          }}
          style={[styles.input, value[index] ? styles.filled : undefined]}
          keyboardType="number-pad"
          maxLength={1}
          autoCorrect={false}
          autoCapitalize="none"
          inputMode="numeric"
          textContentType="oneTimeCode"
          autoComplete="sms-otp"
          importantForAutofill="yes"
          value={value[index] ?? ''}
          onChangeText={(text) => handleChange(text, index)}
          onKeyPress={(event) => handleKeyPress(event, index)}
          editable={!disabled}
          selectionColor={theme.palette.primaryNeon}
          {...inputProps}
        />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: theme.spacing.lg,
  },
  input: {
    width: 54,
    height: 64,
    borderRadius: theme.radii.md,
    borderWidth: 1,
    borderColor: theme.palette.border,
    backgroundColor: theme.palette.surface,
    textAlign: 'center',
    color: theme.palette.textPrimary,
    fontSize: 24,
    fontWeight: '600',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 12,
  },
  filled: {
    borderColor: theme.palette.primaryNeon,
  },
});

export default OTPInput;
