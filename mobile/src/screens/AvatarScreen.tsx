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
import Svg, { Path, Circle } from 'react-native-svg';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';
import { RitmaAmbientBackground } from '../components/RitmaAmbientBackground';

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

interface BodyMetricItem {
  id: string;
  weight_kg: number;
  body_fat_pct?: number | null;
  recorded_at: string;
}

function RitmaHeaderLogo() {
  return (
    <Svg width={34} height={34} viewBox="0 0 116 116" fill="none">
      <Circle cx={58} cy={58} r={52} fill={ritmaTheme.colors.forest} />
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
      <Circle cx={75} cy={68} r={5.5} fill="#F3F6F1" />
    </Svg>
  );
}

export default function AvatarScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [savingWeight, setSavingWeight] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);

  const [weeklyTarget, setWeeklyTarget] = useState(3);
  const [currentWeight, setCurrentWeight] = useState<number | null>(null);
  const [weightDelta, setWeightDelta] = useState<number | null>(null);
  const [lastWeightDate, setLastWeightDate] = useState<string>('');
  const [novoPesoInput, setNovoPesoInput] = useState('');
  const [novoBfInput, setNovoBfInput] = useState('');

  const [metricHistory, setMetricHistory] = useState<BodyMetricItem[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLogItem[]>([]);
  const [weeklyBuckets, setWeeklyBuckets] = useState<number[]>([0, 0, 0, 0]);

  const showMessage = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const getWeekStart = (date: Date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
  };

  const fetchEvolutionData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const now = new Date();
      const currentWeekStart = getWeekStart(now);
      const fourWeeksAgo = new Date(currentWeekStart);
      fourWeeksAgo.setDate(currentWeekStart.getDate() - 21);

      const [{ data: profile }, { data: metrics }, { data: logs, error }] = await Promise.all([
        supabase
          .from('profiles')
          .select('weight_kg, weekly_frequency, updated_at')
          .eq('id', user.id)
          .maybeSingle(),
        supabase
          .from('body_metrics')
          .select('id, weight_kg, body_fat_pct, recorded_at')
          .eq('user_id', user.id)
          .order('recorded_at', { ascending: false })
          .limit(6),
        supabase
          .from('workout_logs')
          .select('id, workout_title, duration_minutes, completed_at')
          .eq('user_id', user.id)
          .gte('completed_at', fourWeeksAgo.toISOString())
          .order('completed_at', { ascending: false }),
      ]);

      if (error) throw error;

      if (profile) {
        setWeeklyTarget(profile.weekly_frequency || 3);
      }

      const typedMetrics = (metrics || []) as BodyMetricItem[];
      setMetricHistory(typedMetrics);

      if (typedMetrics.length > 0) {
        const latest = Number(typedMetrics[0].weight_kg);
        setCurrentWeight(latest);
        const recDate = new Date(typedMetrics[0].recorded_at);
        setLastWeightDate(
          `registrado em ${recDate.getDate()} ${SHORT_MONTHS[recDate.getMonth()]}`
        );

        if (typedMetrics.length > 1) {
          const previous = Number(typedMetrics[1].weight_kg);
          setWeightDelta(Number((latest - previous).toFixed(1)));
        } else {
          setWeightDelta(null);
        }
      } else if (profile?.weight_kg !== null && profile?.weight_kg !== undefined) {
        setCurrentWeight(Number(profile.weight_kg));
        setWeightDelta(null);
        if (profile.updated_at) {
          const upd = new Date(profile.updated_at);
          setLastWeightDate(
            `registrado em ${upd.getDate()} ${SHORT_MONTHS[upd.getMonth()]}`
          );
        }
      }

      const buckets = [0, 0, 0, 0];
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

  const openMeasureModal = () => {
    setNovoPesoInput(currentWeight ? String(currentWeight).replace('.', ',') : '');
    setNovoBfInput(
      metricHistory[0]?.body_fat_pct !== null && metricHistory[0]?.body_fat_pct !== undefined
        ? String(metricHistory[0].body_fat_pct).replace('.', ',')
        : ''
    );
    setModalVisible(true);
  };

  const handleSaveWeight = async () => {
    const parsedWeight = parseFloat(novoPesoInput.replace(',', '.'));
    if (isNaN(parsedWeight) || parsedWeight < 25 || parsedWeight > 350) {
      showMessage('Peso inválido', 'Digite um peso válido em kg (ex: 72,5).');
      return;
    }

    const parsedBf = novoBfInput.trim()
      ? parseFloat(novoBfInput.replace(',', '.'))
      : null;

    if (parsedBf !== null && (isNaN(parsedBf) || parsedBf < 3 || parsedBf > 65)) {
      showMessage('Percentual inválido', 'Digite um % de gordura válido (ex: 16,5) ou deixe em branco.');
      return;
    }

    setSavingWeight(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const nowIso = new Date().toISOString();

      // 1. Insere no histórico body_metrics
      const { error: metricErr } = await supabase.from('body_metrics').insert({
        user_id: user.id,
        weight_kg: parsedWeight,
        body_fat_pct: parsedBf,
        recorded_at: nowIso,
      });

      if (metricErr) throw metricErr;

      // 2. Mantém profiles.weight_kg sincronizado
      const resolvedFullName =
        user.user_metadata?.full_name ||
        (user.email ? user.email.split('@')[0] : 'Atleta');

      const { error: profileErr } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          full_name: resolvedFullName,
          weight_kg: parsedWeight,
          updated_at: nowIso,
        },
        { onConflict: 'id' }
      );

      if (profileErr) throw profileErr;

      setModalVisible(false);
      setNovoPesoInput('');
      setNovoBfInput('');
      await fetchEvolutionData();
    } catch (error: any) {
      showMessage('Erro ao salvar', error.message || 'Não foi possível registrar sua medida.');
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
        topLabelComponent: () => <Text style={styles.barTopLabel}>{count}</Text>,
      };
    });
  }, [weeklyBuckets]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <RitmaAmbientBackground />
        <ActivityIndicator size="large" color={ritmaTheme.colors.forest} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F3F6F1" />
      <RitmaAmbientBackground />

      {/* TOP BAR EDITORIAL RITMA. */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <RitmaHeaderLogo />
          <Text style={styles.brandText}>ritma.</Text>
        </View>

        <TouchableOpacity
          style={styles.profileButton}
          onPress={() => navigation.navigate('Perfil')}
          activeOpacity={0.85}
        >
          <Ionicons name="person-outline" size={20} color={ritmaTheme.colors.forest} />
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
            onPress={openMeasureModal}
            activeOpacity={0.85}
          >
            <Text style={styles.summaryOverline}>ÚLTIMO PESO</Text>
            <Text style={styles.summaryMainValue}>
              {currentWeight !== null
                ? `${currentWeight.toFixed(1).replace('.', ',')} kg`
                : '-- kg'}
            </Text>
            <Text style={styles.summarySubtext}>
              {weightDelta !== null
                ? `${weightDelta > 0 ? '+' : ''}${String(weightDelta).replace('.', ',')} kg vs anterior`
                : lastWeightDate || 'toque para registrar'}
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
              xAxisColor="rgba(20, 41, 29, 0.1)"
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

        {/* HISTÓRICO DE PESAGENS (BODY_METRICS) */}
        {metricHistory.length > 0 && (
          <View style={styles.metricsHistorySection}>
            <View style={styles.recentHeaderRow}>
              <Text style={styles.sectionTitle}>Histórico corporal</Text>
              <Text style={styles.sectionCount}>
                {metricHistory.length === 1
                  ? '1 registro'
                  : `${metricHistory.length} registros`}
              </Text>
            </View>

            {metricHistory.slice(0, 3).map(m => {
              const d = new Date(m.recorded_at);
              const dateStr = `${d.getDate()} de ${SHORT_MONTHS[d.getMonth()]}`;
              return (
                <View key={m.id} style={styles.metricRowCard}>
                  <View style={styles.metricBadge}>
                    <Ionicons
                      name="body-outline"
                      size={16}
                      color={ritmaTheme.colors.forest}
                    />
                  </View>
                  <View style={styles.activityInfo}>
                    <Text style={styles.activityTitle}>
                      {Number(m.weight_kg).toFixed(1).replace('.', ',')} kg
                      {m.body_fat_pct !== null && m.body_fat_pct !== undefined
                        ? ` • ${String(m.body_fat_pct).replace('.', ',')}% GC`
                        : ''}
                    </Text>
                    <Text style={styles.activitySub}>Registrado em {dateStr}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        )}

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
          onPress={openMeasureModal}
          activeOpacity={0.85}
        >
          <View style={styles.measureIconBox}>
            <Ionicons
              name="scale-outline"
              size={18}
              color={ritmaTheme.colors.forest}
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

      {/* MODAL DE REGISTRO DE PESO E GORDURA CORPORAL */}
      <Modal visible={modalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalOverline}>ATUALIZAÇÃO CORPORAL</Text>
            <Text style={styles.modalTitle}>Registrar medidas</Text>

            <Text style={styles.inputLabel}>Peso atual (kg)</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              placeholder="Ex: 78,5"
              placeholderTextColor={ritmaTheme.colors.textMuted}
              value={novoPesoInput}
              onChangeText={setNovoPesoInput}
              autoFocus
            />

            <Text style={styles.inputLabel}>Percentual de gordura % (opcional)</Text>
            <TextInput
              style={styles.input}
              keyboardType="decimal-pad"
              placeholder="Ex: 16,5"
              placeholderTextColor={ritmaTheme.colors.textMuted}
              value={novoBfInput}
              onChangeText={setNovoBfInput}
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
                  <Text style={styles.saveText}>Salvar registro</Text>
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
    backgroundColor: '#F3F6F1',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#F3F6F1',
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
    gap: 10,
  },
  brandText: {
    fontSize: 23,
    fontWeight: '900',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  profileButton: {
    width: 42,
    height: 42,
    borderRadius: ritmaTheme.radius.pill,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#14291D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },

  scrollContent: {
    paddingHorizontal: ritmaTheme.spacing.lg,
    paddingBottom: 112,
  },

  // HEADER
  headerSection: {
    marginTop: 6,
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
    fontSize: 32,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.7,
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
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
  },
  summaryCardTint: {
    backgroundColor: 'rgba(232, 239, 229, 0.82)',
    borderColor: 'rgba(20, 41, 29, 0.08)',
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
    backgroundColor: 'rgba(255, 255, 255, 0.80)',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
    marginBottom: 22,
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
    backgroundColor: 'rgba(20, 41, 29, 0.06)',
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

  // BODY METRICS HISTORY
  metricsHistorySection: {
    marginBottom: 14,
  },
  metricRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(232, 239, 229, 0.82)',
    borderRadius: 18,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
    marginBottom: 8,
    gap: 12,
  },
  metricBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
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
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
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
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
    marginBottom: 10,
    gap: 12,
  },
  activityIndexBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(20, 41, 29, 0.06)',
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
    backgroundColor: 'rgba(236, 247, 214, 0.88)',
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
    marginTop: 4,
    gap: 12,
  },
  measureIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
  },
  registerMeasureText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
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
    marginBottom: 16,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.borderStrong,
    fontSize: 16,
    fontWeight: '700',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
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