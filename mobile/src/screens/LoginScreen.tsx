import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  Alert,
  ActivityIndicator,
  Animated,
  Easing,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Circle } from 'react-native-svg';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function RitmaLoginLogo() {
  const strokeAnim1 = useRef(new Animated.Value(0)).current;
  const strokeAnim2 = useRef(new Animated.Value(0)).current;
  const dotScaleAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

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

    Animated.loop(
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 2000,
        easing: Easing.out(Easing.quad),
        useNativeDriver: false,
      })
    ).start();
  }, []);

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
    outputRange: [30, 44],
  });

  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.35, 0.14, 0],
  });

  return (
    <View style={styles.logoSvgWrapper}>
      <Svg width={92} height={92} viewBox="0 0 116 116" fill="none">
        {/* Pulso suave ao redor do emblema */}
        <AnimatedCircle
          cx={58}
          cy={58}
          r={pulseRadius}
          stroke={ritmaTheme.colors.forest}
          strokeWidth={1.5}
          strokeOpacity={pulseOpacity}
        />

        {/* Emblema circular verde-floresta */}
        <Circle
          cx={58}
          cy={58}
          r={42}
          fill={ritmaTheme.colors.forest}
        />

        {/* Traço 1: Haste principal do "r" */}
        <AnimatedPath
          d="M39 76L51.5 44C53.6 38.6 58.6 35 64.4 35H75"
          stroke={ritmaTheme.colors.lime}
          strokeWidth={10.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={110}
          strokeDashoffset={dashOffset1}
        />

        {/* Traço 2: Curva de impulso */}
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

export default function LoginScreen({ navigation }: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const showMessage = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const handleLogin = async () => {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail || !password) {
      showMessage('Campos Vazios', 'Por favor, digite seu e-mail e senha.');
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (error || !data.user) {
        setLoading(false);
        showMessage('Erro no Login', 'E-mail ou senha incorretos.');
        return;
      }

      const { error: profileError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', data.user.id)
        .single();

      if (profileError) {
        setLoading(false);
        showMessage(
          'Perfil não encontrado',
          'Sua conta foi autenticada, mas o perfil ainda não foi inicializado.'
        );
        return;
      }

      setLoading(false);
      navigation.replace('MainTabs');
    } catch (e) {
      setLoading(false);
      showMessage('Erro Inesperado', 'Não foi possível conectar ao servidor. Tente novamente.');
      console.error(e);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={ritmaTheme.colors.background} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <View style={styles.content}>
          {/* 1. IDENTIDADE RITMA. COM LOGO DESENHADO */}
          <View style={styles.logoArea}>
            <RitmaLoginLogo />
            <Text style={styles.appName}>ritma.</Text>
            <Text style={styles.tagline}>Treino e alimentação no seu ritmo.</Text>
          </View>

          {/* 2. FORMULÁRIO */}
          <View style={styles.form}>
            <View style={styles.inputGroup}>
              <Text style={styles.label}>E-mail</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="mail-outline"
                  size={20}
                  color={ritmaTheme.colors.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="seuemail@exemplo.com"
                  placeholderTextColor={ritmaTheme.colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={setEmail}
                />
              </View>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.label}>Senha</Text>
              <View style={styles.inputWrapper}>
                <Ionicons
                  name="lock-closed-outline"
                  size={20}
                  color={ritmaTheme.colors.textMuted}
                  style={styles.inputIcon}
                />
                <TextInput
                  style={styles.input}
                  placeholder="••••••"
                  placeholderTextColor={ritmaTheme.colors.textMuted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(prev => !prev)}
                  style={styles.eyeButton}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={20}
                    color={ritmaTheme.colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* BOTÃO PRIMÁRIO VERDE-LIMA */}
            <TouchableOpacity
              style={[styles.loginButton, loading && styles.loginButtonDisabled]}
              onPress={handleLogin}
              activeOpacity={0.85}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
              ) : (
                <>
                  <Text style={styles.loginButtonText}>Entrar no treino</Text>
                  <Ionicons name="arrow-forward" size={20} color={ritmaTheme.colors.textOnLime} />
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.forgotButton}>
              <Text style={styles.forgotText}>Esqueci minha senha</Text>
            </TouchableOpacity>

            {/* LINK PARA CADASTRO */}
            <View style={styles.divider}>
              <TouchableOpacity
                onPress={() => navigation.navigate('SignUp')}
                style={styles.signUpTouchable}
              >
                <Text style={styles.helperText}>
                  Ainda não tem conta? <Text style={styles.helperTextBold}>Crie agora</Text>
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.background,
  },
  keyboardView: {
    flex: 1,
    justifyContent: 'center',
  },
  content: {
    padding: ritmaTheme.spacing.xl,
    width: '100%',
  },

  // LOGO
  logoArea: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoSvgWrapper: {
    marginBottom: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appName: {
    fontSize: 36,
    fontWeight: '900',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -1.2,
  },
  tagline: {
    color: ritmaTheme.colors.textSecondary,
    fontSize: 14,
    marginTop: 4,
  },

  // FORM
  form: {
    width: '100%',
  },
  inputGroup: {
    marginBottom: 18,
  },
  label: {
    color: ritmaTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 8,
    marginLeft: 2,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.md,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    ...ritmaTheme.shadows.card,
  },
  inputIcon: {
    marginLeft: 16,
    marginRight: 10,
  },
  input: {
    flex: 1,
    color: ritmaTheme.colors.textPrimary,
    paddingVertical: 15,
    paddingRight: 12,
    fontSize: 15,
  },
  eyeButton: {
    paddingHorizontal: 14,
    paddingVertical: 14,
  },

  loginButton: {
    backgroundColor: ritmaTheme.colors.lime,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: ritmaTheme.radius.md,
    marginTop: 8,
    gap: 8,
  },
  loginButtonDisabled: {
    opacity: 0.7,
  },
  loginButtonText: {
    color: ritmaTheme.colors.textOnLime,
    fontSize: 16,
    fontWeight: '800',
  },

  forgotButton: {
    marginTop: 18,
    alignItems: 'center',
  },
  forgotText: {
    color: ritmaTheme.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },

  divider: {
    marginTop: 28,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: ritmaTheme.colors.border,
    paddingTop: 20,
  },
  signUpTouchable: {
    padding: 8,
  },
  helperText: {
    color: ritmaTheme.colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
  },
  helperTextBold: {
    color: ritmaTheme.colors.forest,
    fontWeight: '800',
  },
});