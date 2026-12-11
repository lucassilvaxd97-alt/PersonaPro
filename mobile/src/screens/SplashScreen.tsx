import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  StatusBar,
  TouchableOpacity,
  Dimensions,
  Easing,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Circle } from 'react-native-svg';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

const { width, height } = Dimensions.get('window');

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface AnimatedRitmaLogoProps {
  strokeAnim1: Animated.Value;
  strokeAnim2: Animated.Value;
  dotScaleAnim: Animated.Value;
  pulseAnim: Animated.Value;
}

function AnimatedRitmaLogo({
  strokeAnim1,
  strokeAnim2,
  dotScaleAnim,
  pulseAnim,
}: AnimatedRitmaLogoProps) {
  const dashOffset1 = strokeAnim1.interpolate({
    inputRange: [0, 1],
    outputRange: [110, 0],
  });

  const dashOffset2 = strokeAnim2.interpolate({
    inputRange: [0, 1],
    outputRange: [65, 0],
  });

  const pulseRadius = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [34, 54],
  });

  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.35, 0.14, 0],
  });

  return (
    <View style={styles.logoContainer}>
      <Svg width={116} height={116} viewBox="0 0 116 116" fill="none">
        {/* Anel de pulso expansivo */}
        <AnimatedCircle
          cx={58}
          cy={58}
          r={pulseRadius}
          stroke={ritmaTheme.colors.lime}
          strokeWidth={1.5}
          strokeOpacity={pulseOpacity}
        />

        {/* Base circular sutil */}
        <Circle
          cx={58}
          cy={58}
          r={42}
          fill={ritmaTheme.colors.forestElevated}
          stroke="rgba(212, 250, 112, 0.22)"
          strokeWidth={1.5}
        />

        {/* Traço 1: Haste inclinada do "r" desenhando em tempo real */}
        <AnimatedPath
          d="M39 76L51.5 44C53.6 38.6 58.6 35 64.4 35H75"
          stroke={ritmaTheme.colors.lime}
          strokeWidth={10.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={110}
          strokeDashoffset={dashOffset1}
        />

        {/* Traço 2: Curva de impulso inferior */}
        <AnimatedPath
          d="M46 63C54.5 63 59.5 57.2 63 48.5"
          stroke={ritmaTheme.colors.lime}
          strokeWidth={9}
          strokeLinecap="round"
          strokeDasharray={65}
          strokeDashoffset={dashOffset2}
        />

        {/* Ponto de cadência */}
        <AnimatedCircle
          cx={75}
          cy={68}
          r={5}
          fill={ritmaTheme.colors.background}
          scale={dotScaleAnim}
        />
      </Svg>
    </View>
  );
}

