import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import Svg, { Path, Circle, Polygon } from 'react-native-svg';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';
import { RitmaAmbientBackground } from '../components/RitmaAmbientBackground';

interface WeekDayItem {
  key: string;
  weekLabel: string;
  dayNumber: string;
  isToday: boolean;
}

const WEEK_LABELS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
const MONTH_LABELS = [
  'JANEIRO',
  'FEVEREIRO',
  'MARÇO',
  'ABRIL',
  'MAIO',
  'JUNHO',
  'JULHO',
  'AGOSTO',
  'SETEMBRO',
  'OUTUBRO',
  'NOVEMBRO',
  'DEZEMBRO',
];

function getLocalDateKey(date: Date = new Date()): string {
  const offsetMs = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offsetMs).toISOString().split('T')[0];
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

function HeroDiagonalStripes() {
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%" viewBox="0 0 340 220" preserveAspectRatio="none">
        <Polygon points="235,0 265,0 185,220 155,220" fill="rgba(255, 255, 255, 0.035)" />
        <Polygon points="285,0 315,0 235,220 205,220" fill="rgba(255, 255, 255, 0.035)" />
        <Polygon points="335,0 365,0 285,220 255,220" fill="rgba(255, 255, 255, 0.03)" />
      </Svg>
    </View>
  );
}

