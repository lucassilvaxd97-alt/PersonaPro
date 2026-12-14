import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  StatusBar,
  Platform,
  Modal,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, LocaleConfig } from 'react-native-calendars';
import { useFocusEffect, CommonActions } from '@react-navigation/native';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

LocaleConfig.locales['pt-br'] = {
  monthNames: [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ],
  dayNames: ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'],
  dayNamesShort: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'],
  today: 'Hoje',
};
LocaleConfig.defaultLocale = 'pt-br';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export default function PerfilScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editModalVisible, setEditModalVisible] = useState(false);

  const [markedDates, setMarkedDates] = useState<Record<string, any>>({});
  const [userName, setUserName] = useState('Atleta');
  const [userEmail, setUserEmail] = useState('');
  const [goalLabel, setGoalLabel] = useState<string>('');
  const [weightKg, setWeightKg] = useState<number | null>(null);
  const [heightCm, setHeightCm] = useState<number | null>(null);
  const [ageYears, setAgeYears] = useState<number | null>(null);
  const [weeklyFreq, setWeeklyFreq] = useState<number | null>(null);
  const [aiStatusSubtitle, setAiStatusSubtitle] = useState('Treino e alimentação com IA');

  // Campos do modal de edição rápida
  const [editName, setEditName] = useState('');
  const [editWeight, setEditWeight] = useState('');
  const [editHeight, setEditHeight] = useState('');
  const [editAge, setEditAge] = useState('');

  const showMessage = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const fetchProfileData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      setUserEmail(user.email || '');

      const [{ data: profile }, { data: logs }] = await Promise.all([
        supabase
          .from('profiles')
          .select(
            'full_name, goal, weight_kg, height_cm, age, weekly_frequency, last_plan_generated_at'
          )
          .eq('id', user.id)
          .maybeSingle(),
        supabase
          .from('workout_logs')
          .select('completed_at')
          .eq('user_id', user.id),
      ]);

      const fallbackName =
        user.user_metadata?.full_name || user.email?.split('@')[0] || 'Atleta';

      if (profile) {
        setUserName(profile.full_name || fallbackName);
        setGoalLabel(profile.goal || '');
        setWeightKg(
          profile.weight_kg !== null && profile.weight_kg !== undefined
            ? Number(profile.weight_kg)
            : null
        );
        setHeightCm(
          profile.height_cm !== null && profile.height_cm !== undefined
            ? Number(profile.height_cm)
            : null
        );
        setAgeYears(
          profile.age !== null && profile.age !== undefined ? Number(profile.age) : null
        );
        setWeeklyFreq(
          profile.weekly_frequency !== null && profile.weekly_frequency !== undefined
            ? Number(profile.weekly_frequency)
            : null
        );

        if (profile.last_plan_generated_at) {
          const unlockMs = new Date(profile.last_plan_generated_at).getTime() + SEVEN_DAYS_MS;
          if (Date.now() < unlockMs) {
            const unlockStr = new Date(unlockMs).toLocaleDateString('pt-BR', {
              day: '2-digit',
              month: '2-digit',
            });
            setAiStatusSubtitle(`Plano ativo • Próximo ajuste em ${unlockStr}`);
          } else {
            setAiStatusSubtitle('Disponível para gerar ou atualizar plano');
          }
        }
      } else {
        setUserName(fallbackName);
      }

      if (logs) {
        const marked: Record<string, any> = {};
        logs.forEach(log => {
          if (log.completed_at) {
            const date = log.completed_at.split('T')[0];
            marked[date] = {
              selected: true,
              selectedColor: ritmaTheme.colors.forest,
              selectedTextColor: ritmaTheme.colors.lime,
            };
          }
        });
        setMarkedDates(marked);
      }
    } catch (error) {
      console.log('Erro ao buscar dados do perfil:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchProfileData();
    }, [])
  );

  const openEditModal = () => {
    setEditName(userName);
    setEditWeight(weightKg !== null ? String(weightKg).replace('.', ',') : '');
    setEditHeight(heightCm !== null ? String(heightCm) : '');
    setEditAge(ageYears !== null ? String(ageYears) : '');
    setEditModalVisible(true);
  };

  const handleSaveProfile = async () => {
    const cleanName = editName.trim();
    if (!cleanName) {
      showMessage('Nome obrigatório', 'Informe seu nome para salvar o perfil.');
      return;
    }

    const parsedWeight = editWeight.trim()
      ? parseFloat(editWeight.replace(',', '.'))
      : null;
    if (parsedWeight !== null && (isNaN(parsedWeight) || parsedWeight < 25 || parsedWeight > 350)) {
      showMessage('Peso inválido', 'Digite um peso válido em kg (ex: 78,5).');
      return;
    }

    const parsedHeight = editHeight.trim() ? parseInt(editHeight.replace(/\D/g, ''), 10) : null;
    if (parsedHeight !== null && (isNaN(parsedHeight) || parsedHeight < 100 || parsedHeight > 250)) {
      showMessage('Altura inválida', 'Digite sua altura em centímetros (ex: 175).');
      return;
    }

    const parsedAge = editAge.trim() ? parseInt(editAge.replace(/\D/g, ''), 10) : null;
    if (parsedAge !== null && (isNaN(parsedAge) || parsedAge < 12 || parsedAge > 110)) {
      showMessage('Idade inválida', 'Digite uma idade válida em anos.');
      return;
    }

    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const nowIso = new Date().toISOString();

      const { error } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          full_name: cleanName,
          weight_kg: parsedWeight,
          height_cm: parsedHeight,
          age: parsedAge,
          updated_at: nowIso,
        },
        { onConflict: 'id' }
      );

      if (error) throw error;

      setUserName(cleanName);
      setWeightKg(parsedWeight);
      setHeightCm(parsedHeight);
      setAgeYears(parsedAge);
      setEditModalVisible(false);
    } catch (error: any) {
      showMessage('Erro ao salvar', error.message || 'Não foi possível atualizar seu perfil.');
    } finally {
      setSaving(false);
    }
  };

  const executeLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (error) {
      console.log('Erro ao encerrar sessão no Supabase:', error);
    } finally {
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'Login' }],
        })
      );
    }
  };

  const handleLogout = () => {
    if (Platform.OS === 'web') {
      const confirmed = window.confirm('Deseja realmente sair da sua conta?');
      if (confirmed) {
        executeLogout();
      }
      return;
    }

    Alert.alert('Sair da conta', 'Deseja realmente sair do aplicativo?', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Sair', style: 'destructive', onPress: executeLogout },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={ritmaTheme.colors.forest} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={ritmaTheme.colors.background} />

      {/* TOP BAR COM BOTÃO VOLTAR */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Ionicons name="flash" size={16} color={ritmaTheme.colors.lime} />
          </View>
          <Text style={styles.brandText}>ritma.</Text>
        </View>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.8}
        >
          <Ionicons name="arrow-back" size={20} color={ritmaTheme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.overline}>SUA CONTA</Text>
          <Text style={styles.title}>Meu perfil</Text>
          <Text style={styles.subtitle}>Edite seus dados e preferências.</Text>
        </View>

        {/* CARD DE IDENTIFICAÇÃO + RESUMO BIOMÉTRICO */}
        <TouchableOpacity
          style={styles.profileCard}
          onPress={openEditModal}
          activeOpacity={0.85}
        >
          <View style={styles.profileTopRow}>
            <View style={styles.avatarBox}>
              <Ionicons name="person-outline" size={24} color={ritmaTheme.colors.forest} />
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.userName}>{userName}</Text>
              <Text style={styles.userEmail}>{userEmail}</Text>
            </View>
            <View style={styles.editPill}>
              <Text style={styles.editPillText}>Editar</Text>
            </View>
          </View>

          <View style={styles.metricsStrip}>
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>PESO</Text>
              <Text style={styles.metricValue}>
                {weightKg !== null ? `${String(weightKg).replace('.', ',')} kg` : '--'}
              </Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>ALTURA</Text>
              <Text style={styles.metricValue}>
                {heightCm !== null ? `${heightCm} cm` : '--'}
              </Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricCell}>
              <Text style={styles.metricLabel}>TREINOS</Text>
              <Text style={styles.metricValue}>
                {weeklyFreq !== null ? `${weeklyFreq}x/sem` : '--'}
              </Text>
            </View>
          </View>
        </TouchableOpacity>

        {/* PREFERÊNCIAS */}
        <Text style={styles.sectionTitle}>Preferências</Text>
        <View style={styles.menuGroup}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={openEditModal}
            activeOpacity={0.8}
          >
            <View style={styles.menuIconBox}>
              <Ionicons name="person-outline" size={18} color={ritmaTheme.colors.textPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Dados pessoais e medidas</Text>
              <Text style={styles.menuSub}>Nome, peso, altura e idade</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ritmaTheme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuItem, styles.menuItemLast]}
            onPress={() => navigation.navigate('Notifications')}
            activeOpacity={0.8}
          >
            <View style={styles.menuIconBox}>
              <Ionicons
                name="notifications-outline"
                size={18}
                color={ritmaTheme.colors.textPrimary}
              />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Lembretes</Text>
              <Text style={styles.menuSub}>Treinos, refeições e água</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ritmaTheme.colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* SEU PLANO */}
        <Text style={styles.sectionTitle}>Seu plano</Text>
        <View style={styles.menuGroup}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('MainTabs', { screen: 'IA' })}
            activeOpacity={0.8}
          >
            <View style={[styles.menuIconBox, styles.menuIconBoxTint]}>
              <Ionicons name="sparkles-outline" size={18} color={ritmaTheme.colors.forest} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>
                {goalLabel ? `Objetivo: ${goalLabel}` : 'Objetivos e rotina'}
              </Text>
              <Text style={styles.menuSub}>{aiStatusSubtitle}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ritmaTheme.colors.textMuted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.menuItem, styles.menuItemLast]}
            onPress={() => navigation.navigate('MainTabs', { screen: 'Evolução' })}
            activeOpacity={0.8}
          >
            <View style={styles.menuIconBox}>
              <Ionicons name="calendar-outline" size={18} color={ritmaTheme.colors.textPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Histórico de treinos</Text>
              <Text style={styles.menuSub}>Veja sua frequência em Evolução</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={ritmaTheme.colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* CALENDÁRIO DE FREQUÊNCIA */}
        <Text style={styles.sectionTitle}>Frequência no mês</Text>
        <View style={styles.calendarWrapper}>
          <Calendar
            theme={{
              backgroundColor: ritmaTheme.colors.surface,
              calendarBackground: ritmaTheme.colors.surface,
              textSectionTitleColor: ritmaTheme.colors.textMuted,
              dayTextColor: ritmaTheme.colors.textPrimary,
              todayTextColor: ritmaTheme.colors.forest,
              todayBackgroundColor: ritmaTheme.colors.lime,
              monthTextColor: ritmaTheme.colors.textPrimary,
              arrowColor: ritmaTheme.colors.forest,
              textMonthFontWeight: '800',
              textDayFontWeight: '600',
            }}
            markedDates={markedDates}
          />
        </View>

        {/* BOTÃO DE SAIR (WEB + MOBILE) */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={20} color={ritmaTheme.colors.danger} />
          <Text style={styles.logoutText}>Sair da conta</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* MODAL DE EDIÇÃO DE DADOS PESSOAIS */}
      <Modal visible={editModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalOverline}>SEUS DADOS</Text>
            <Text style={styles.modalTitle}>Editar perfil</Text>

            <Text style={styles.inputLabel}>Nome</Text>
            <TextInput
              style={styles.input}
              placeholder="Seu nome"
              placeholderTextColor={ritmaTheme.colors.textMuted}
              value={editName}
              onChangeText={setEditName}
            />

            <View style={styles.modalRowInputs}>
              <View style={styles.modalColInput}>
                <Text style={styles.inputLabel}>Peso (kg)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="decimal-pad"
                  placeholder="Ex: 78,5"
                  placeholderTextColor={ritmaTheme.colors.textMuted}
                  value={editWeight}
                  onChangeText={setEditWeight}
                />
              </View>

              <View style={styles.modalColInput}>
                <Text style={styles.inputLabel}>Altura (cm)</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  placeholder="Ex: 175"
                  placeholderTextColor={ritmaTheme.colors.textMuted}
                  value={editHeight}
                  onChangeText={setEditHeight}
                />
              </View>

              <View style={styles.modalColInput}>
                <Text style={styles.inputLabel}>Idade</Text>
                <TextInput
                  style={styles.input}
                  keyboardType="number-pad"
                  placeholder="Ex: 28"
                  placeholderTextColor={ritmaTheme.colors.textMuted}
                  value={editAge}
                  onChangeText={setEditAge}
                />
              </View>
            </View>

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setEditModalVisible(false)}
                disabled={saving}
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveProfile}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
                ) : (
                  <Text style={styles.saveText}>Salvar alterações</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.background,
  },
  loading: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: ritmaTheme.spacing.lg,
    paddingVertical: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandMark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: ritmaTheme.colors.forest,
    justifyContent: 'center',
    alignItems: 'center',
  },
  brandText: {
    fontSize: 22,
    fontWeight: '900',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.5,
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
  scrollContent: {
    paddingHorizontal: ritmaTheme.spacing.lg,
    paddingBottom: 112,
  },
  header: {
    marginTop: 8,
    marginBottom: 20,
  },
  overline: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.6,
  },
  subtitle: {
    fontSize: 14,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },
  profileCard: {
    backgroundColor: ritmaTheme.colors.surfaceTint,
    padding: 16,
    borderRadius: ritmaTheme.radius.lg,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.borderStrong,
    marginBottom: 24,
  },
  profileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  avatarBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileInfo: {
    flex: 1,
  },
  userName: {
    fontSize: 17,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    textTransform: 'capitalize',
  },
  userEmail: {
    fontSize: 13,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },
  editPill: {
    backgroundColor: ritmaTheme.colors.surface,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.borderStrong,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: ritmaTheme.radius.pill,
  },
  editPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: ritmaTheme.colors.forest,
  },
  metricsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.md,
    paddingVertical: 10,
    paddingHorizontal: 12,
    marginTop: 14,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: ritmaTheme.colors.border,
  },
  metricLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.textMuted,
    letterSpacing: 0.6,
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 10,
  },
  menuGroup: {
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.lg,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginBottom: 22,
    overflow: 'hidden',
    ...ritmaTheme.shadows.card,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    borderBottomWidth: 1,
    borderBottomColor: ritmaTheme.colors.border,
    gap: 12,
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  menuIconBoxTint: {
    backgroundColor: ritmaTheme.colors.lime,
  },
  menuTextCol: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ritmaTheme.colors.textPrimary,
  },
  menuSub: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 1,
  },
  calendarWrapper: {
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.lg,
    padding: 10,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginBottom: 24,
    ...ritmaTheme.shadows.card,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: ritmaTheme.colors.surface,
    borderWidth: 1,
    borderColor: '#FECACA',
    paddingVertical: 15,
    borderRadius: ritmaTheme.radius.md,
    gap: 8,
  },
  logoutText: {
    color: ritmaTheme.colors.danger,
    fontSize: 15,
    fontWeight: '700',
  },

  // MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(20, 41, 29, 0.65)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: ritmaTheme.colors.surface,
    padding: 24,
    borderRadius: ritmaTheme.radius.xl,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
  },
  modalOverline: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  modalTitle: {
    color: ritmaTheme.colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 18,
  },
  inputLabel: {
    color: ritmaTheme.colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 6,
  },
  input: {
    backgroundColor: ritmaTheme.colors.background,
    color: ritmaTheme.colors.textPrimary,
    padding: 13,
    borderRadius: ritmaTheme.radius.md,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.borderStrong,
    fontSize: 15,
    fontWeight: '700',
  },
  modalRowInputs: {
    flexDirection: 'row',
    gap: 8,
  },
  modalColInput: {
    flex: 1,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    flex: 1,
    padding: 15,
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    borderRadius: ritmaTheme.radius.md,
    alignItems: 'center',
  },
  saveBtn: {
    flex: 1,
    padding: 15,
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: ritmaTheme.radius.md,
    alignItems: 'center',
  },
  cancelText: {
    color: ritmaTheme.colors.textPrimary,
    fontWeight: '700',
  },
  saveText: {
    color: ritmaTheme.colors.textOnLime,
    fontWeight: '800',
  },
});