import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  Alert,
  TextInput,
  Keyboard,
  Modal,
  Dimensions,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import YoutubePlayer from 'react-native-youtube-iframe';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Path, Circle, Polygon } from 'react-native-svg';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';
import { RitmaAmbientBackground } from '../components/RitmaAmbientBackground';

const { width, height } = Dimensions.get('window');

interface ExerciseItem {
  id: string;
  nome: string;
  musculo: string;
  series: number;
  reps: string;
  carga: string;
  descanso: number;
  obs: string;
  videoId: string;
  concluido: boolean;
}

interface WorkoutPlan {
  id: string;
  title: string;
  shortLabel: string;
  focusMuscle: string;
  estimatedMinutes: number;
  generatedByAi: boolean;
  exercises: ExerciseItem[];
}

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
      <Svg width="100%" height="100%" viewBox="0 0 340 200" preserveAspectRatio="none">
        <Polygon points="235,0 265,0 185,200 155,200" fill="rgba(255, 255, 255, 0.035)" />
        <Polygon points="285,0 315,0 235,200 205,200" fill="rgba(255, 255, 255, 0.035)" />
        <Polygon points="335,0 365,0 285,200 255,200" fill="rgba(255, 255, 255, 0.03)" />
      </Svg>
    </View>
  );
}

