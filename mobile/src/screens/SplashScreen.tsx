import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  StatusBar,
  TouchableOpacity,
  Dimensions,
  ImageBackground,
  Easing,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Circle } from 'react-native-svg';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

const { width } = Dimensions.get('window');

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const HERO_IMAGE = require('../assets/ritma-hero.jpeg');

function RitmaTopBrand() {
  const strokeAnim1 = useRef(new Animated.Value(0)).current;
  const strokeAnim2 = useRef(new Animated.Value(0)).current;
  const dotScaleAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.timing(strokeAnim1, {
        toValue: 1,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.parallel([
        Animated.timing(strokeAnim2, {
          toValue: 1,
          duration: 450,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.spring(dotScaleAnim, {
          toValue: 1,
          friction: 5,
          tension: 60,
          useNativeDriver: false,
        }),
      ]),
    ]).start();
  }, []);

  const dashOffset1 = strokeAnim1.interpolate({
    inputRange: [0, 1],
    outputRange: [110, 0],
  });

  const dashOffset2 = strokeAnim2.interpolate({
    inputRange: [0, 1],
    outputRange: [65, 0],
  });

  return (
    <View style={styles.topBrandRow}>
      <Svg width={34} height={34} viewBox="0 0 116 116" fill="none">
        <Circle
          cx={58}
          cy={58}
          r={52}
          fill={ritmaTheme.colors.forest}
          stroke="rgba(212, 250, 112, 0.25)"
          strokeWidth={2}
        />
        <AnimatedPath
          d="M39 76L51.5 44C53.6 38.6 58.6 35 64.4 35H75"
          stroke={ritmaTheme.colors.lime}
          strokeWidth={11}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={110}
          strokeDashoffset={dashOffset1}
        />
        <AnimatedPath
          d="M46 63C54.5 63 59.5 57.2 63 48.5"
          stroke={ritmaTheme.colors.lime}
          strokeWidth={9.5}
          strokeLinecap="round"
          strokeDasharray={65}
          strokeDashoffset={dashOffset2}
        />
        <AnimatedCircle
          cx={75}
          cy={68}
          r={5.5}
          fill={ritmaTheme.colors.background}
          scale={dotScaleAnim}
        />
      </Svg>
      <Text style={styles.topBrandText}>ritma.</Text>
    </View>
  );
}

