import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../../theme/ThemeContext';

export type DonutSlice = { color: string; pct: number };

export function DonutChart({
  slices,
  centerTop,
  centerBottom,
  size = 150,
}: {
  slices: DonutSlice[];
  centerTop: string;
  centerBottom: string;
  size?: number;
}) {
  const { colors, fonts, fontSizes } = useTheme();
  const stroke = 20;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const positioned = slices.map((s, i) => ({
    ...s,
    offset: slices.slice(0, i).reduce((sum, x) => sum + x.pct, 0),
  }));

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.surfaceAlt}
          strokeWidth={stroke}
          fill="none"
        />
        {positioned.map((s, i) => {
          const dash = Math.max(s.pct * c - 2, 0.5);
          return (
            <Circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={s.color}
              strokeWidth={stroke}
              fill="none"
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={-s.offset * c}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          );
        })}
      </Svg>
      <Text
        numberOfLines={1}
        style={{
          fontFamily: fonts.display.medium,
          fontSize: fontSizes.subheading,
          color: colors.text,
          maxWidth: size - stroke * 2 - 8,
        }}
      >
        {centerTop}
      </Text>
      <Text
        style={{
          fontFamily: fonts.body.medium,
          fontSize: fontSizes.caption,
          color: colors.textTertiary,
          letterSpacing: 1,
          textTransform: 'uppercase',
        }}
      >
        {centerBottom}
      </Text>
    </View>
  );
}
