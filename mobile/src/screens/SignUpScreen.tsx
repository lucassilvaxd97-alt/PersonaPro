import React, { useState } from 'react';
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
  ScrollView,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Circle } from 'react-native-svg';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

const { height } = Dimensions.get('window');

// Mesmo caminho utilizado na SplashScreen e LoginScreen
const HERO_IMAGE = require('../assets/ritma-hero.jpeg');

type GoalOption = 'Ganhar força' | 'Hipertrofia' | 'Emagrecimento' | 'Condicionamento';

const GOAL_OPTIONS: GoalOption[] = [
  'Ganhar força',
  'Hipertrofia',
  'Emagrecimento',
  'Condicionamento',
];

function RitmaTopBrand() {
  return (
    <View style={styles.brandRow}>
      <Svg width={32} height={32} viewBox="0 0 116 116" fill="none">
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

export default function SignUpScreen({ navigation }: any) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [selectedGoal, setSelectedGoal] = useState<GoalOption>('Hipertrofia');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const showMessage = (title: string, message: string, onOk?: () => void) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, message, [{ text: 'OK', onPress: onOk }]);
    }
  };

  const handleSignUp = async () => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password) {
      showMessage('Campos obrigatórios', 'Preencha seu nome, e-mail e senha para continuar.');
      return;
    }

    if (password.length < 6) {
      showMessage('Senha curta', 'A senha precisa ter pelo menos 6 caracteres.');
      return;
    }

    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: cleanName,
          },
        },
      });

      if (error) {
        setLoading(false);
        showMessage('Erro ao criar conta', error.message);
        return;
      }

      if (data.user) {
        // Garante que o registro inicial na tabela profiles exista com o objetivo escolhido
        await supabase.from('profiles').upsert({
          id: data.user.id,
          full_name: cleanName,
          email: cleanEmail,
          goal: selectedGoal,
          weekly_frequency: 3,
          updated_at: new Date().toISOString(),
        });
      }

      setLoading(false);

      if (data.session) {
        navigation.replace('MainTabs');
      } else {
        showMessage(
          'Conta criada!',
          'Verifique seu e-mail para confirmar o cadastro ou faça login agora.',
          () => navigation.replace('Login')
        );
      }
    } catch (e) {
      setLoading(false);
      showMessage('Erro inesperado', 'Não foi possível concluir o cadastro. Tente novamente.');
      console.error(e);
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.flex}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          {/* 1. CABEÇALHO FOTOGRÁFICO VERDE-FLORESTA */}
          <ImageBackground
            source={HERO_IMAGE}
            style={styles.heroHeader}
            resizeMode="cover"
          >
            <LinearGradient
              colors={[
                'rgba(20, 41, 29, 0.52)',
                'rgba(20, 41, 29, 0.76)',
                'rgba(13, 28, 20, 0.96)',
              ]}
              style={styles.heroGradient}
            >
              <SafeAreaView edges={['top']} style={styles.heroSafeArea}>
                <View style={styles.topNavRow}>
                  <RitmaTopBrand />

                  <TouchableOpacity
                    style={styles.backPillButton}
                    onPress={() => navigation.goBack()}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="arrow-back"
                      size={16}
                      color={ritmaTheme.colors.background}
                    />
                    <Text style={styles.backPillText}>Entrar</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.heroCopyBlock}>
                  <Text style={styles.heroKicker}>NOVO POR AQUI</Text>
                  <Text style={styles.heroHeadline}>Comece no seu ritmo.</Text>
                </View>
              </SafeAreaView>
            </LinearGradient>
          </ImageBackground>

          {/* 2. CORPO CLARO EDITORIAL COM FORMULÁRIO */}
          <View style={styles.formContainer}>
            <Text style={styles.sectionSubtitle}>
              Crie sua conta para personalizar seu treino e alimentação com IA.
            </Text>

            {/* CAMPO NOME */}
            <View style={styles.inputBox}>
              <Text style={styles.inputLabel}>Como quer ser chamado?</Text>
              <TextInput
                style={styles.input}
                placeholder="Seu nome"
                placeholderTextColor={ritmaTheme.colors.textMuted}
                autoCapitalize="words"
                value={fullName}
                onChangeText={setFullName}
              />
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
              <Text style={styles.inputLabel}>Senha (mín. 6 caracteres)</Text>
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

            {/* OBJETIVO INICIAL */}
            <View style={styles.goalSection}>
              <Text style={styles.goalSectionLabel}>Qual seu foco principal hoje?</Text>
              <View style={styles.goalChipsGrid}>
                {GOAL_OPTIONS.map(item => {
                  const active = selectedGoal === item;
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.goalChip, active && styles.goalChipActive]}
                      onPress={() => setSelectedGoal(item)}
                      activeOpacity={0.85}
                    >
                      <Text
                        style={[
                          styles.goalChipText,
                          active && styles.goalChipTextActive,
                        ]}
                      >
                        {item}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* BOTÃO CRIAR CONTA */}
            <TouchableOpacity
              style={[styles.primaryLimeButton, loading && styles.disabledBtn]}
              onPress={handleSignUp}
              disabled={loading}
              activeOpacity={0.9}
            >
              {loading ? (
                <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
              ) : (
                <>
                  <Text style={styles.primaryLimeButtonText}>Criar minha conta</Text>
                  <Ionicons
                    name="arrow-forward"
                    size={19}
                    color={ritmaTheme.colors.textOnLime}
                  />
                </>
              )}
            </TouchableOpacity>

            {/* RODAPÉ VOLTAR PARA LOGIN */}
            <TouchableOpacity
              style={styles.loginFooterLink}
              onPress={() => navigation.navigate('Login')}
              activeOpacity={0.75}
            >
              <Text style={styles.loginFooterText}>
                Já tem uma conta?{' '}
                <Text style={styles.loginFooterBold}>Entrar agora</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  root: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    backgroundColor: ritmaTheme.colors.background,
  },

  // HERO HEADER
  heroHeader: {
    width: '100%',
    height: Math.max(height * 0.28, 210),
    backgroundColor: ritmaTheme.colors.forest,
  },
  heroGradient: {
    flex: 1,
  },
  heroSafeArea: {
    flex: 1,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 22,
  },
  topNavRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandText: {
    fontSize: 23,
    fontWeight: '900',
    color: ritmaTheme.colors.background,
    letterSpacing: -0.6,
  },
  backPillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: ritmaTheme.radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
  },
  backPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: ritmaTheme.colors.background,
  },
  heroCopyBlock: {
    marginTop: 12,
  },
  heroKicker: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.lime,
    letterSpacing: 1.2,
    marginBottom: 4,
  },
  heroHeadline: {
    fontSize: 28,
    fontWeight: '900',
    color: ritmaTheme.colors.background,
    letterSpacing: -0.7,
  },

  // FORM CONTAINER
  formContainer: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.background,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 36,
  },
  sectionSubtitle: {
    fontSize: 14,
    color: ritmaTheme.colors.textSecondary,
    lineHeight: 20,
    marginBottom: 18,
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
    ...ritmaTheme.shadows.card,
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

  // GOAL CHIPS
  goalSection: {
    marginTop: 4,
    marginBottom: 20,
  },
  goalSectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 10,
  },
  goalChipsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  goalChip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: ritmaTheme.radius.pill,
    backgroundColor: ritmaTheme.colors.surface,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
  },
  goalChipActive: {
    backgroundColor: ritmaTheme.colors.forest,
    borderColor: ritmaTheme.colors.forest,
  },
  goalChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: ritmaTheme.colors.textSecondary,
  },
  goalChipTextActive: {
    color: ritmaTheme.colors.lime,
  },

  // BUTTONS
  primaryLimeButton: {
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: ritmaTheme.radius.md,
    height: 54,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  disabledBtn: {
    opacity: 0.7,
  },
  primaryLimeButtonText: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
  },
  loginFooterLink: {
    alignItems: 'center',
    paddingVertical: 18,
  },
  loginFooterText: {
    fontSize: 13,
    color: ritmaTheme.colors.textSecondary,
  },
  loginFooterBold: {
    fontWeight: '800',
    color: ritmaTheme.colors.forest,
  },
});