export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const [loading, setLoading] = useState(true);
  const [addingWater, setAddingWater] = useState(false);
  const [selectedDayKey, setSelectedDayKey] = useState<string>('');

  const [userName, setUserName] = useState('Atleta');
  const [todayWorkout, setTodayWorkout] = useState<{
    id: string | null;
    title: string;
    subtitle: string;
    estimatedMinutes: number;
    exercisesCount: number;
    generatedByAi: boolean;
    completedToday: boolean;
  }>({
    id: null,
    title: 'Nenhum treino ativo',
    subtitle: 'Peça ao Personal IA para montar sua ficha',
    estimatedMinutes: 45,
    exercisesCount: 0,
    generatedByAi: false,
    completedToday: false,
  });

  const [nutritionSummary, setNutritionSummary] = useState({
    mealsDone: 0,
    mealsTotal: 4,
    waterMl: 0,
    waterTargetMl: 2000,
  });

  const { formattedDateHeader, weekDays, todayKey } = useMemo(() => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);

    const todayStr = getLocalDateKey(now);
    const header = `${
      WEEK_LABELS[dayOfWeek] === 'SÁB'
        ? 'SÁBADO'
        : WEEK_LABELS[dayOfWeek] === 'DOM'
          ? 'DOMINGO'
          : `${WEEK_LABELS[dayOfWeek]}-FEIRA`
    }, ${now.getDate()} DE ${MONTH_LABELS[now.getMonth()]}`;

    const days: WeekDayItem[] = Array.from({ length: 7 }).map((_, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const key = getLocalDateKey(d);
      return {
        key,
        weekLabel: WEEK_LABELS[d.getDay()],
        dayNumber: String(d.getDate()).padStart(2, '0'),
        isToday: key === todayStr,
      };
    });

    return { formattedDateHeader: header, weekDays: days, todayKey: todayStr };
  }, []);

  const activeDateKey = selectedDayKey || todayKey;

  const fetchDailyTrackingForDate = useCallback(async (userId: string, dateKey: string) => {
    const [{ data: waterRows, error: waterError }, { count: doneMealsCount, error: mealLogsError }] =
      await Promise.all([
        supabase
          .from('water_logs')
          .select('amount_ml')
          .eq('user_id', userId)
          .eq('log_date', dateKey),
        supabase
          .from('meal_logs')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('log_date', dateKey),
      ]);

    setNutritionSummary(prev => ({
      ...prev,
      waterMl:
        !waterError && waterRows
          ? waterRows.reduce((sum, row) => sum + (row.amount_ml || 0), 0)
          : prev.waterMl,
      mealsDone: !mealLogsError ? doneMealsCount || 0 : prev.mealsDone,
    }));
  }, []);

  const fetchHomeData = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .maybeSingle();

      if (profile?.full_name) {
        setUserName(profile.full_name.split(' ')[0]);
      }

      const { data: workouts } = await supabase
        .from('workouts')
        .select('id, title, focus_muscle, estimated_minutes, generated_by_ai')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('order_index', { ascending: true })
        .limit(1);

      const activeWorkout = workouts?.[0];

      const { data: todayLogs } = await supabase
        .from('workout_logs')
        .select('id')
        .eq('user_id', user.id)
        .gte('completed_at', `${todayKey}T00:00:00Z`);

      const completedToday = Boolean(todayLogs && todayLogs.length > 0);

      if (activeWorkout) {
        const { count } = await supabase
          .from('workout_exercises')
          .select('*', { count: 'exact', head: true })
          .eq('workout_id', activeWorkout.id);

        setTodayWorkout({
          id: activeWorkout.id,
          title: activeWorkout.title,
          subtitle: activeWorkout.focus_muscle || 'Treino A',
          estimatedMinutes: activeWorkout.estimated_minutes || 45,
          exercisesCount: count || 0,
          generatedByAi: activeWorkout.generated_by_ai,
          completedToday,
        });
      } else {
        setTodayWorkout({
          id: null,
          title: 'Montar primeiro treino',
          subtitle: 'Gere sua ficha personalizada com IA',
          estimatedMinutes: 45,
          exercisesCount: 0,
          generatedByAi: false,
          completedToday,
        });
      }

      const { data: activeDiet } = await supabase
        .from('diets')
        .select('id, water_ml_target')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (activeDiet) {
        const { count: mealsCount } = await supabase
          .from('diet_meals')
          .select('*', { count: 'exact', head: true })
          .eq('diet_id', activeDiet.id);

        setNutritionSummary(prev => ({
          ...prev,
          mealsTotal: mealsCount && mealsCount > 0 ? mealsCount : 4,
          waterTargetMl: activeDiet.water_ml_target || 2000,
        }));
      }

      await fetchDailyTrackingForDate(user.id, activeDateKey);
    } catch (error) {
      console.log('Erro ao carregar dados da tela Hoje:', error);
    } finally {
      setLoading(false);
    }
  }, [activeDateKey, fetchDailyTrackingForDate, todayKey]);

  useFocusEffect(
    useCallback(() => {
      if (!selectedDayKey) setSelectedDayKey(todayKey);
      fetchHomeData();
    }, [fetchHomeData, selectedDayKey, todayKey])
  );

  const handleSelectDay = async (dayKey: string) => {
    setSelectedDayKey(dayKey);
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await fetchDailyTrackingForDate(user.id, dayKey);
    }
  };

  const handleAddWater = async () => {
    if (addingWater) return;
    const incrementMl = 250;
    const targetDate = activeDateKey;

    setAddingWater(true);
    setNutritionSummary(prev => ({
      ...prev,
      waterMl: prev.waterMl + incrementMl,
    }));

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      const { error } = await supabase.from('water_logs').insert({
        user_id: user.id,
        log_date: targetDate,
        amount_ml: incrementMl,
      });

      if (error) {
        setNutritionSummary(prev => ({
          ...prev,
          waterMl: Math.max(0, prev.waterMl - incrementMl),
        }));
        console.error('Erro ao salvar água:', error.message);
      }
    } finally {
      setAddingWater(false);
    }
  };

  const handleHeroAction = () => {
    if (todayWorkout.id) {
      navigation.navigate('Treino');
    } else {
      navigation.navigate('IA');
    }
  };

  const mealsProgress = Math.min(
    nutritionSummary.mealsDone / Math.max(nutritionSummary.mealsTotal, 1),
    1
  );
  const waterProgress = Math.min(
    nutritionSummary.waterMl / Math.max(nutritionSummary.waterTargetMl, 1),
    1
  );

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

      {/* TOP BAR EDITORIAL: LOGO RITMA. + BOTÃO CIRCULAR LIMA DE PERFIL */}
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
        {/* SAUDAÇÃO */}
        <View style={styles.greetingSection}>
          <Text style={styles.dateOverline}>{formattedDateHeader}</Text>
          <Text style={styles.greetingTitle}>Olá, {userName}.</Text>
          <Text style={styles.greetingSubtitle}>Seu plano de hoje, num só lugar.</Text>
        </View>

        {/* CALENDÁRIO SEMANAL */}
        <View style={styles.weekRow}>
          {weekDays.map(item => {
            const isSelected = activeDateKey === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                style={[styles.dayPill, isSelected && styles.dayPillActive]}
                onPress={() => handleSelectDay(item.key)}
                activeOpacity={0.85}
              >
                <Text style={[styles.dayWeekText, isSelected && styles.dayTextActive]}>
                  {item.weekLabel}
                </Text>
                <Text style={[styles.dayNumberText, isSelected && styles.dayTextActive]}>
                  {item.dayNumber}
                </Text>
                {item.isToday && (
                  <View
                    style={[
                      styles.todayDot,
                      isSelected ? styles.todayDotActive : styles.todayDotInactive,
                    ]}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* HERO CARD VERDE-FLORESTA COM LISTRAS DIAGONAIS */}
        <View style={styles.heroCard}>
          <HeroDiagonalStripes />

          <View style={styles.heroTopRow}>
            <Text style={styles.heroOverline}>
              {todayWorkout.completedToday ? '01 / CONCLUÍDO HOJE' : '01 / TREINO DE HOJE'}
            </Text>
            {todayWorkout.generatedByAi && (
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>PLANO IA</Text>
              </View>
            )}
          </View>

          <Text style={styles.heroTitle} numberOfLines={2}>
            {todayWorkout.title}
          </Text>

          <Text style={styles.heroMeta}>
            {todayWorkout.id
              ? `${todayWorkout.subtitle} • ${todayWorkout.estimatedMinutes} min • ${todayWorkout.exercisesCount} exercícios`
              : todayWorkout.subtitle}
          </Text>

          <TouchableOpacity
            style={styles.heroCtaButton}
            onPress={handleHeroAction}
            activeOpacity={0.9}
          >
            <Text style={styles.heroCtaText}>
              {todayWorkout.completedToday
                ? 'Ver treino concluído'
                : todayWorkout.id
                  ? 'Começar treino'
                  : 'Gerar treino com IA'}
            </Text>
            <Ionicons name="arrow-forward" size={18} color={ritmaTheme.colors.textOnLime} />
          </TouchableOpacity>
        </View>

        {/* SEÇÃO: SEU ACOMPANHAMENTO */}
        <Text style={styles.sectionTitle}>Seu acompanhamento</Text>

        <View style={styles.widgetsRow}>
          {/* CARD REFEIÇÕES */}
          <TouchableOpacity
            style={styles.metricCard}
            onPress={() => navigation.navigate('Nutrição')}
            activeOpacity={0.85}
          >
            <View style={styles.metricTopRow}>
              <View style={styles.metricIconBox}>
                <Ionicons
                  name="restaurant-outline"
                  size={18}
                  color={ritmaTheme.colors.forest}
                />
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={ritmaTheme.colors.textMuted}
              />
            </View>

            <Text style={styles.metricLabel}>Refeições</Text>
            <Text style={styles.metricValue}>
              {nutritionSummary.mealsDone} de {nutritionSummary.mealsTotal}
            </Text>

            <View style={styles.progressTrack}>
              <View
                style={[styles.progressFill, { width: `${mealsProgress * 100}%` }]}
              />
            </View>
          </TouchableOpacity>

          {/* CARD ÁGUA */}
          <View style={styles.metricCard}>
            <View style={styles.metricTopRow}>
              <View style={styles.metricIconBox}>
                <Ionicons
                  name="water-outline"
                  size={18}
                  color={ritmaTheme.colors.forest}
                />
              </View>

              <TouchableOpacity
                style={[styles.addWaterPill, addingWater && { opacity: 0.6 }]}
                onPress={handleAddWater}
                disabled={addingWater}
                activeOpacity={0.8}
              >
                <Text style={styles.addWaterText}>+ 250 ml</Text>
              </TouchableOpacity>
            </View>

            <Text style={styles.metricLabel}>Água</Text>
            <Text style={styles.metricValue}>
              {nutritionSummary.waterMl.toLocaleString('pt-BR')} ml
            </Text>

            <View style={styles.progressTrack}>
              <View
                style={[styles.progressFill, { width: `${waterProgress * 100}%` }]}
              />
            </View>
          </View>
        </View>

        {/* CARD ATALHO: AJUSTAR COM IA */}
        <TouchableOpacity
          style={styles.aiShortcutCard}
          onPress={() => navigation.navigate('IA')}
          activeOpacity={0.88}
        >
          <View style={styles.aiShortcutIcon}>
            <Ionicons name="sparkles-outline" size={20} color={ritmaTheme.colors.forest} />
          </View>
          <View style={styles.aiShortcutContent}>
            <Text style={styles.aiShortcutTitle}>Ajustar com IA</Text>
            <Text style={styles.aiShortcutSubtitle}>
              Mudou a rotina? Revise seu plano.
            </Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color={ritmaTheme.colors.textPrimary} />
        </TouchableOpacity>
      </ScrollView>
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

  // GREETING
  greetingSection: {
    marginTop: 6,
    marginBottom: 18,
  },
  dateOverline: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  greetingTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.7,
  },
  greetingSubtitle: {
    fontSize: 14,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },

  // WEEK CALENDAR
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: 22,
  },
  dayPill: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
  },
  dayPillActive: {
    backgroundColor: ritmaTheme.colors.forest,
    borderColor: ritmaTheme.colors.forest,
  },
  dayWeekText: {
    fontSize: 10,
    fontWeight: '700',
    color: ritmaTheme.colors.textMuted,
    marginBottom: 4,
  },
  dayNumberText: {
    fontSize: 14,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },
  dayTextActive: {
    color: ritmaTheme.colors.textOnForest,
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    marginTop: 4,
  },
  todayDotActive: {
    backgroundColor: ritmaTheme.colors.lime,
  },
  todayDotInactive: {
    backgroundColor: ritmaTheme.colors.forest,
  },

  // HERO CARD
  heroCard: {
    backgroundColor: ritmaTheme.colors.forest,
    borderRadius: 22,
    padding: 20,
    marginBottom: 24,
    overflow: 'hidden',
    ...ritmaTheme.shadows.forestHero,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  heroOverline: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.lime,
    letterSpacing: 0.8,
  },
  aiBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: ritmaTheme.radius.pill,
  },
  aiBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.lime,
    letterSpacing: 0.5,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnForest,
    letterSpacing: -0.5,
  },
  heroMeta: {
    fontSize: 13,
    color: ritmaTheme.colors.textOnForestMuted,
    marginTop: 4,
    marginBottom: 18,
  },
  heroCtaButton: {
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  heroCtaText: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
  },

  // ACOMPANHAMENTO
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 12,
    letterSpacing: -0.3,
  },
  widgetsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 14,
  },
  metricCard: {
    flex: 1,
    backgroundColor: 'rgba(232, 239, 229, 0.78)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
  },
  metricTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  metricIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(20, 41, 29, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addWaterPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: ritmaTheme.radius.pill,
  },
  addWaterText: {
    fontSize: 11,
    fontWeight: '800',
    color: ritmaTheme.colors.forest,
  },
  metricLabel: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    marginBottom: 2,
  },
  metricValue: {
    fontSize: 21,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 12,
  },
  progressTrack: {
    height: 5,
    backgroundColor: 'rgba(20, 41, 29, 0.1)',
    borderRadius: ritmaTheme.radius.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: ritmaTheme.colors.forest,
    borderRadius: ritmaTheme.radius.pill,
  },

  // ATALHO IA
  aiShortcutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(236, 247, 214, 0.88)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
    gap: 12,
  },
  aiShortcutIcon: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiShortcutContent: {
    flex: 1,
  },
  aiShortcutTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },
  aiShortcutSubtitle: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 1,
  },
});