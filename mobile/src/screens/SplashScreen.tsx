import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  StatusBar,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../services/supabase';

const { width } = Dimensions.get('window');

export default function SplashScreen({ navigation }: any) {
  const [targetRoute, setTargetRoute] = useState<'MainTabs' | 'Login' | null>(null);

  // Animações
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;
  const barAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let isMounted = true;

    // 1. Animação de entrada
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    // 2. Barra de progresso (2.2s)
    Animated.timing(barAnim, {
      toValue: 1,
      duration: 2200,
      useNativeDriver: false,
    }).start();

    // 3. Verifica sessão ativa no novo Supabase enquanto a animação roda
    const checkSessionAndNavigate = async () => {
      const minDelay = new Promise(resolve => setTimeout(resolve, 2200));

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

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#000" />

      <TouchableOpacity activeOpacity={1} onPress={handlePress} style={styles.touchableArea}>
        <Animated.View
          style={[styles.brandWrapper, { opacity: fadeAnim, transform: [{ scale: scaleAnim }] }]}
        >
          {/* LOGO BOX */}
          <View style={styles.logoBox}>
            <View style={styles.logoIconRow}>
              <Ionicons name="barbell" size={60} color="#fff" style={styles.iconBack} />
              <Ionicons name="flash" size={40} color="#3b82f6" style={styles.iconFront} />
            </View>
          </View>

          <Text style={styles.brandName}>
            IRON<Text style={styles.brandSuffix}>PRO</Text>
          </Text>
          <Text style={styles.tagline}>AI PERFORMANCE SYSTEM</Text>
        </Animated.View>

        {/* BARRA DE PROGRESSO */}
        <View style={styles.loadingContainer}>
          <View style={styles.progressBarBg}>
            <Animated.View style={[styles.progressBarFill, { width: widthInterpolated }]} />
          </View>

          <Text style={styles.loadingText}>
            {targetRoute ? 'INICIANDO...' : 'CARREGANDO SISTEMA...'}
          </Text>
        </View>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  touchableArea: {
    flex: 1,
    width,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  brandWrapper: {
    alignItems: 'center',
  },
  logoBox: {
    width: 120,
    height: 120,
    borderRadius: 24,
    backgroundColor: '#09090b',
    borderWidth: 2,
    borderColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 15,
    shadowColor: '#3b82f6',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 25,
    elevation: 10,
  },
  logoIconRow: {
    position: 'relative',
    width: 80,
    height: 80,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBack: {
    transform: [{ rotate: '-45deg' }],
    opacity: 0.9,
  },
  iconFront: {
    position: 'absolute',
    bottom: 5,
    right: 10,
    textShadowColor: 'rgba(0,0,0,1)',
    textShadowOffset: { width: 2, height: 2 },
    textShadowRadius: 4,
  },
  brandName: {
    fontSize: 48,
    fontWeight: '900',
    color: '#fff',
    letterSpacing: 1,
    fontStyle: 'italic',
  },
  brandSuffix: {
    color: '#3b82f6',
  },
  tagline: {
    color: '#52525b',
    fontSize: 10,
    letterSpacing: 4,
    marginTop: 5,
    fontWeight: 'bold',
  },
  loadingContainer: {
    position: 'absolute',
    bottom: 80,
    width: '100%',
    alignItems: 'center',
  },
  progressBarBg: {
    width: 180,
    height: 4,
    backgroundColor: '#27272a',
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 12,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#3b82f6',
  },
  loadingText: {
    color: '#3b82f6',
    fontSize: 12,
    fontWeight: 'bold',
    letterSpacing: 1.5,
    opacity: 0.9,
  },
});