export default function SplashScreen({ navigation }: any) {
  const [targetRoute, setTargetRoute] = useState<'MainTabs' | 'Login' | null>(null);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideUpAnim = useRef(new Animated.Value(18)).current;
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let isMounted = true;
    let navigated = false;

    const goTo = (route: 'MainTabs' | 'Login') => {
      if (!isMounted || navigated) return;
      navigated = true;
      setTargetRoute(route);
      navigation.replace(route);
    };

    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 850,
        useNativeDriver: true,
      }),
      Animated.spring(slideUpAnim, {
        toValue: 0,
        friction: 7,
        tension: 42,
        useNativeDriver: true,
      }),
    ]).start();

    Animated.timing(barAnim, {
      toValue: 1,
      duration: 2400,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    }).start();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user) {
        goTo('MainTabs');
      }
    });

    const checkSessionAndNavigate = async () => {
      const hasOAuthParams =
        Platform.OS === 'web' &&
        typeof window !== 'undefined' &&
        (window.location.hash.includes('access_token') ||
          window.location.search.includes('code=') ||
          window.location.search.includes('error') ||
          window.location.hash.includes('error'));

      // Se houver retorno OAuth na URL, dá tempo extra para o Supabase concluir a troca
      const waitMs = hasOAuthParams ? 4000 : 2500;
      await new Promise(resolve => setTimeout(resolve, waitMs));

      const { data } = await supabase.auth.getSession();
      goTo(data.session ? 'MainTabs' : 'Login');
    };

    checkSessionAndNavigate();

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [navigation]);

  const handlePress = () => {
    if (targetRoute) {
      navigation.replace(targetRoute);
    }
  };

  const progressWidth = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <ImageBackground
        source={HERO_IMAGE}
        style={styles.backgroundImage}
        resizeMode="cover"
      >
        <LinearGradient
          colors={[
            'rgba(20, 41, 29, 0.52)',
            'rgba(20, 41, 29, 0.68)',
            'rgba(20, 41, 29, 0.96)',
            ritmaTheme.colors.forest,
          ]}
          locations={[0, 0.45, 0.78, 1]}
          style={styles.gradientOverlay}
        >
          <SafeAreaView style={styles.safeArea}>
            <TouchableOpacity
              activeOpacity={1}
              onPress={handlePress}
              style={styles.touchableContainer}
            >
              {/* TOPO ESQUERDO: LOGO RITMA. */}
              <View style={styles.headerRow}>
                <RitmaTopBrand />
              </View>

              {/* BASE: CHAMADA EDITORIAL + BARRA DE PROGRESSO */}
              <View style={styles.bottomContent}>
                <Animated.View
                  style={[
                    styles.copyBlock,
                    {
                      opacity: fadeAnim,
                      transform: [{ translateY: slideUpAnim }],
                    },
                  ]}
                >
                  <Text style={styles.kicker}>MOVIMENTO QUE CABE NA VIDA REAL</Text>
                  <Text style={styles.headline}>
                    Seu próximo{'\n'}passo começa aqui.
                  </Text>
                  <Text style={styles.subheadline}>
                    Treino e alimentação que acompanham o seu ritmo, todos os dias.
                  </Text>
                </Animated.View>

                {/* INDICADOR DE CARREGAMENTO */}
                <View style={styles.loaderSection}>
                  <Text style={styles.loaderLabel}>
                    {targetRoute ? 'ABRINDO SEU ESPAÇO' : 'PREPARANDO SEU ESPAÇO'}
                  </Text>

                  <View style={styles.progressTrack}>
                    <Animated.View
                      style={[styles.progressFill, { width: progressWidth }]}
                    >
                      <View style={styles.progressKnob} />
                    </Animated.View>
                  </View>

                  <Text style={styles.pillarsText}>
                    TREINO  •  NUTRIÇÃO  •  EVOLUÇÃO
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
          </SafeAreaView>
        </LinearGradient>
      </ImageBackground>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.forest,
  },
  backgroundImage: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  gradientOverlay: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  touchableContainer: {
    flex: 1,
    width,
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingTop: 14,
    paddingBottom: 28,
  },

  // TOP BRAND
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  topBrandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  topBrandText: {
    fontSize: 24,
    fontWeight: '900',
    color: ritmaTheme.colors.background,
    letterSpacing: -0.6,
  },

  // BOTTOM COPY & LOADER
  bottomContent: {
    width: '100%',
  },
  copyBlock: {
    marginBottom: 34,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '800',
    color: ritmaTheme.colors.lime,
    letterSpacing: 1.1,
    marginBottom: 10,
  },
  headline: {
    fontSize: 38,
    fontWeight: '900',
    color: ritmaTheme.colors.background,
    lineHeight: 42,
    letterSpacing: -1,
    marginBottom: 12,
  },
  subheadline: {
    fontSize: 15,
    color: ritmaTheme.colors.textOnForestMuted,
    lineHeight: 22,
    maxWidth: '92%',
  },

  // LOADER
  loaderSection: {
    width: '100%',
  },
  loaderLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: ritmaTheme.colors.textOnForestMuted,
    letterSpacing: 1.4,
    marginBottom: 10,
  },
  progressTrack: {
    width: '100%',
    height: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    borderRadius: 2,
    justifyContent: 'center',
    marginBottom: 14,
  },
  progressFill: {
    height: '100%',
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: 2,
    position: 'relative',
    justifyContent: 'center',
  },
  progressKnob: {
    position: 'absolute',
    right: -3,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: ritmaTheme.colors.lime,
  },
  pillarsText: {
    fontSize: 10,
    fontWeight: '700',
    color: 'rgba(247, 248, 245, 0.5)',
    letterSpacing: 1.5,
  },
});