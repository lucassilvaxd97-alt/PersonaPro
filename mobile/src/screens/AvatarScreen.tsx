import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarChart } from 'react-native-gifted-charts';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

const SCREEN_WIDTH = Dimensions.get('window').width;
const SHORT_DAYS = ['Dom.', 'Seg.', 'Ter.', 'Qua.', 'Qui.', 'Sex.', 'Sáb.'];
const SHORT_MONTHS = [
  'jan.',
  'fev.',
  'mar.',
  'abr.',
  'mai.',
  'jun.',
  'jul.',
  'ago.',
  'set.',
  'out.',
  'nov.',
  'dez.',
];

interface WorkoutLogItem {
  id: string;
  workoutTitle: string;
  durationMinutes: number;
  completedAt: string;
  dateLabel: string;
}

export default function AvatarScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [savingWeight, setSavingWeight] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const [weeklyTarget, setWeeklyTarget] = useState(3);
  const [currentWeight, setCurrentWeight] = useState<number | null>(null);
  const [lastWeightDate, setLastWeightDate] = useState<string>('');
  const [novoPesoInput, setNovoPesoInput] = useState('');

  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLogItem[]>([]);
  const [weeklyBuckets, setWeeklyBuckets] = useState<number[]>([0, 0, 0, 0]);

  const showMessage = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  // Calcula os intervalos das últimas 4 semanas (Semana -3 até Semana Atual)
  const getWeekStart = (date: Date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day; // Segunda-feira como início da semana
    d.setDate(d.getDate() + diff);
    return d;
  };

  const fetchEvolutionData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // 1. Busca peso atual e meta semanal em profiles
      const { data: profile } = await supabase
        .from('profiles')
        .select('weight_kg, weekly_frequency, updated_at')
        .eq('id', user.id)
        .single();

      if (profile) {
        setWeeklyTarget(profile.weekly_frequency || 3);
        if (profile.weight_kg !== null && profile.weight_kg !== undefined) {
          setCurrentWeight(Number(profile.weight_kg));
          if (profile.updated_at) {
            const upd = new Date(profile.updated_at);
            setLastWeightDate(
              `registrado em ${upd.getDate()} ${SHORT_MONTHS[upd.getMonth()]}`
            );
          }
        }
      }

      // 2. Busca logs de treino das últimas 4 semanas
      const now = new Date();
      const currentWeekStart = getWeekStart(now);
      const fourWeeksAgo = new Date(currentWeekStart);
      fourWeeksAgo.setDate(currentWeekStart.getDate() - 21);

      const { data: logs, error } = await supabase
        .from('workout_logs')
        .select('id, workout_title, duration_minutes, completed_at')
        .eq('user_id', user.id)
        .gte('completed_at', fourWeeksAgo.toISOString())
        .order('completed_at', { ascending: false });

      if (error) throw error;

      const buckets = [0, 0, 0, 0]; // [3 sem atrás, 2 sem atrás, 1 sem atrás, esta semana]
      const formattedLogs: WorkoutLogItem[] = [];

      (logs || []).forEach((log: any) => {
        const completedDate = new Date(log.completed_at);
        const logWeekStart = getWeekStart(completedDate);
        const diffWeeks = Math.round(
          (currentWeekStart.getTime() - logWeekStart.getTime()) / (7 * 24 * 60 * 60 * 1000)
        );

        if (diffWeeks >= 0 && diffWeeks <= 3) {
          buckets[3 - diffWeeks] += 1;
        }

        const dayStr = SHORT_DAYS[completedDate.getDay()];
        const mins = log.duration_minutes || 45;

        formattedLogs.push({
          id: log.id,
          workoutTitle: log.workout_title || 'Treino concluído',
          durationMinutes: mins,
          completedAt: log.completed_at,
          dateLabel: `${dayStr}, ${mins} min`,
        });
      });

      setWeeklyBuckets(buckets);
      setWorkoutLogs(formattedLogs);
    } catch (error) {
      console.log('Erro ao carregar dados de evolução:', error);
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      fetchEvolutionData();
    }, [])
  );

  const handleSaveWeight = async () => {
    const parsed = parseFloat(novoPesoInput.replace(',', '.'));
    if (isNaN(parsed) || parsed < 25 || parsed > 350) {
      showMessage('Peso inválido', 'Digite um peso válido em kg (ex: 72.5).');
      return;
    }

    setSavingWeight(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const nowIso = new Date().toISOString();
      const { error } = await supabase
        .from('profiles')
        .update({
          weight_kg: parsed,
          updated_at: nowIso,
        })
        .eq('id', user.id);

      if (error) throw error;

      setCurrentWeight(parsed);
      const now = new Date();
      setLastWeightDate(`registrado em ${now.getDate()} ${SHORT_MONTHS[now.getMonth()]}`);
      setModalVisible(false);
      setNovoPesoInput('');
    } catch (error: any) {
      showMessage('Erro ao salvar', error.message || 'Não foi possível atualizar seu peso.');
    } finally {
      setSavingWeight(false);
    }
  };

  const completedThisWeek = weeklyBuckets[3] || 0;

  const barData = useMemo(() => {
    const labels = ['3 sem.', '2 sem.', '1 sem.', 'Atual'];
    return weeklyBuckets.map((count, idx) => {
      const isCurrent = idx === 3;
      return {
        value: count,
        label: labels[idx],
        frontColor: isCurrent ? ritmaTheme.colors.forest : '#B5D692',
        topLabelComponent: () => (
          <Text style={styles.barTopLabel}>{count}</Text>
        ),
      };
    });
  }, [weeklyBuckets]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={ritmaTheme.colors.forest} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor={ritmaTheme.colors.background} />

      {/* TOP BAR EDITORIAL RITMA. */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Ionicons name="flash" size={16} color={ritmaTheme.colors.lime} />
          </View>
          <Text style={styles.brandText}>ritma.</Text>
        </View>

        <TouchableOpacity
          style={styles.profileButton}
          onPress={() => navigation.navigate('Perfil')}
          activeOpacity={0.8}
        >
          <Ionicons name="person-outline" size={20} color={ritmaTheme.colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* CABEÇALHO */}
        <View style={styles.headerSection}>
          <Text style={styles.overline}>SEU PROGRESSO</Text>
          <Text style={styles.pageTitle}>Evolução</Text>
          <Text style={styles.pageSubtitle}>Acompanhe sua frequência e suas medidas.</Text>
        </View>

        {/* CARDS RESUMO: ESTA SEMANA + ÚLTIMO PESO */}
        <View style={styles.summaryRow}>
          <View style={styles.summaryCard}>
            <Text style={styles.summaryOverline}>ESTA SEMANA</Text>
            <Text style={styles.summaryMainValue}>
              {completedThisWeek} de {weeklyTarget}
            </Text>
            <Text style={styles.summarySubtext}>treinos concluídos</Text>
          </View>

          <TouchableOpacity
            style={[styles.summaryCard, styles.summaryCardTint]}
            onPress={() => {
              setNovoPesoInput(currentWeight ? String(currentWeight).replace('.', ',') : '');
              setModalVisible(true);
            }}
            activeOpacity={0.85}
          >
            <Text style={styles.summaryOverline}>ÚLTIMO PESO</Text>
            <Text style={styles.summaryMainValue}>
              {currentWeight !== null
                ? `${currentWeight.toFixed(1).replace('.', ',')} kg`
                : '-- kg'}
            </Text>
            <Text style={styles.summarySubtext}>
              {lastWeightDate || 'toque para registrar'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* GRÁFICO DE FREQUÊNCIA SEMANAL */}
        <View style={styles.chartCard}>
          <View style={styles.chartHeaderRow}>
            <View>
              <Text style={styles.chartTitle}>Frequência de treino</Text>
              <Text style={styles.chartSubtitle}>Treinos concluídos por semana</Text>
            </View>
            <View style={styles.weeksBadge}>
              <Text style={styles.weeksBadgeText}>4 semanas</Text>
            </View>
          </View>

          <View style={styles.chartWrapper}>
            <BarChart
              data={barData}
              barWidth={36}
              noOfSections={4}
              maxValue={Math.max(weeklyTarget + 1, ...weeklyBuckets, 4)}
              barBorderTopLeftRadius={8}
              barBorderTopRightRadius={8}
              yAxisThickness={0}
              xAxisThickness={1}
              xAxisColor={ritmaTheme.colors.border}
              yAxisTextStyle={{ color: ritmaTheme.colors.textMuted, fontSize: 11 }}
              xAxisLabelTextStyle={{
                color: ritmaTheme.colors.textSecondary,
                fontWeight: '700',
                fontSize: 11,
                marginTop: 6,
              }}
              height={150}
              width={SCREEN_WIDTH - 104}
              spacing={32}
              hideRules
              isAnimated
            />
          </View>
        </View>

        {/* ATIVIDADE RECENTE */}
        <View style={styles.recentHeaderRow}>
          <Text style={styles.sectionTitle}>Atividade recente</Text>
          <Text style={styles.sectionCount}>
            {workoutLogs.length === 1
              ? '1 concluído'
              : `${workoutLogs.length} concluídos`}
          </Text>
        </View>

        {workoutLogs.length === 0 ? (
          <View style={styles.emptyActivityCard}>
            <Text style={styles.emptyActivityTitle}>Nenhum treino registrado ainda</Text>
            <Text style={styles.emptyActivitySub}>
              Conclua um treino na aba Treino para acompanhar sua consistência aqui.
            </Text>
          </View>
        ) : (
          workoutLogs.slice(0, 5).map((item, idx) => (
            <View key={item.id} style={styles.activityCard}>
              <View style={styles.activityIndexBox}>
                <Text style={styles.activityIndexText}>
                  {String(idx + 1).padStart(2, '0')}
                </Text>
              </View>
              <View style={styles.activityInfo}>
                <Text style={styles.activityTitle} numberOfLines={1}>
                  {item.workoutTitle}
                </Text>
                <Text style={styles.activitySub}>{item.dateLabel}</Text>
              </View>
              <Ionicons
                name="checkmark-circle"
                size={20}
                color={ritmaTheme.colors.forest}
              />
            </View>
          ))
        )}

        {/* BOTÃO REGISTRAR MEDIDAS */}
        <TouchableOpacity
          style={styles.registerMeasureCard}
          onPress={() => {
            setNovoPesoInput(currentWeight ? String(currentWeight).replace('.', ',') : '');
            setModalVisible(true);
          }}
          activeOpacity={0.85}
        >
          <View style={styles.measureIconBox}>
            <Ionicons
              name="scale-outline"
              size={18}
              color={ritmaTheme.colors.textPrimary}
            />
          </View>
          <Text style={styles.registerMeasureText}>Registrar medidas</Text>
          <Ionicons
            name="arrow-forward"
            size={18}
            color={ritmaTheme.colors.textPrimary}
          />
        </TouchableOpacity>
      </ScrollView>

      {/* MODAL DE REGISTRO DE PESO */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalOverline}>ATUALIZAÇÃO CORPORAL</Text>
            <Text style={styles.modalTitle}>Registrar peso atual</Text>

            <Text style={styles.inputLabel}>Peso (kg)</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              placeholder="Ex: 70,5"
              placeholderTextColor={ritmaTheme.colors.textMuted}
              value={novoPesoInput}
              onChangeText={setNovoPesoInput}
              autoFocus
            />

            <View style={styles.modalButtons}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => setModalVisible(false)}
                disabled={savingWeight}
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.saveBtn}
                onPress={handleSaveWeight}
                disabled={savingWeight}
              >
                {savingWeight ? (
                  <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
                ) : (
                  <Text style={styles.saveText}>Salvar peso</Text>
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
  loadingContainer: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
  },

  // TOP BAR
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
  profileButton: {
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
    paddingBottom: 36,
  },

  // HEADER
  headerSection: {
    marginTop: 8,
    marginBottom: 18,
  },
  overline: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  pageTitle: {
    fontSize: 30,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.6,
  },
  pageSubtitle: {
    fontSize: 14,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },

  // SUMMARY CARDS
  summaryRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 18,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    ...ritmaTheme.shadows.card,
  },
  summaryCardTint: {
    backgroundColor: ritmaTheme.colors.surfaceTint,
    borderColor: ritmaTheme.colors.borderStrong,
  },
  summaryOverline: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  summaryMainValue: {
    fontSize: 24,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  summarySubtext: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 3,
  },

  // CHART CARD
  chartCard: {
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginBottom: 22,
    ...ritmaTheme.shadows.card,
  },
  chartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },
  chartSubtitle: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },
  weeksBadge: {
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: ritmaTheme.radius.pill,
  },
  weeksBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.textSecondary,
  },
  chartWrapper: {
    alignItems: 'center',
  },
  barTopLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 4,
  },

  // RECENT ACTIVITY
  recentHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },
  sectionCount: {
    fontSize: 12,
    fontWeight: '600',
    color: ritmaTheme.colors.textMuted,
  },
  emptyActivityCard: {
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.md,
    padding: 18,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginBottom: 14,
  },
  emptyActivityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 4,
  },
  emptyActivitySub: {
    fontSize: 13,
    color: ritmaTheme.colors.textSecondary,
    lineHeight: 18,
  },
  activityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginBottom: 10,
    gap: 12,
    ...ritmaTheme.shadows.card,
  },
  activityIndexBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activityIndexText: {
    fontSize: 12,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },
  activityInfo: {
    flex: 1,
  },
  activityTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: ritmaTheme.colors.textPrimary,
  },
  activitySub: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },

  // REGISTER MEASURE BUTTON
  registerMeasureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginTop: 4,
    gap: 12,
    ...ritmaTheme.shadows.card,
  },
  measureIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  registerMeasureText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: ritmaTheme.colors.textPrimary,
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
    marginBottom: 8,
  },
  input: {
    backgroundColor: ritmaTheme.colors.background,
    color: ritmaTheme.colors.textPrimary,
    padding: 15,
    borderRadius: ritmaTheme.radius.md,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.borderStrong,
    fontSize: 16,
    fontWeight: '700',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10,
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