export default function TreinoScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [savingWorkout, setSavingWorkout] = useState(false);
  const [workoutsList, setWorkoutsList] = useState<WorkoutPlan[]>([]);
  const [selectedWorkoutId, setSelectedWorkoutId] = useState<string | null>(null);

  // --- CRONÔMETRO GERAL DO TREINO ---
  const [elapsedTime, setElapsedTime] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // --- TIMER DE DESCANSO POR EXERCÍCIO ---
  const [activeTimerId, setActiveTimerId] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(0);

  // --- MODAIS ---
  const [modoTreinoVisible, setModoTreinoVisible] = useState(false);
  const [modalVideoVisible, setModalVideoVisible] = useState(false);
  const [currentVideoId, setCurrentVideoId] = useState<string>('');
  const [playing, setPlaying] = useState(false);

  // --- DEBOUNCE PARA SALVAR CARGA NO BANCO ---
  const weightTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const showFeedback = (title: string, message: string) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
    } else {
      Alert.alert(title, message);
    }
  };

  const extractYoutubeId = (urlOrId?: string | null): string => {
    if (!urlOrId) return '';
    const trimmed = urlOrId.trim();
    if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
    const match = trimmed.match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([a-zA-Z0-9_-]{11})/);
    return match ? match[1] : trimmed;
  };

  const fetchWorkouts = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('workouts')
        .select(
          `
          id,
          title,
          focus_muscle,
          estimated_minutes,
          order_index,
          generated_by_ai,
          workout_exercises (
            id,
            exercise_name,
            muscle_group,
            sets,
            reps,
            rest_seconds,
            target_weight_kg,
            notes,
            video_url,
            order_index
          )
        `
        )
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('order_index', { ascending: true });

      if (error) throw error;

      const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
      const formatted: WorkoutPlan[] = (data || []).map((w: any, idx: number) => {
        const sortedExercises = [...(w.workout_exercises || [])].sort(
          (a, b) => (a.order_index ?? 0) - (b.order_index ?? 0)
        );

        return {
          id: w.id,
          title: w.title,
          shortLabel: `Treino ${letters[idx] || idx + 1}`,
          focusMuscle: w.focus_muscle || 'Corpo inteiro',
          estimatedMinutes: w.estimated_minutes || 45,
          generatedByAi: Boolean(w.generated_by_ai),
          exercises: sortedExercises.map((ex: any) => ({
            id: ex.id,
            nome: ex.exercise_name,
            musculo: ex.muscle_group || 'Geral',
            series: ex.sets || 3,
            reps: ex.reps || '10-12',
            carga:
              ex.target_weight_kg !== null && ex.target_weight_kg !== undefined
                ? String(ex.target_weight_kg)
                : '',
            descanso: ex.rest_seconds || 60,
            obs: ex.notes || '',
            videoId: extractYoutubeId(ex.video_url),
            concluido: false,
          })),
        };
      });

      setWorkoutsList(prevList => {
        const doneMap = new Map<string, boolean>();
        prevList.forEach(plan =>
          plan.exercises.forEach(ex => doneMap.set(ex.id, ex.concluido))
        );

        return formatted.map(plan => ({
          ...plan,
          exercises: plan.exercises.map(ex => ({
            ...ex,
            concluido: doneMap.get(ex.id) ?? false,
          })),
        }));
      });

      if (formatted.length > 0) {
        setSelectedWorkoutId(prev =>
          prev && formatted.some(item => item.id === prev) ? prev : formatted[0].id
        );
      } else {
        setSelectedWorkoutId(null);
      }
    } catch (error) {
      console.log('Erro ao carregar treinos:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchWorkouts();
    }, [fetchWorkouts])
  );

  useEffect(() => {
    return () => {
      Object.values(weightTimersRef.current).forEach(clearTimeout);
    };
  }, []);

  // --- CRONÔMETRO DO TREINO ---
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (timerRunning) {
      interval = setInterval(() => setElapsedTime(prev => prev + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [timerRunning]);

  const formatElapsed = (totalSecs: number) => {
    const h = Math.floor(totalSecs / 3600);
    const m = Math.floor((totalSecs % 3600) / 60);
    const s = totalSecs % 60;
    return `${h > 0 ? h + ':' : ''}${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // --- TIMER DE DESCANSO ---
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (activeTimerId && timeLeft > 0) {
      interval = setInterval(() => setTimeLeft(t => t - 1), 1000);
    } else if (timeLeft === 0 && activeTimerId) {
      if (Platform.OS !== 'web') {
        Alert.alert('Tempo esgotado', 'Hora da próxima série!');
      }
      setActiveTimerId(null);
    }
    return () => clearInterval(interval);
  }, [activeTimerId, timeLeft]);

  const toggleTimer = (id: string, segundos: number) => {
    if (activeTimerId === id) {
      setActiveTimerId(null);
    } else {
      setActiveTimerId(id);
      setTimeLeft(segundos);
    }
  };

  const formatTime = (s: number) => {
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return `${min}:${sec < 10 ? '0' : ''}${sec}`;
  };

  const activeWorkout = workoutsList.find(w => w.id === selectedWorkoutId) || null;
  const exerciciosAtuais = activeWorkout?.exercises || [];
  const completedCount = exerciciosAtuais.filter(ex => ex.concluido).length;

  const toggleConcluido = (exerciseId: string) => {
    Keyboard.dismiss();
    if (!activeWorkout) return;

    setWorkoutsList(prev =>
      prev.map(w => {
        if (w.id !== activeWorkout.id) return w;
        return {
          ...w,
          exercises: w.exercises.map(ex =>
            ex.id === exerciseId ? { ...ex, concluido: !ex.concluido } : ex
          ),
        };
      })
    );
  };

  const updateCarga = (exerciseId: string, novaCarga: string) => {
    if (!activeWorkout) return;

    setWorkoutsList(prev =>
      prev.map(w => {
        if (w.id !== activeWorkout.id) return w;
        return {
          ...w,
          exercises: w.exercises.map(ex =>
            ex.id === exerciseId ? { ...ex, carga: novaCarga } : ex
          ),
        };
      })
    );

    if (weightTimersRef.current[exerciseId]) {
      clearTimeout(weightTimersRef.current[exerciseId]);
    }

    weightTimersRef.current[exerciseId] = setTimeout(async () => {
      const numericWeight = parseFloat(novaCarga.replace(',', '.'));
      await supabase
        .from('workout_exercises')
        .update({
          target_weight_kg: !isNaN(numericWeight) && numericWeight >= 0 ? numericWeight : null,
        })
        .eq('id', exerciseId);
    }, 600);
  };

  const openVideo = (videoId: string) => {
    if (!videoId) {
      showFeedback('Vídeo indisponível', 'Este exercício ainda não possui demonstração vinculada.');
      return;
    }
    setCurrentVideoId(videoId);
    setModalVideoVisible(true);
    setPlaying(true);
  };

  const iniciarModoTreino = () => {
    setTimerRunning(true);
    setModoTreinoVisible(true);
  };

  const finalizarTreino = async () => {
    if (!activeWorkout || savingWorkout) return;
    setSavingWorkout(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      let volumeTotal = 0;
      exerciciosAtuais.forEach(ex => {
        const peso = parseFloat(ex.carga.replace(',', '.'));
        if (ex.concluido && !isNaN(peso) && peso > 0) {
          const repsNum = parseInt(ex.reps, 10) || 10;
          volumeTotal += peso * (ex.series || 1) * repsNum;
        }
      });

      const durationMinutes = Math.max(1, Math.round(elapsedTime / 60));
      const xpEarned = 100;

      const { error: logError } = await supabase.from('workout_logs').insert({
        user_id: user.id,
        workout_id: activeWorkout.id,
        workout_title: activeWorkout.title,
        duration_minutes: durationMinutes,
        total_volume_kg: Math.round(volumeTotal * 100) / 100,
        xp_earned: xpEarned,
      });

      if (logError) throw logError;

      const todayKey = getLocalDateKey();
      const { data: profile } = await supabase
        .from('profiles')
        .select('xp, streak_days, last_workout_date')
        .eq('id', user.id)
        .maybeSingle();

      if (profile) {
        const alreadyTrainedToday = profile.last_workout_date === todayKey;
        const newStreak = alreadyTrainedToday
          ? profile.streak_days || 1
          : (profile.streak_days || 0) + 1;

        await supabase
          .from('profiles')
          .update({
            xp: (profile.xp || 0) + xpEarned,
            streak_days: newStreak,
            last_workout_date: todayKey,
            updated_at: new Date().toISOString(),
          })
          .eq('id', user.id);
      }

      const dadosTreino = {
        titulo: activeWorkout.title,
        musculos: activeWorkout.focusMuscle,
        tempo: formatElapsed(elapsedTime),
        volume: volumeTotal > 0 ? `${Math.round(volumeTotal)} kg` : 'N/A',
      };

      setWorkoutsList(prev =>
        prev.map(w =>
          w.id === activeWorkout.id
            ? { ...w, exercises: w.exercises.map(ex => ({ ...ex, concluido: false })) }
            : w
        )
      );
      setTimerRunning(false);
      setModoTreinoVisible(false);
      setElapsedTime(0);

      if (Platform.OS === 'web') {
        navigation.navigate('ResumoTreino', { treino: dadosTreino });
      } else {
        Alert.alert('Treino concluído!', 'Seu progresso e +100 XP foram registrados.', [
          {
            text: 'Ver resumo',
            onPress: () => navigation.navigate('ResumoTreino', { treino: dadosTreino }),
          },
        ]);
      }
    } catch (error) {
      console.log('Erro ao finalizar treino:', error);
      showFeedback('Erro', 'Não foi possível salvar a conclusão do treino.');
    } finally {
      setSavingWorkout(false);
    }
  };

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

        <View style={styles.topRightRow}>
          {timerRunning && (
            <TouchableOpacity
              style={styles.liveTimerBadge}
              onPress={() => setModoTreinoVisible(true)}
              activeOpacity={0.85}
            >
              <Ionicons name="time-outline" size={14} color={ritmaTheme.colors.forest} />
              <Text style={styles.liveTimerText}>{formatElapsed(elapsedTime)}</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.profileButton}
            onPress={() => navigation.navigate('Perfil')}
            activeOpacity={0.85}
          >
            <Ionicons name="person-outline" size={20} color={ritmaTheme.colors.forest} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* CABEÇALHO DA PÁGINA */}
        <View style={styles.headerSection}>
          <Text style={styles.overline}>PLANO DE TREINO</Text>
          <Text style={styles.pageTitle}>Seu treino</Text>
          <Text style={styles.pageSubtitle}>Uma ficha para cada dia da sua rotina.</Text>
        </View>

        {workoutsList.length === 0 ? (
          /* ESTADO VAZIO - DIRECIONA PARA O PERSONAL IA */
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconBox}>
              <Ionicons name="sparkles" size={24} color={ritmaTheme.colors.forest} />
            </View>
            <Text style={styles.emptyTitle}>Nenhuma ficha ativa ainda</Text>
            <Text style={styles.emptySubtitle}>
              Configure seus objetivos e rotina para o Personal IA montar seus treinos
              personalizados.
            </Text>
            <TouchableOpacity
              style={styles.emptyCtaButton}
              onPress={() => navigation.navigate('IA')}
              activeOpacity={0.9}
            >
              <Text style={styles.emptyCtaText}>Gerar treino com IA</Text>
              <Ionicons name="arrow-forward" size={18} color={ritmaTheme.colors.textOnLime} />
            </TouchableOpacity>
          </View>
        ) : (
          <>
            {/* PÍLULAS SELETORAS DE FICHA (Treino A, Treino B, Treino C...) */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tabsRow}
            >
              {workoutsList.map(item => {
                const isSelected = item.id === activeWorkout?.id;
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={[styles.workoutPill, isSelected && styles.workoutPillActive]}
                    onPress={() => setSelectedWorkoutId(item.id)}
                    activeOpacity={0.85}
                  >
                    <Text
                      style={[
                        styles.workoutPillText,
                        isSelected && styles.workoutPillTextActive,
                      ]}
                    >
                      {item.shortLabel}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* HERO CARD VERDE-FLORESTA DA FICHA ATIVA */}
            {activeWorkout && (
              <View style={styles.heroCard}>
                <HeroDiagonalStripes />

                <View style={styles.heroTopRow}>
                  <Text style={styles.heroOverline}>
                    HOJE • {activeWorkout.shortLabel.toUpperCase()}
                  </Text>
                  <View style={styles.durationBadge}>
                    <Text style={styles.durationBadgeText}>
                      {activeWorkout.estimatedMinutes} min
                    </Text>
                  </View>
                </View>

                <Text style={styles.heroTitle}>{activeWorkout.title}</Text>
                <Text style={styles.heroMeta}>
                  {activeWorkout.focusMuscle} • {exerciciosAtuais.length} exercícios
                </Text>
              </View>
            )}

            {/* CABEÇALHO DA LISTA DE EXERCÍCIOS */}
            <View style={styles.exercisesHeaderRow}>
              <Text style={styles.sectionTitle}>Exercícios</Text>
              <Text style={styles.exercisesCountLabel}>
                {completedCount}/{exerciciosAtuais.length} concluídos
              </Text>
            </View>

            {/* CARDS DE EXERCÍCIOS NUMERADOS */}
            {exerciciosAtuais.map((ex, index) => (
              <TouchableOpacity
                key={ex.id}
                style={[styles.exerciseCard, ex.concluido && styles.exerciseCardDone]}
                onPress={iniciarModoTreino}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    styles.indexBadge,
                    ex.concluido && styles.indexBadgeDone,
                  ]}
                >
                  <Text
                    style={[
                      styles.indexBadgeText,
                      ex.concluido && styles.indexBadgeTextDone,
                    ]}
                  >
                    {String(index + 1).padStart(2, '0')}
                  </Text>
                </View>

                <View style={styles.exerciseInfo}>
                  <Text style={styles.exerciseName} numberOfLines={1}>
                    {ex.nome}
                  </Text>
                  <Text style={styles.exerciseMeta}>
                    {ex.series} séries • {ex.reps} reps
                    {ex.carga ? ` • ${ex.carga} kg` : ''}
                  </Text>
                </View>

                {ex.concluido ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={22}
                    color={ritmaTheme.colors.forest}
                  />
                ) : (
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={ritmaTheme.colors.textMuted}
                  />
                )}
              </TouchableOpacity>
            ))}

            {/* BOTÃO PRINCIPAL VERDE-LIMA */}
            <TouchableOpacity
              style={styles.startCtaButton}
              onPress={iniciarModoTreino}
              activeOpacity={0.9}
            >
              <Text style={styles.startCtaText}>
                {timerRunning ? 'Continuar treino' : 'Começar treino'}
              </Text>
              <Ionicons name="arrow-forward" size={20} color={ritmaTheme.colors.textOnLime} />
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {/* ===================================================================== */}
      {/* MODAL DE EXECUÇÃO GUIADA (CARDS DESLIZÁVEIS)                          */}
      {/* ===================================================================== */}
      <Modal visible={modoTreinoVisible} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.focusContainer} edges={['top', 'bottom']}>
          <RitmaAmbientBackground />

          <View style={styles.focusHeader}>
            <TouchableOpacity
              onPress={() => setModoTreinoVisible(false)}
              style={styles.minimizeBtn}
            >
              <Ionicons name="chevron-down" size={24} color={ritmaTheme.colors.textPrimary} />
              <Text style={styles.minimizeText}>Minimizar</Text>
            </TouchableOpacity>

            <View style={styles.focusTimerBox}>
              <Ionicons name="time-outline" size={18} color={ritmaTheme.colors.forest} />
              <Text style={styles.focusTimerText}>{formatElapsed(elapsedTime)}</Text>
            </View>
          </View>

          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.focusCarouselContent}
            keyboardShouldPersistTaps="handled"
          >
            {exerciciosAtuais.map((ex, index) => (
              <View key={ex.id} style={styles.focusCardWrapper}>
                <View style={[styles.focusCard, ex.concluido && styles.focusCardDone]}>
                  <View style={styles.focusCardHeader}>
                    <View style={styles.focusCounterPill}>
                      <Text style={styles.focusCounter}>
                        EXERCÍCIO {index + 1} DE {exerciciosAtuais.length}
                      </Text>
                    </View>

                    {ex.videoId ? (
                      <TouchableOpacity
                        style={styles.videoPillBtn}
                        onPress={() => openVideo(ex.videoId)}
                      >
                        <Ionicons name="play-circle" size={20} color={ritmaTheme.colors.forest} />
                        <Text style={styles.videoPillText}>Vídeo</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <View>
                    <Text style={styles.focusExName}>{ex.nome}</Text>
                    <Text style={styles.focusExMuscle}>{ex.musculo}</Text>
                    {ex.obs ? <Text style={styles.focusExNotes}>{ex.obs}</Text> : null}
                  </View>

                  <View style={styles.focusStatsGrid}>
                    <View style={styles.focusStatBox}>
                      <Text style={styles.focusStatLabel}>SÉRIES</Text>
                      <Text style={styles.focusStatValue}>{ex.series}</Text>
                    </View>
                    <View style={styles.focusStatBox}>
                      <Text style={styles.focusStatLabel}>REPS</Text>
                      <Text style={styles.focusStatValue}>{ex.reps}</Text>
                    </View>
                    <View style={[styles.focusStatBox, styles.focusStatBoxEditable]}>
                      <Text style={styles.focusStatLabel}>CARGA (KG)</Text>
                      <TextInput
                        style={styles.focusInputCarga}
                        value={ex.carga}
                        onChangeText={text => updateCarga(ex.id, text)}
                        keyboardType="numeric"
                        placeholder="0"
                        placeholderTextColor={ritmaTheme.colors.textMuted}
                      />
                    </View>
                  </View>

                  <View style={styles.focusActionsStack}>
                    <TouchableOpacity
                      style={[
                        styles.focusRestBtn,
                        activeTimerId === ex.id && styles.focusRestBtnActive,
                      ]}
                      onPress={() => toggleTimer(ex.id, ex.descanso)}
                    >
                      <Ionicons
                        name={activeTimerId === ex.id ? 'timer' : 'timer-outline'}
                        size={20}
                        color={
                          activeTimerId === ex.id
                            ? ritmaTheme.colors.textOnForest
                            : ritmaTheme.colors.forest
                        }
                      />
                      <Text
                        style={[
                          styles.focusRestText,
                          activeTimerId === ex.id && styles.focusRestTextActive,
                        ]}
                      >
                        {activeTimerId === ex.id
                          ? `Descansando: ${formatTime(timeLeft)}`
                          : `Iniciar descanso (${ex.descanso}s)`}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={[styles.focusDoneBtn, ex.concluido && styles.focusDoneBtnActive]}
                      onPress={() => toggleConcluido(ex.id)}
                    >
                      <Ionicons
                        name={ex.concluido ? 'checkmark-circle' : 'checkmark-circle-outline'}
                        size={20}
                        color={ritmaTheme.colors.textOnLime}
                      />
                      <Text style={styles.focusDoneText}>
                        {ex.concluido ? 'Exercício concluído' : 'Marcar como feito'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>
            ))}

            {/* CARD FINAL DE CONCLUSÃO DO TREINO */}
            <View style={styles.focusCardWrapper}>
              <View style={styles.finishCard}>
                <HeroDiagonalStripes />
                <View style={styles.finishIconCircle}>
                  <Ionicons name="trophy" size={40} color={ritmaTheme.colors.lime} />
                </View>
                <Text style={styles.finishTitle}>Treino finalizado!</Text>
                <Text style={styles.finishSubtitle}>
                  Salve sua sessão para registrar a frequência, somar +100 XP e atualizar sua
                  evolução.
                </Text>

                <TouchableOpacity
                  style={styles.finishBigBtn}
                  onPress={finalizarTreino}
                  disabled={savingWorkout}
                >
                  {savingWorkout ? (
                    <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
                  ) : (
                    <>
                      <Text style={styles.finishBigBtnText}>Concluir e salvar</Text>
                      <Ionicons
                        name="arrow-forward"
                        size={20}
                        color={ritmaTheme.colors.textOnLime}
                      />
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* ===================================================================== */}
      {/* MODAL DE DEMONSTRAÇÃO EM VÍDEO (YOUTUBE)                              */}
      {/* ===================================================================== */}
      <Modal visible={modalVideoVisible} transparent animationType="fade">
        <View style={styles.videoModalOverlay}>
          <View style={styles.videoModalContent}>
            <View style={styles.videoHeader}>
              <Text style={styles.videoTitle}>Execução do movimento</Text>
              <TouchableOpacity
                onPress={() => {
                  setModalVideoVisible(false);
                  setPlaying(false);
                }}
              >
                <Ionicons name="close-circle" size={28} color={ritmaTheme.colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <YoutubePlayer
              height={220}
              play={playing}
              videoId={currentVideoId}
              onChangeState={event => {
                if (event === 'ended') setPlaying(false);
              }}
            />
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
  topRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  liveTimerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ritmaTheme.colors.lime,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: ritmaTheme.radius.pill,
  },
  liveTimerText: {
    fontSize: 12,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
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

  // EMPTY STATE
  emptyCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderRadius: 22,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
    alignItems: 'flex-start',
    ...ritmaTheme.shadows.card,
  },
  emptyIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    color: ritmaTheme.colors.textSecondary,
    lineHeight: 20,
    marginBottom: 20,
  },
  emptyCtaButton: {
    width: '100%',
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  emptyCtaText: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
  },

  // TABS (Treino A, Treino B, Treino C)
  tabsRow: {
    gap: 8,
    marginBottom: 18,
  },
  workoutPill: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: ritmaTheme.radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
  },
  workoutPillActive: {
    backgroundColor: ritmaTheme.colors.forest,
    borderColor: ritmaTheme.colors.forest,
  },
  workoutPillText: {
    fontSize: 13,
    fontWeight: '700',
    color: ritmaTheme.colors.textSecondary,
  },
  workoutPillTextActive: {
    color: ritmaTheme.colors.textOnForest,
  },

  // HERO CARD VERDE-FLORESTA
  heroCard: {
    backgroundColor: ritmaTheme.colors.forest,
    borderRadius: 22,
    padding: 20,
    marginBottom: 22,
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
  durationBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: ritmaTheme.radius.pill,
  },
  durationBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.textOnForest,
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
  },

  // EXERCISES LIST
  exercisesHeaderRow: {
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
  exercisesCountLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: ritmaTheme.colors.textMuted,
  },
  exerciseCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
    marginBottom: 10,
    gap: 12,
  },
  exerciseCardDone: {
    backgroundColor: 'rgba(232, 239, 229, 0.88)',
    borderColor: ritmaTheme.colors.borderStrong,
  },
  indexBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(20, 41, 29, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  indexBadgeDone: {
    backgroundColor: ritmaTheme.colors.forest,
  },
  indexBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },
  indexBadgeTextDone: {
    color: ritmaTheme.colors.lime,
  },
  exerciseInfo: {
    flex: 1,
  },
  exerciseName: {
    fontSize: 15,
    fontWeight: '700',
    color: ritmaTheme.colors.textPrimary,
  },
  exerciseMeta: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },

  // CTA BUTTON
  startCtaButton: {
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
  },
  startCtaText: {
    fontSize: 16,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
  },

  // =========================================================================
  // MODAL MODO TREINO (EXECUÇÃO GUIADA)
  // =========================================================================
  focusContainer: {
    flex: 1,
    backgroundColor: '#F3F6F1',
  },
  focusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  minimizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  minimizeText: {
    color: ritmaTheme.colors.textPrimary,
    fontWeight: '700',
    fontSize: 14,
  },
  focusTimerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(232, 239, 229, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.08)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: ritmaTheme.radius.pill,
  },
  focusTimerText: {
    color: ritmaTheme.colors.forest,
    fontSize: 15,
    fontWeight: '800',
  },
  focusCarouselContent: {
    alignItems: 'center',
  },
  focusCardWrapper: {
    width,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 12,
  },
  focusCard: {
    width: width * 0.9,
    minHeight: height * 0.68,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.08)',
    justifyContent: 'space-between',
    ...ritmaTheme.shadows.card,
  },
  focusCardDone: {
    borderColor: ritmaTheme.colors.forest,
    backgroundColor: 'rgba(232, 239, 229, 0.94)',
  },
  focusCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  focusCounterPill: {
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: ritmaTheme.radius.pill,
  },
  focusCounter: {
    color: ritmaTheme.colors.textSecondary,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  videoPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ritmaTheme.colors.lime,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: ritmaTheme.radius.pill,
  },
  videoPillText: {
    fontSize: 12,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
  },
  focusExName: {
    color: ritmaTheme.colors.textPrimary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  focusExMuscle: {
    color: ritmaTheme.colors.forest,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginTop: 6,
  },
  focusExNotes: {
    color: ritmaTheme.colors.textSecondary,
    fontSize: 13,
    marginTop: 8,
    lineHeight: 18,
  },
  focusStatsGrid: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 16,
  },
  focusStatBox: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    padding: 14,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusStatBoxEditable: {
    backgroundColor: ritmaTheme.colors.surfaceTint,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.borderStrong,
  },
  focusStatLabel: {
    color: ritmaTheme.colors.textMuted,
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 4,
  },
  focusStatValue: {
    color: ritmaTheme.colors.textPrimary,
    fontSize: 22,
    fontWeight: '800',
  },
  focusInputCarga: {
    color: ritmaTheme.colors.forest,
    fontSize: 22,
    fontWeight: '800',
    borderBottomWidth: 2,
    borderBottomColor: ritmaTheme.colors.forest,
    width: '80%',
    textAlign: 'center',
    paddingVertical: 0,
  },
  focusActionsStack: {
    gap: 10,
  },
  focusRestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.borderStrong,
  },
  focusRestBtnActive: {
    backgroundColor: ritmaTheme.colors.forest,
    borderColor: ritmaTheme.colors.forest,
  },
  focusRestText: {
    color: ritmaTheme.colors.forest,
    fontSize: 14,
    fontWeight: '800',
  },
  focusRestTextActive: {
    color: ritmaTheme.colors.textOnForest,
  },
  focusDoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: ritmaTheme.colors.lime,
    padding: 16,
    borderRadius: 16,
  },
  focusDoneBtnActive: {
    backgroundColor: ritmaTheme.colors.limeDark,
  },
  focusDoneText: {
    color: ritmaTheme.colors.textOnLime,
    fontSize: 15,
    fontWeight: '800',
  },

  // FINISH CARD
  finishCard: {
    width: width * 0.9,
    minHeight: height * 0.68,
    backgroundColor: ritmaTheme.colors.forest,
    borderRadius: 24,
    padding: 28,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    ...ritmaTheme.shadows.forestHero,
  },
  finishIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: ritmaTheme.colors.forestElevated,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  finishTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnForest,
    marginBottom: 10,
  },
  finishSubtitle: {
    fontSize: 14,
    color: ritmaTheme.colors.textOnForestMuted,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: 32,
  },
  finishBigBtn: {
    width: '100%',
    backgroundColor: ritmaTheme.colors.lime,
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  finishBigBtnText: {
    color: ritmaTheme.colors.textOnLime,
    fontSize: 16,
    fontWeight: '800',
  },

  // VÍDEO MODAL
  videoModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(20, 41, 29, 0.75)',
    justifyContent: 'center',
    padding: 20,
  },
  videoModalContent: {
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
  },
  videoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: ritmaTheme.colors.border,
  },
  videoTitle: {
    color: ritmaTheme.colors.textPrimary,
    fontSize: 16,
    fontWeight: '800',
  },
});