export default function SplashScreen({ navigation }: any) {
  const [targetRoute, setTargetRoute] = useState<'MainTabs' | 'Login' | null>(null);
  const [percent, setPercent] = useState(0);

  // Animações de desenho do logo
  const strokeAnim1 = useRef(new Animated.Value(0)).current;
  const strokeAnim2 = useRef(new Animated.Value(0)).current;
  const dotScaleAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  // Animações de texto e barra de progresso
  const textFadeAnim = useRef(new Animated.Value(0)).current;
  const textSlideAnim = useRef(new Animated.Value(12)).current;
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let isMounted = true;

    // Atualiza porcentagem visual acompanhando a barra
    const listenerId = barAnim.addListener(({ value }) => {
      if (isMounted) {
        setPercent(Math.round(value * 100));
      }
    });

    // 1. Sequência de desenho do símbolo + entrada da tipografia
    Animated.sequence([
      Animated.timing(strokeAnim1, {
        toValue: 1,
        duration: 850,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.parallel([
        Animated.timing(strokeAnim2, {
          toValue: 1,
          duration: 550,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.spring(dotScaleAnim, {
          toValue: 1,
          friction: 5,
          tension: 60,
          useNativeDriver: false,
        }),
        Animated.timing(textFadeAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.spring(textSlideAnim, {
          toValue: 0,
          friction: 7,
          tension: 45,
          useNativeDriver: true,
        }),
      ]),
    ]).start();

    // 2. Pulso contínuo ao redor do símbolo
    Animated.loop(
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 1800,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      })
    ).start();

    // 3. Progresso de carregamento (2.5s)
    Animated.timing(barAnim, {
      toValue: 1,
      duration: 2500,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    }).start();

    // 4. Verificação de sessão no Supabase
    const checkSessionAndNavigate = async () => {
      const minDelay = new Promise(resolve => setTimeout(resolve, 2600));

      const sessionCheck = supabase.auth
        .getSession()
        .then(({ data }) => (data.session ? 'MainTabs' : 'Login'))
        .catch(() => 'Login');

      const [, destination] = await Promise.all([minDelay, sessionCheck]);

      if (isMounted) {
        setTargetRoute(destination as 'MainTabs' | 'Login');
        navigation.replace(destination);
      }
    };

    checkSessionAndNavigate();

    return () => {
      isMounted = false;
      barAnim.removeListener(listenerId);
    };
  }, []);

  const handlePress = () => {
    if (targetRoute) {
      navigation.replace(targetRoute);
    }
  };

  const widthInterpolated = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  const getStatusLabel = () => {
    if (percent < 35) return 'Sincronizando treinos...';
    if (percent < 75) return 'Preparando nutrição e metas...';
    if (percent < 100) return 'Ajustando seu ritmo...';
    return 'Tudo pronto';
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={ritmaTheme.colors.forest} />

      {/* FAIXAS DIAGONAIS SUTIS DE FUNDO */}
      <View pointerEvents="none" style={styles.stripesContainer}>
        <View style={[styles.diagonalStripe, styles.stripeOne]} />
        <View style={[styles.diagonalStripe, styles.stripeTwo]} />
      </View>

      <TouchableOpacity activeOpacity={1} onPress={handlePress} style={styles.touchableArea}>
        {/* ÁREA CENTRAL: SÍMBOLO DESENHANDO + MARCA */}
        <View style={styles.centerSection}>
          <AnimatedRitmaLogo
            strokeAnim1={strokeAnim1}
            strokeAnim2={strokeAnim2}
            dotScaleAnim={dotScaleAnim}
            pulseAnim={pulseAnim}
          />

          <Animated.View
            style={[
              styles.wordmarkWrapper,
              {
                opacity: textFadeAnim,
                transform: [{ translateY: textSlideAnim }],
              },
            ]}
          >
            <Text style={styles.brandName}>ritma.</Text>
            <Text style={styles.tagline}>Treino e alimentação no seu ritmo.</Text>
          </Animated.View>
        </View>

        {/* CARD DE CARREGAMENTO EDITORIAL */}
        <View style={styles.loadingCard}>
          <View style={styles.loadingHeaderRow}>
            <View style={styles.statusDotRow}>
              <View style={styles.liveDot} />
              <Text style={styles.loadingStatusText}>{getStatusLabel()}</Text>
            </View>
            <Text style={styles.percentText}>{percent}%</Text>
          </View>

          <View style={styles.progressBarBg}>
            <Animated.View style={[styles.progressBarFill, { width: widthInterpolated }]} />
          </View>
        </View>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.forest,
    overflow: 'hidden',
  },

  // FAIXAS DIAGONAIS DECORATIVAS
  stripesContainer: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  diagonalStripe: {
    position: 'absolute',
    top: -height * 0.15,
    width: 48,
    height: height * 1.4,
    backgroundColor: ritmaTheme.colors.forestElevated,
    opacity: 0.55,
    transform: [{ rotate: '22deg' }],
  },
  stripeOne: {
    right: width * 0.18,
  },
  stripeTwo: {
    right: -10,
  },

  touchableArea: {
    flex: 1,
    width,
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 40,
    paddingBottom: 36,
  },

  // CENTRO
  centerSection: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    marginBottom: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkWrapper: {
    alignItems: 'center',
  },
  brandName: {
    fontSize: 54,
    fontWeight: '900',
    color: ritmaTheme.colors.background,
    letterSpacing: -2,
    lineHeight: 58,
  },
  tagline: {
    color: ritmaTheme.colors.lime,
    fontSize: 15,
    fontWeight: '600',
    marginTop: 6,
    letterSpacing: -0.2,
  },

  // CARD DE CARREGAMENTO INFERIOR
  loadingCard: {
    backgroundColor: 'rgba(29, 58, 41, 0.85)',
    borderRadius: ritmaTheme.radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(212, 250, 112, 0.18)',
  },
  loadingHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  statusDotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: ritmaTheme.colors.lime,
  },
  loadingStatusText: {
    color: ritmaTheme.colors.textOnForest,
    fontSize: 13,
    fontWeight: '600',
  },
  percentText: {
    color: ritmaTheme.colors.lime,
    fontSize: 13,
    fontWeight: '800',
  },
  progressBarBg: {
    width: '100%',
    height: 6,
    backgroundColor: ritmaTheme.colors.forest,
    borderRadius: ritmaTheme.radius.pill,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: ritmaTheme.radius.pill,
  },
});