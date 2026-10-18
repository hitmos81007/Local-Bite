import React from 'react';
import { View, StyleSheet } from 'react-native';
import { VegKind } from '@localbite/shared-types';

interface VegBadgeProps {
  vegKind?: VegKind | string;
  size?: number;
}

export const VegBadge: React.FC<VegBadgeProps> = ({ vegKind = VegKind.VEG, size = 16 }) => {
  const isVeg = vegKind.toLowerCase() === VegKind.VEG;
  const isEgg = vegKind.toLowerCase() === VegKind.EGG;
  const borderColor = isVeg ? '#13795B' : isEgg ? '#D97706' : '#B42318';
  const dotColor = isVeg ? '#13795B' : isEgg ? '#D97706' : '#B42318';

  return (
    <View
      style={[
        styles.box,
        {
          width: size,
          height: size,
          borderColor,
        },
      ]}
    >
      <View
        style={[
          styles.dot,
          {
            width: size * 0.45,
            height: size * 0.45,
            borderRadius: (size * 0.45) / 2,
            backgroundColor: dotColor,
          },
        ]}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    borderWidth: 1.5,
    borderRadius: 3,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  dot: {},
});
