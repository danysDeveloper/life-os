import React from 'react';
import {
  KeyboardAvoidingView,
  KeyboardTypeOptions,
  Modal,
  Pressable,
  StyleProp,
  Text,
  TextInput,
  View,
  ViewStyle,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeContext';
import { hitSlop } from '../theme/tokens';

export function Screen({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={[
        { flex: 1, backgroundColor: colors.bg, paddingTop: insets.top },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  right,
}: {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}) {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'flex-end',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.lg,
        paddingBottom: spacing.md,
      }}
    >
      <View style={{ flex: 1 }}>
        {subtitle ? (
          <Text
            style={{
              fontFamily: fonts.body.medium,
              fontSize: fontSizes.caption,
              color: colors.textTertiary,
              letterSpacing: 2,
              textTransform: 'uppercase',
              marginBottom: spacing.xs,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
        <Text
          style={{
            fontFamily: fonts.display.regular,
            fontSize: fontSizes.title,
            color: colors.text,
            lineHeight: fontSizes.title * 1.15,
          }}
        >
          {title}
        </Text>
      </View>
      {right}
    </View>
  );
}

export function SectionLabel({ label, count }: { label: string; count?: number }) {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'baseline',
        gap: spacing.sm,
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.lg,
        paddingBottom: spacing.sm,
      }}
    >
      <Text
        style={{
          fontFamily: fonts.body.semibold,
          fontSize: fontSizes.caption,
          color: colors.textSecondary,
          letterSpacing: 1.6,
          textTransform: 'uppercase',
        }}
      >
        {label}
      </Text>
      {count != null ? (
        <Text
          style={{
            fontFamily: fonts.display.italic,
            fontSize: fontSizes.callout,
            color: colors.textTertiary,
          }}
        >
          {count}
        </Text>
      ) : null}
    </View>
  );
}

export function Surface({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, radii, spacing } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: colors.surface,
          borderColor: colors.hairline,
          borderWidth: 1,
          borderRadius: radii.md,
          padding: spacing.lg,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      hitSlop={hitSlop}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        {
          backgroundColor: colors.accent,
          borderRadius: radii.sm,
          paddingVertical: spacing.md + 2,
          paddingHorizontal: spacing.xl,
          alignItems: 'center',
          opacity: disabled ? 0.4 : pressed ? 0.82 : 1,
        },
      ]}
    >
      <Text
        style={{
          fontFamily: fonts.body.semibold,
          fontSize: fontSizes.body,
          color: colors.textInverse,
          letterSpacing: 0.2,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function QuietButton({
  label,
  onPress,
  color,
}: {
  label: string;
  onPress: () => void;
  color?: string;
}) {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={hitSlop}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        {
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: radii.sm,
          paddingVertical: spacing.md + 2,
          paddingHorizontal: spacing.xl,
          alignItems: 'center',
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text
        style={{
          fontFamily: fonts.body.medium,
          fontSize: fontSizes.body,
          color: color ?? colors.text,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function IconButton({
  name,
  onPress,
  color,
  size = 20,
  label,
}: {
  name: React.ComponentProps<typeof Feather>['name'];
  onPress: () => void;
  color?: string;
  size?: number;
  label?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={hitSlop}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [{ opacity: pressed ? 0.6 : 1, padding: 4 }]}
    >
      <Feather name={name} size={size} color={color ?? colors.textSecondary} />
    </Pressable>
  );
}

export function AddRow({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => [
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.md,
          borderWidth: 1,
          borderColor: colors.hairline,
          borderRadius: radii.md,
          paddingVertical: spacing.md + 2,
          paddingHorizontal: spacing.lg,
          marginHorizontal: spacing.xl,
          marginTop: spacing.sm,
          opacity: pressed ? 0.65 : 1,
        },
      ]}
    >
      <Feather name="plus" size={16} color={colors.textTertiary} />
      <Text
        style={{
          fontFamily: fonts.body.regular,
          fontSize: fontSizes.body,
          color: colors.textTertiary,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function EmptyState({ line }: { line: string }) {
  const { colors, fonts, fontSizes, spacing } = useTheme();
  return (
    <View
      style={{
        alignItems: 'center',
        paddingVertical: spacing.xxxl,
        paddingHorizontal: spacing.xl,
      }}
    >
      <Text
        style={{
          fontFamily: fonts.display.italic,
          fontSize: fontSizes.subheading,
          color: colors.textTertiary,
          textAlign: 'center',
          lineHeight: fontSizes.subheading * 1.4,
        }}
      >
        {line}
      </Text>
    </View>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  keyboardType,
  maxLength,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  maxLength?: number;
}) {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <Text
        style={{
          fontFamily: fonts.body.medium,
          fontSize: fontSizes.caption,
          color: colors.textSecondary,
          letterSpacing: 1.4,
          textTransform: 'uppercase',
        }}
      >
        {label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textTertiary}
        multiline={multiline}
        keyboardType={keyboardType}
        maxLength={maxLength}
        style={{
          fontFamily: fonts.body.regular,
          fontSize: fontSizes.body,
          color: colors.text,
          backgroundColor: colors.bg,
          borderColor: colors.hairline,
          borderWidth: 1,
          borderRadius: radii.sm,
          paddingHorizontal: spacing.md,
          paddingVertical: spacing.md,
          minHeight: multiline ? 84 : undefined,
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
    </View>
  );
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  colorFor,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  colorFor?: (v: T) => string | undefined;
}) {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: colors.bg,
        borderColor: colors.hairline,
        borderWidth: 1,
        borderRadius: radii.sm,
        padding: 3,
        gap: 3,
      }}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={String(opt.value)}
            accessibilityRole="button"
            onPress={() => {
              Haptics.selectionAsync();
              onChange(opt.value);
            }}
            style={[
              {
                flex: 1,
                alignItems: 'center',
                paddingVertical: spacing.sm,
                borderRadius: radii.sm - 2,
                backgroundColor: selected ? colors.surfaceAlt : 'transparent',
                borderWidth: 1,
                borderColor: selected ? colors.border : 'transparent',
              },
            ]}
          >
            <Text
              style={{
                fontFamily: selected ? fonts.body.semibold : fonts.body.regular,
                fontSize: fontSizes.callout,
                color: selected
                  ? colorFor?.(opt.value) ?? colors.text
                  : colors.textTertiary,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Sheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Cerrar" />
        <KeyboardAvoidingView
          behavior="padding"
          style={{
            backgroundColor: colors.bgElevated,
            borderTopLeftRadius: radii.lg,
            borderTopRightRadius: radii.lg,
            borderColor: colors.hairline,
            borderWidth: 1,
            borderBottomWidth: 0,
            paddingHorizontal: spacing.xl,
            paddingTop: spacing.md,
            paddingBottom: insets.bottom + spacing.lg,
            maxHeight: '88%',
          }}
        >
          <View
            style={{
              alignSelf: 'center',
              width: 36,
              height: 4,
              borderRadius: 2,
              backgroundColor: colors.border,
              marginBottom: spacing.md,
            }}
          />
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: spacing.lg,
            }}
          >
            <Text
              style={{
                fontFamily: fonts.display.medium,
                fontSize: fontSizes.heading,
                color: colors.text,
              }}
            >
              {title}
            </Text>
            <IconButton name="x" onPress={onClose} />
          </View>
          <View style={{ flexGrow: 1, flexShrink: 1, minHeight: 0, gap: spacing.lg }}>{children}</View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export function ConfirmDialog({
  visible,
  title,
  message,
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { colors, fonts, fontSizes, radii, spacing } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          alignItems: 'center',
          justifyContent: 'center',
          padding: spacing.xl,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 340,
            backgroundColor: colors.bgElevated,
            borderColor: colors.hairline,
            borderWidth: 1,
            borderRadius: radii.lg,
            padding: spacing.xl,
            gap: spacing.md,
          }}
        >
          <Text
            style={{
              fontFamily: fonts.display.medium,
              fontSize: fontSizes.heading,
              color: colors.text,
            }}
          >
            {title}
          </Text>
          <Text
            style={{
              fontFamily: fonts.body.regular,
              fontSize: fontSizes.body,
              color: colors.textSecondary,
            }}
          >
            {message}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={{
                flex: 1,
                borderWidth: 1,
                borderColor: colors.hairline,
                borderRadius: radii.sm,
                paddingVertical: spacing.md,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: fonts.body.medium,
                  fontSize: fontSizes.body,
                  color: colors.textSecondary,
                }}
              >
                Cancelar
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onConfirm}
              style={{
                flex: 1,
                backgroundColor: colors.danger,
                borderRadius: radii.sm,
                paddingVertical: spacing.md,
                alignItems: 'center',
              }}
            >
              <Text
                style={{
                  fontFamily: fonts.body.semibold,
                  fontSize: fontSizes.body,
                  color: colors.textInverse,
                }}
              >
                Eliminar
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
