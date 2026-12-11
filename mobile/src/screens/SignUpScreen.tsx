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
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

export default function SignUpScreen({ navigation }: any) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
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
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanName || !cleanEmail || !password || !confirmPassword) {
      showMessage('Campos Vazios', 'Preencha todos os campos para continuar.');
      return;
    }
    if (password !== confirmPassword) {
      showMessage('Senhas Diferentes', 'As senhas digitadas não coincidem.');
      return;
    }
    if (password.length < 6) {
      showMessage('Senha Curta', 'A senha deve ter pelo menos 6 caracteres.');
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

      if (error) throw error;

      if (data.session) {
        navigation.replace('MainTabs');
      } else {
        showMessage(
          'Conta Criada!',
          'Seu cadastro foi realizado com sucesso. Faça login para entrar.',
          () => navigation.navigate('Login')
        );
      }
    } catch (error: any) {
      showMessage('Erro no Cadastro', error.message || 'Não foi possível criar sua conta.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={ritmaTheme.colors.background} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.content}>
            {/* TOP BAR COM VOLTAR E MARCA */}
            <View style={styles.topRow}>
              <TouchableOpacity
                style={styles.backButton}
                onPress={() => navigation.goBack()}
                activeOpacity={0.8}
              >
                <Ionicons name="arrow-back" size={20} color={ritmaTheme.colors.textPrimary} />
              </TouchableOpacity>

              <View style={styles.brandRow}>
                <View style={styles.brandMark}>
                  <Ionicons name="flash" size={14} color={ritmaTheme.colors.lime} />
                </View>
                <Text style={styles.brandText}>ritma.</Text>
              </View>
            </View>

            <View style={styles.headerArea}>
              <Text style={styles.overline}>COMECE AGORA</Text>
              <Text style={styles.title}>Crie sua conta</Text>
              <Text style={styles.subtitle}>Treino e alimentação no seu ritmo.</Text>
            </View>

            {/* FORMULÁRIO */}
            <View style={styles.form}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nome completo</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons
                    name="person-outline"
                    size={20}
                    color={ritmaTheme.colors.textMuted}
                    style={styles.inputIcon}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Ex: Lucas Nunes"
                    placeholderTextColor={ritmaTheme.colors.textMuted}
                    value={name}
                    onChangeText={setName}
                  />
                </View>
              </View>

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
                    placeholder="seu@email.com"
                    placeholderTextColor={ritmaTheme.colors.textMuted}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={email}
                    onChangeText={setEmail}
                  />
                </View>
              </View>

              <View style={styles.row}>
                <View style={[styles.inputGroup, styles.halfLeft]}>
                  <Text style={styles.label}>Senha</Text>
                  <View style={styles.inputWrapper}>
                    <TextInput
                      style={[styles.input, styles.inputNoLeftIcon]}
                      placeholder="••••••"
                      placeholderTextColor={ritmaTheme.colors.textMuted}
                      secureTextEntry={!showPassword}
                      value={password}
                      onChangeText={setPassword}
                    />
                  </View>
                </View>

                <View style={[styles.inputGroup, styles.halfRight]}>
                  <Text style={styles.label}>Confirmar</Text>
                  <View style={styles.inputWrapper}>
                    <TextInput
                      style={[styles.input, styles.inputNoLeftIcon]}
                      placeholder="••••••"
                      placeholderTextColor={ritmaTheme.colors.textMuted}
                      secureTextEntry={!showPassword}
                      value={confirmPassword}
                      onChangeText={setConfirmPassword}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword(prev => !prev)}
                      style={styles.eyeButton}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color={ritmaTheme.colors.textSecondary}
                      />
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.signupButton, loading && styles.signupButtonDisabled]}
                onPress={handleSignUp}
                activeOpacity={0.85}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
                ) : (
                  <>
                    <Text style={styles.signupButtonText}>Criar conta</Text>
                    <Ionicons
                      name="arrow-forward"
                      size={20}
                      color={ritmaTheme.colors.textOnLime}
                    />
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.divider}>
                <TouchableOpacity
                  onPress={() => navigation.navigate('Login')}
                  style={styles.loginTouchable}
                >
                  <Text style={styles.helperText}>
                    Já tem uma conta? <Text style={styles.helperTextBold}>Entrar</Text>
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </ScrollView>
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
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  content: {
    padding: ritmaTheme.spacing.xl,
    paddingBottom: 40,
  },

  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 28,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: ritmaTheme.radius.pill,
    backgroundColor: ritmaTheme.colors.surface,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandMark: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: ritmaTheme.colors.forest,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandText: {
    fontSize: 20,
    fontWeight: '900',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.5,
  },

  headerArea: {
    marginBottom: 28,
  },
  overline: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  title: {
    fontSize: 32,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.6,
    marginBottom: 4,
  },
  subtitle: {
    color: ritmaTheme.colors.textSecondary,
    fontSize: 15,
  },

  form: {
    width: '100%',
  },
  inputGroup: {
    marginBottom: 18,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  halfLeft: {
    flex: 1,
    marginRight: 10,
  },
  halfRight: {
    flex: 1,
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
  inputNoLeftIcon: {
    paddingLeft: 14,
  },
  eyeButton: {
    paddingHorizontal: 10,
    paddingVertical: 14,
  },

  signupButton: {
    backgroundColor: ritmaTheme.colors.lime,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: ritmaTheme.radius.md,
    marginTop: 8,
    gap: 8,
  },
  signupButtonDisabled: {
    opacity: 0.7,
  },
  signupButtonText: {
    color: ritmaTheme.colors.textOnLime,
    fontSize: 16,
    fontWeight: '800',
  },

  divider: {
    marginTop: 26,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: ritmaTheme.colors.border,
    paddingTop: 18,
  },
  loginTouchable: {
    padding: 8,
  },
  helperText: {
    color: ritmaTheme.colors.textSecondary,
    fontSize: 14,
  },
  helperTextBold: {
    color: ritmaTheme.colors.forest,
    fontWeight: '800',
  },
});