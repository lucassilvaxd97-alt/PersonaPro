import React, { useState, useEffect } from 'react';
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
  ImageBackground,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Circle } from 'react-native-svg';
import * as WebBrowser from 'expo-web-browser';
import { makeRedirectUri } from 'expo-auth-session';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

WebBrowser.maybeCompleteAuthSession();

const HERO_IMAGE = require('../assets/ritma-hero.jpeg');

function RitmaTopBrand() {
  return (
    <View style={styles.brandRow}>
      <Svg width={34} height={34} viewBox="0 0 116 116" fill="none">
        <Circle
          cx={58}
          cy={58}
          r={52}
          fill={ritmaTheme.colors.forest}
          stroke="rgba(212, 250, 112, 0.25)"
          strokeWidth={2}
        />
        <Path
          d="M39 76L51.5 44C53.6 38.6 58.6 35 64.4 35H75"
          stroke={ritmaTheme.colors.lime}
          strokeWidth={11}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M46 63C54.5 63 59.5 57.2 63 48.5"
          stroke={ritmaTheme.colors.lime}
          strokeWidth={9.5}
          strokeLinecap="round"
        />
        <Circle cx={75} cy={68} r={5.5} fill={ritmaTheme.colors.background} />
      </Svg>
      <Text style={styles.brandText}>ritma.</Text>
    </View>
  );
}

