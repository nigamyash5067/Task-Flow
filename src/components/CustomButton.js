import React from 'react';
import { TouchableOpacity, Text, ActivityIndicator, StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { SPACING, FONTS } from '../utils/constants';

const CustomButton = ({
  title,
  onPress,
  loading = false,
  variant = 'primary',
  icon,
  disabled = false,
  style,
  labelColor,
}) => {
  const { colors } = useTheme();
  const isOutline = variant === 'outline';
  const isGhost = variant === 'ghost';
  const isDanger = variant === 'danger';

  const spinnerColor = isOutline || isGhost ? colors.primary : isDanger ? colors.danger : '#FFFFFF';
  const textColor = labelColor
    ? labelColor
    : isDanger
    ? colors.danger
    : isOutline || isGhost
    ? colors.primary
    : '#FFFFFF';

  return (
    <TouchableOpacity
      style={[
        styles.button,
        { backgroundColor: colors.primary },
        isOutline && [styles.buttonOutline, { borderColor: colors.primary, backgroundColor: 'transparent' }],
        isGhost && [styles.buttonGhost, { backgroundColor: colors.primaryLight }],
        isDanger && styles.buttonDanger,
        (disabled || loading) && styles.buttonDisabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.75}
    >
      {loading ? (
        <ActivityIndicator color={spinnerColor} size="small" />
      ) : (
        <View style={styles.content}>
          {icon && <View style={styles.iconWrap}>{icon}</View>}
          <Text style={[styles.label, { color: textColor }]}>{title}</Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
  },
  buttonOutline: {
    borderWidth: 1.5,
  },
  buttonGhost: {},
  buttonDanger: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: '#EF4444',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: FONTS.sizes.base,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});

export default CustomButton;
