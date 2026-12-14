import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Circle } from 'react-native-svg';

export function RitmaAmbientBackground() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 400 850" preserveAspectRatio="xMidYMid slice">
        <Defs>
          {/* Glow superior direito em verde-lima suave */}
          <RadialGradient id="limeGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#D9F874" stopOpacity="0.26" />
            <Stop offset="55%" stopColor="#A3D95B" stopOpacity="0.09" />
            <Stop offset="100%" stopColor="#F3F6F1" stopOpacity="0" />
          </RadialGradient>

          {/* Glow inferior esquerdo em verde-floresta translúcido */}
          <RadialGradient id="forestGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0%" stopColor="#2E6F4E" stopOpacity="0.14" />
            <Stop offset="60%" stopColor="#5C9E7B" stopOpacity="0.05" />
            <Stop offset="100%" stopColor="#F3F6F1" stopOpacity="0" />
          </RadialGradient>
        </Defs>

        {/* Círculo difuso topo-direita */}
        <Circle cx="340" cy="110" r="230" fill="url(#limeGlow)" />

        {/* Círculo difuso meio-esquerda */}
        <Circle cx="40" cy="460" r="240" fill="url(#forestGlow)" />

        {/* Círculo difuso base-direita */}
        <Circle cx="330" cy="760" r="210" fill="url(#limeGlow)" />
      </Svg>
    </View>
  );
}