export default function LoginScreen({ navigation }: any) {
  const [emailModalVisible, setEmailModalVisible] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'apple' | 'google' | null>(null);

  const showMessage = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  useEffect(() => {
    let isMounted = true;

    // 1. Na Web, verifica se o Supabase devolveu algum erro na URL de retorno
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
      const oauthError =
        searchParams.get('error_description') ||
        hashParams.get('error_description') ||
        searchParams.get('error') ||
        hashParams.get('error');

      if (oauthError) {
        showMessage('Erro no Retorno Google', decodeURIComponent(oauthError));
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }

    const handleAuthenticatedUser = async (user: any) => {
      if (!user || !isMounted) return;

      await supabase.from('profiles').upsert(
        {
          id: user.id,
          full_name:
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.email?.split('@')[0] ||
            'Aluno Ritma',
          email: user.email,
          goal: 'Hipertrofia',
          weekly_frequency: 3,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id', ignoreDuplicates: true }
      );

      if (isMounted) {
        navigation.replace('MainTabs');
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        handleAuthenticatedUser(session.user);
      }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session?.user) {
          await handleAuthenticatedUser(session.user);
        }
      }
    );

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [navigation]);

  const handleSocialLogin = async (provider: 'apple' | 'google') => {
    setSocialLoading(provider);
    try {
      const redirectTo =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.origin
          : makeRedirectUri({
              scheme: 'ritma',
              path: 'auth/callback',
            });

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          skipBrowserRedirect: Platform.OS !== 'web',
        },
      });

      if (error) throw error;

      if (Platform.OS !== 'web' && data?.url) {
        const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);

        if (result.type === 'success' && result.url) {
          const fragment = result.url.split('#')[1] || result.url.split('?')[1] || '';
          const params = new URLSearchParams(fragment);
          const accessToken = params.get('access_token');
          const refreshToken = params.get('refresh_token');

          if (accessToken && refreshToken) {
            const { error: sessionError } = await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });
            if (sessionError) throw sessionError;

            navigation.replace('MainTabs');
          }
        }
      }
    } catch (err: any) {
      showMessage(
        provider === 'apple' ? 'Entrar com Apple' : 'Entrar com Google',
        err?.message ||
          'Não foi possível autenticar. Confira se o provedor está ativo no Supabase.'
      );
    } finally {
      setSocialLoading(null);
    }
  };

  const handleEmailLogin = async () => {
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
      setEmailModalVisible(false);
      navigation.replace('MainTabs');
    } catch (e) {
      setLoading(false);
      showMessage('Erro Inesperado', 'Não foi possível conectar ao servidor. Tente novamente.');
      console.error(e);
    }
  };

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
            'rgba(20, 41, 29, 0.45)',
            'rgba(20, 41, 29, 0.62)',
            'rgba(13, 28, 20, 0.94)',
            '#0D1C14',
          ]}
          locations={[0, 0.48, 0.78, 1]}
          style={styles.gradientOverlay}
        >
          <SafeAreaView style={styles.safeArea}>
            {/* TOPO ESQUERDO: LOGO RITMA. */}
            <View style={styles.topHeader}>
              <RitmaTopBrand />
            </View>

            {/* BASE: BOTÕES DE ENTRADA EMPILHADOS */}
            <View style={styles.bottomActions}>
              {/* 1. ENTRAR COM APPLE */}
              <TouchableOpacity
                style={styles.appleButton}
                onPress={() => handleSocialLogin('apple')}
                activeOpacity={0.88}
                disabled={socialLoading !== null}
              >
                {socialLoading === 'apple' ? (
                  <ActivityIndicator color="#111827" />
                ) : (
                  <>
                    <Ionicons name="logo-apple" size={20} color="#111827" />
                    <Text style={styles.appleButtonText}>Entrar com Apple</Text>
                  </>
                )}
              </TouchableOpacity>

              {/* 2. ENTRAR COM GOOGLE */}
              <TouchableOpacity
                style={styles.googleButton}
                onPress={() => handleSocialLogin('google')}
                activeOpacity={0.88}
                disabled={socialLoading !== null}
              >
                {socialLoading === 'google' ? (
                  <ActivityIndicator color={ritmaTheme.colors.background} />
                ) : (
                  <>
                    <Ionicons name="logo-google" size={18} color="#EA4335" />
                    <Text style={styles.googleButtonText}>Entrar com Google</Text>
                  </>
                )}
              </TouchableOpacity>

              {/* 3. CONTINUAR COM E-MAIL (LIMA) */}
              <TouchableOpacity
                style={styles.emailLimeButton}
                onPress={() => setEmailModalVisible(true)}
                activeOpacity={0.9}
              >
                <Text style={styles.emailLimeButtonText}>Continuar com e-mail</Text>
              </TouchableOpacity>

              {/* 4. RODAPÉ: OU CRIAR CONTA */}
              <TouchableOpacity
                style={styles.createAccountLink}
                onPress={() => navigation.navigate('SignUp')}
                activeOpacity={0.75}
              >
                <Text style={styles.createAccountText}>
                  Ou{' '}
                  <Text style={styles.createAccountUnderline}>criar conta</Text>
                </Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </LinearGradient>
      </ImageBackground>

      {/* BOTTOM SHEET DE LOGIN COM E-MAIL E SENHA */}
      <Modal
        visible={emailModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEmailModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalBackdrop}
        >
          <TouchableOpacity
            style={styles.flex}
            activeOpacity={1}
            onPress={() => setEmailModalVisible(false)}
          />

          <View style={styles.sheetContainer}>
            <View style={styles.sheetHandle} />

            <View style={styles.sheetHeaderRow}>
              <View>
                <Text style={styles.sheetTitle}>Entrar com e-mail</Text>
                <Text style={styles.sheetSubtitle}>
                  Digite seus dados para acessar o ritma.
                </Text>
              </View>

              <TouchableOpacity
                style={styles.closeBtn}
                onPress={() => setEmailModalVisible(false)}
              >
                <Ionicons
                  name="close"
                  size={20}
                  color={ritmaTheme.colors.textPrimary}
                />
              </TouchableOpacity>
            </View>

            {/* CAMPO E-MAIL */}
            <View style={styles.inputBox}>
              <Text style={styles.inputLabel}>E-mail</Text>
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

            {/* CAMPO SENHA */}
            <View style={styles.inputBox}>
              <Text style={styles.inputLabel}>Senha</Text>
              <View style={styles.passwordRow}>
                <TextInput
                  style={[styles.input, styles.flex]}
                  placeholder="••••••••"
                  placeholderTextColor={ritmaTheme.colors.textMuted}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity
                  onPress={() => setShowPassword(prev => !prev)}
                  style={styles.eyeBtn}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color={ritmaTheme.colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* BOTÃO SUBMIT */}
            <TouchableOpacity
              style={[styles.submitButton, loading && styles.disabledBtn]}
              onPress={handleEmailLogin}
              disabled={loading}
              activeOpacity={0.9}
            >
              {loading ? (
                <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
              ) : (
                <>
                  <Text style={styles.submitButtonText}>Entrar agora</Text>
                  <Ionicons
                    name="arrow-forward"
                    size={18}
                    color={ritmaTheme.colors.textOnLime}
                  />
                </>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  root: {
    flex: 1,
    backgroundColor: '#0D1C14',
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
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 28,
  },

  // TOP HEADER
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandText: {
    fontSize: 24,
    fontWeight: '900',
    color: ritmaTheme.colors.background,
    letterSpacing: -0.6,
  },

  // BOTTOM ACTIONS
  bottomActions: {
    width: '100%',
    gap: 12,
  },
  appleButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  appleButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
  },
  googleButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: 'rgba(20, 34, 26, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleButtonText: {
    fontSize: 15,
    fontWeight: '700',
    color: ritmaTheme.colors.background,
  },
  emailLimeButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: ritmaTheme.colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emailLimeButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
  },
  createAccountLink: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  createAccountText: {
    fontSize: 13,
    fontWeight: '500',
    color: 'rgba(247, 248, 245, 0.82)',
  },
  createAccountUnderline: {
    fontWeight: '700',
    color: '#FFFFFF',
    textDecorationLine: 'underline',
  },

  // MODAL SHEET
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(13, 28, 20, 0.68)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: ritmaTheme.colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 34,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: ritmaTheme.colors.borderStrong,
    alignSelf: 'center',
    marginBottom: 16,
  },
  sheetHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  sheetTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  sheetSubtitle: {
    fontSize: 13,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: ritmaTheme.colors.surface,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputBox: {
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.md,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.textSecondary,
    marginBottom: 4,
  },
  passwordRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    fontSize: 15,
    fontWeight: '600',
    color: ritmaTheme.colors.textPrimary,
    paddingVertical: 2,
  },
  eyeBtn: {
    paddingLeft: 10,
  },
  submitButton: {
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: ritmaTheme.radius.md,
    height: 54,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  disabledBtn: {
    opacity: 0.7,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
  },
});