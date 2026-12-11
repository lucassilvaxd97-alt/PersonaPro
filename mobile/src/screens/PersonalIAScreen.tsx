import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  ActivityIndicator,
  Alert,
  Platform,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

type GoalOption = 'Ganhar força' | 'Hipertrofia' | 'Emagrecimento' | 'Condicionamento';
type DietStyleOption =
  | 'Refeições simples, sem restrições'
  | 'Foco em alta proteína'
  | 'Vegetariano'
  | 'Sem lactose';

interface GeneratedExercise {
  exercise_name: string;
  muscle_group: string;
  sets: number;
  reps: string;
  rest_seconds: number;
  notes?: string;
}

interface GeneratedWorkout {
  title: string;
  focus_muscle: string;
  estimated_minutes: number;
  exercises: GeneratedExercise[];
}

interface GeneratedMeal {
  meal_name: string;
  time_label: string;
  total_calories: number;
  foods: { name: string; qty: string; kcal: number }[];
}

interface GeneratedPlan {
  summaryTitle: string;
  workoutHeadline: string;
  workoutDescription: string;
  workouts: GeneratedWorkout[];
  dietHeadline: string;
  dietDescription: string;
  dietExample: string;
  diet: {
    title: string;
    calories_target: number;
    protein_g: number;
    carbs_g: number;
    fats_g: number;
    water_ml_target: number;
    meals: GeneratedMeal[];
  };
}

const GOAL_OPTIONS: GoalOption[] = [
  'Ganhar força',
  'Hipertrofia',
  'Emagrecimento',
  'Condicionamento',
];

const DAYS_OPTIONS = [3, 4, 5];
const DURATION_OPTIONS = [45, 60, 75];

const DIET_OPTIONS: DietStyleOption[] = [
  'Refeições simples, sem restrições',
  'Foco em alta proteína',
  'Vegetariano',
  'Sem lactose',
];

export default function PersonalIAScreen({ navigation }: any) {
  const [step, setStep] = useState<'preferences' | 'review'>('preferences');
  const [generating, setGenerating] = useState(false);
  const [applying, setApplying] = useState(false);

  // Preferências do aluno
  const [goal, setGoal] = useState<GoalOption>('Ganhar força');
  const [daysPerWeek, setDaysPerWeek] = useState<number>(3);
  const [sessionMinutes, setSessionMinutes] = useState<number>(60);
  const [dietStyle, setDietStyle] = useState<DietStyleOption>(
    'Refeições simples, sem restrições'
  );
  const [extraNotes, setExtraNotes] = useState<string>('');

  // Modal de edição rápida de preferência
  const [activeModal, setActiveModal] = useState<
    'goal' | 'availability' | 'diet' | null
  >(null);

  // Plano sugerido aguardando aprovação
  const [suggestedPlan, setSuggestedPlan] = useState<GeneratedPlan | null>(null);

  const showMessage = (title: string, message: string, onOk?: () => void) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, message, [{ text: 'OK', onPress: onOk }]);
    }
  };

  // Carrega preferências já salvas em profiles ao abrir a tela
  const loadSavedPreferences = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('goal, weekly_frequency, diet_restrictions')
        .eq('id', user.id)
        .single();

      if (profile) {
        if (profile.goal && GOAL_OPTIONS.includes(profile.goal as GoalOption)) {
          setGoal(profile.goal as GoalOption);
        }
        if (profile.weekly_frequency && [3, 4, 5].includes(profile.weekly_frequency)) {
          setDaysPerWeek(profile.weekly_frequency);
        }
        if (
          profile.diet_restrictions &&
          DIET_OPTIONS.includes(profile.diet_restrictions as DietStyleOption)
        ) {
          setDietStyle(profile.diet_restrictions as DietStyleOption);
        }
      }
    } catch (error) {
      console.log('Erro ao carregar preferências do perfil:', error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      loadSavedPreferences();
    }, [])
  );

  // Gera o plano estruturado (treino + dieta) com base nas escolhas do aluno
  const buildPlanFromPreferences = (): GeneratedPlan => {
    const isStrength = goal === 'Ganhar força';
    const isFatLoss = goal === 'Emagrecimento';
    const repsRange = isStrength ? '6–8' : isFatLoss ? '12–15' : '8–12';
    const restTime = isStrength ? 90 : 60;

    let workouts: GeneratedWorkout[] = [];

    if (daysPerWeek === 3) {
      workouts = [
        {
          title: isStrength ? 'Força total' : 'Corpo inteiro A',
          focus_muscle: 'Corpo inteiro',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Agachamento livre',
              muscle_group: 'Pernas',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
              notes: 'Mantenha o tronco firme e desça com controle.',
            },
            {
              exercise_name: 'Supino reto com halteres',
              muscle_group: 'Peito',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Remada curvada com halteres',
              muscle_group: 'Costas',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Elevação lateral',
              muscle_group: 'Ombros',
              sets: 3,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Prancha abdominal',
              muscle_group: 'Core',
              sets: 3,
              reps: '45 seg',
              rest_seconds: 45,
            },
          ],
        },
        {
          title: 'Parte superior',
          focus_muscle: 'Peito, costas e ombros',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Puxada frontal na polia',
              muscle_group: 'Costas',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Supino inclinado com halteres',
              muscle_group: 'Peito',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Desenvolvimento com halteres',
              muscle_group: 'Ombros',
              sets: 3,
              reps: repsRange,
              rest_seconds: 60,
            },
            {
              exercise_name: 'Rosca direta com barra',
              muscle_group: 'Bíceps',
              sets: 3,
              reps: '10–12',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Tríceps corda na polia',
              muscle_group: 'Tríceps',
              sets: 3,
              reps: '10–12',
              rest_seconds: 45,
            },
          ],
        },
        {
          title: 'Pernas e core',
          focus_muscle: 'Quadríceps, posterior e abdômen',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Leg press 45°',
              muscle_group: 'Pernas',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Levantamento terra romeno',
              muscle_group: 'Posterior',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Cadeira extensora',
              muscle_group: 'Quadríceps',
              sets: 3,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Panturrilha em pé',
              muscle_group: 'Panturrilhas',
              sets: 4,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Abdominal infra no solo',
              muscle_group: 'Core',
              sets: 3,
              reps: '15 reps',
              rest_seconds: 45,
            },
          ],
        },
      ];
    } else if (daysPerWeek === 4) {
      workouts = [
        {
          title: 'Superior A (Empurrar)',
          focus_muscle: 'Peito, ombros e tríceps',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Supino reto com barra',
              muscle_group: 'Peito',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Supino inclinado com halteres',
              muscle_group: 'Peito',
              sets: 3,
              reps: repsRange,
              rest_seconds: 60,
            },
            {
              exercise_name: 'Desenvolvimento com halteres',
              muscle_group: 'Ombros',
              sets: 3,
              reps: '8–12',
              rest_seconds: 60,
            },
            {
              exercise_name: 'Elevação lateral',
              muscle_group: 'Ombros',
              sets: 3,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Tríceps testa com halteres',
              muscle_group: 'Tríceps',
              sets: 3,
              reps: '10–12',
              rest_seconds: 45,
            },
          ],
        },
        {
          title: 'Inferior A (Quadríceps)',
          focus_muscle: 'Pernas e core',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Agachamento livre',
              muscle_group: 'Pernas',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Leg press 45°',
              muscle_group: 'Pernas',
              sets: 4,
              reps: '10–12',
              rest_seconds: 60,
            },
            {
              exercise_name: 'Cadeira extensora',
              muscle_group: 'Quadríceps',
              sets: 3,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Panturrilha sentada',
              muscle_group: 'Panturrilhas',
              sets: 4,
              reps: '15 reps',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Prancha abdominal',
              muscle_group: 'Core',
              sets: 3,
              reps: '45 seg',
              rest_seconds: 45,
            },
          ],
        },
        {
          title: 'Superior B (Puxar)',
          focus_muscle: 'Costas e bíceps',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Puxada frontal na polia',
              muscle_group: 'Costas',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Remada baixa no triângulo',
              muscle_group: 'Costas',
              sets: 4,
              reps: repsRange,
              rest_seconds: 60,
            },
            {
              exercise_name: 'Crucifixo inverso',
              muscle_group: 'Posterior de ombro',
              sets: 3,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Rosca alternada com halteres',
              muscle_group: 'Bíceps',
              sets: 3,
              reps: '10–12',
              rest_seconds: 45,
            },
          ],
        },
        {
          title: 'Inferior B (Posterior)',
          focus_muscle: 'Posterior, glúteos e core',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Levantamento terra romeno',
              muscle_group: 'Posterior',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Mesa flexora',
              muscle_group: 'Posterior',
              sets: 4,
              reps: '10–12',
              rest_seconds: 60,
            },
            {
              exercise_name: 'Afundo com halteres',
              muscle_group: 'Glúteos e pernas',
              sets: 3,
              reps: '10 cada',
              rest_seconds: 60,
            },
            {
              exercise_name: 'Abdominal supra',
              muscle_group: 'Core',
              sets: 3,
              reps: '15 reps',
              rest_seconds: 45,
            },
          ],
        },
      ];
    } else {
      workouts = [
        {
          title: 'Peito e tríceps',
          focus_muscle: 'Peitoral e tríceps',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Supino reto com barra',
              muscle_group: 'Peito',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Supino inclinado com halteres',
              muscle_group: 'Peito',
              sets: 3,
              reps: '8–12',
              rest_seconds: 60,
            },
            {
              exercise_name: 'Crucifixo na máquina',
              muscle_group: 'Peito',
              sets: 3,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Tríceps corda na polia',
              muscle_group: 'Tríceps',
              sets: 3,
              reps: '10–12',
              rest_seconds: 45,
            },
          ],
        },
        {
          title: 'Costas e bíceps',
          focus_muscle: 'Dorsais e bíceps',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Puxada frontal na polia',
              muscle_group: 'Costas',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Remada curvada',
              muscle_group: 'Costas',
              sets: 4,
              reps: '8–12',
              rest_seconds: 60,
            },
            {
              exercise_name: 'Pulldown na polia',
              muscle_group: 'Costas',
              sets: 3,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Rosca direta com barra',
              muscle_group: 'Bíceps',
              sets: 3,
              reps: '10–12',
              rest_seconds: 45,
            },
          ],
        },
        {
          title: 'Pernas completo',
          focus_muscle: 'Quadríceps e posterior',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Agachamento livre',
              muscle_group: 'Pernas',
              sets: 4,
              reps: repsRange,
              rest_seconds: restTime,
            },
            {
              exercise_name: 'Leg press 45°',
              muscle_group: 'Pernas',
              sets: 4,
              reps: '10–12',
              rest_seconds: 60,
            },
            {
              exercise_name: 'Mesa flexora',
              muscle_group: 'Posterior',
              sets: 3,
              reps: '10–12',
              rest_seconds: 60,
            },
            {
              exercise_name: 'Panturrilha em pé',
              muscle_group: 'Panturrilhas',
              sets: 4,
              reps: '15 reps',
              rest_seconds: 45,
            },
          ],
        },
        {
          title: 'Ombros e core',
          focus_muscle: 'Deltoides e abdômen',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Desenvolvimento com halteres',
              muscle_group: 'Ombros',
              sets: 4,
              reps: repsRange,
              rest_seconds: 60,
            },
            {
              exercise_name: 'Elevação lateral',
              muscle_group: 'Ombros',
              sets: 4,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Crucifixo inverso',
              muscle_group: 'Posterior de ombro',
              sets: 3,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Prancha abdominal',
              muscle_group: 'Core',
              sets: 3,
              reps: '45 seg',
              rest_seconds: 45,
            },
          ],
        },
        {
          title: 'Condicionamento e força',
          focus_muscle: 'Full body metabólico',
          estimated_minutes: sessionMinutes,
          exercises: [
            {
              exercise_name: 'Levantamento terra romeno',
              muscle_group: 'Posterior',
              sets: 4,
              reps: '8–10',
              rest_seconds: 60,
            },
            {
              exercise_name: 'Flexão de braços',
              muscle_group: 'Peito',
              sets: 3,
              reps: '12–15',
              rest_seconds: 45,
            },
            {
              exercise_name: 'Remada unilateral com halter',
              muscle_group: 'Costas',
              sets: 3,
              reps: '10 cada',
              rest_seconds: 45,
            },
          ],
        },
      ];
    }

    // Cálculo de calorias e refeições de acordo com objetivo e restrição
    const caloriesTarget = isFatLoss ? 1850 : isStrength ? 2350 : 2200;
    const proteinTarget = isFatLoss ? 160 : 170;
    const fatsTarget = 60;
    const carbsTarget = Math.max(
      120,
      Math.round((caloriesTarget - proteinTarget * 4 - fatsTarget * 9) / 4)
    );

    const isVeg = dietStyle === 'Vegetariano';
    const isLactoseFree = dietStyle === 'Sem lactose';

    const meals: GeneratedMeal[] = [
      {
        meal_name: 'Café da manhã',
        time_label: '07:30',
        total_calories: 420,
        foods: isVeg
          ? [
              { name: 'Pão integral', qty: '2 fatias', kcal: 140 },
              { name: 'Ovos mexidos', qty: '3 unid.', kcal: 210 },
              { name: 'Banana prata', qty: '1 unid.', kcal: 70 },
            ]
          : [
              {
                name: isLactoseFree ? 'Iogurte zero lactose' : 'Iogurte natural',
                qty: '170 g',
                kcal: 110,
              },
              { name: 'Aveia em flocos', qty: '30 g', kcal: 115 },
              { name: 'Banana fatiada', qty: '1 unid.', kcal: 95 },
              { name: 'Ovos cozidos', qty: '2 unid.', kcal: 140 },
            ],
      },
      {
        meal_name: 'Almoço',
        time_label: '12:30',
        total_calories: 680,
        foods: isVeg
          ? [
              { name: 'Arroz integral', qty: '150 g', kcal: 190 },
              { name: 'Feijão carioca', qty: '120 g', kcal: 110 },
              { name: 'Tofu grelhado ou grão-de-bico', qty: '160 g', kcal: 240 },
              { name: 'Legumes salteados', qty: '120 g', kcal: 90 },
            ]
          : [
              { name: 'Arroz branco ou integral', qty: '160 g', kcal: 205 },
              { name: 'Feijão', qty: '100 g', kcal: 95 },
              { name: 'Peito de frango grelhado', qty: '160 g', kcal: 265 },
              { name: 'Salada e legumes', qty: '150 g', kcal: 65 },
            ],
      },
      {
        meal_name: 'Lanche',
        time_label: '16:30',
        total_calories: 380,
        foods: [
          { name: 'Pão integral', qty: '2 fatias', kcal: 140 },
          {
            name: isVeg
              ? 'Pasta de amendoim integral'
              : isLactoseFree
                ? 'Frango desfiado'
                : 'Queijo minas frescal',
            qty: '60 g',
            kcal: 150,
          },
          { name: 'Maçã ou mamão', qty: '1 porção', kcal: 90 },
        ],
      },
      {
        meal_name: 'Jantar',
        time_label: '20:30',
        total_calories: 560,
        foods: isVeg
          ? [
              { name: 'Omelete de 3 ovos com legumes', qty: '1 prato', kcal: 280 },
              { name: 'Batata-doce cozida', qty: '150 g', kcal: 130 },
              { name: 'Salada verde com azeite', qty: '1 prato', kcal: 110 },
            ]
          : [
              { name: 'Patinho moído ou tilápia', qty: '160 g', kcal: 270 },
              { name: 'Batata-doce ou arroz', qty: '140 g', kcal: 170 },
              { name: 'Brócolis e salada', qty: '150 g', kcal: 70 },
            ],
      },
    ];

    const splitPreview = workouts
      .map((w, idx) => {
        const dayNames = ['Seg.', 'Qua.', 'Sex.', 'Sáb.', 'Dom.'];
        return `${dayNames[idx] || `Dia ${idx + 1}`} • ${w.title}`;
      })
      .join('\n');

    return {
      summaryTitle: `${goal} • ${daysPerWeek} dias por semana`,
      workoutHeadline: `${goal.replace('Ganhar ', '')} em ${daysPerWeek} dias`,
      workoutDescription: `Sessões de até ${sessionMinutes} minutos.`,
      workouts,
      dietHeadline: 'Refeições simples',
      dietDescription: '4 refeições por dia, com opções de troca.',
      dietExample: isVeg
        ? 'Exemplo no almoço: tofu grelhado, arroz, feijão e legumes.'
        : 'Exemplo no almoço: frango, arroz e legumes.',
      diet: {
        title: `Plano ${goal} (${dietStyle})`,
        calories_target: caloriesTarget,
        protein_g: proteinTarget,
        carbs_g: carbsTarget,
        fats_g: fatsTarget,
        water_ml_target: 2000,
        meals,
      },
    };
  };

  // Passo 1 -> Gera sugestão e registra no histórico de IA
  const handleGenerateSuggestion = async () => {
    setGenerating(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const plan = buildPlanFromPreferences();

      // Salva preferências no perfil
      await supabase
        .from('profiles')
        .update({
          goal,
          weekly_frequency: daysPerWeek,
          diet_restrictions: dietStyle,
          updated_at: new Date().toISOString(),
        })
        .eq('id', user.id);

      // Grava a interação e o JSON estruturado em ai_chat_messages
      const promptSummary = `Objetivo: ${goal} | ${daysPerWeek}x na semana (${sessionMinutes} min) | ${dietStyle}${
        extraNotes.trim() ? ` | Obs: ${extraNotes.trim()}` : ''
      }`;

      await supabase.from('ai_chat_messages').insert([
        {
          user_id: user.id,
          role: 'user',
          content: promptSummary,
        },
        {
          user_id: user.id,
          role: 'assistant',
          content: `Sugestão gerada: ${plan.summaryTitle}`,
          structured_plan: plan,
        },
      ]);

      setSuggestedPlan(plan);
      setStep('review');
    } catch (error: any) {
      showMessage('Erro ao gerar plano', error.message || 'Tente novamente em instantes.');
    } finally {
      setGenerating(false);
    }
  };

  // Passo 2 -> Grava de fato nas tabelas workouts, workout_exercises, diets e diet_meals
  const handleApplyPlan = async () => {
    if (!suggestedPlan) return;
    setApplying(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      // 1. Desativa treinos anteriores e insere os novos
      await supabase
        .from('workouts')
        .update({ is_active: false })
        .eq('user_id', user.id)
        .eq('is_active', true);

      for (let i = 0; i < suggestedPlan.workouts.length; i++) {
        const w = suggestedPlan.workouts[i];
        const { data: insertedWorkout, error: workoutErr } = await supabase
          .from('workouts')
          .insert({
            user_id: user.id,
            title: w.title,
            focus_muscle: w.focus_muscle,
            estimated_minutes: w.estimated_minutes,
            order_index: i,
            is_active: true,
            generated_by_ai: true,
          })
          .select('id')
          .single();

        if (workoutErr) throw workoutErr;

        if (insertedWorkout && w.exercises.length > 0) {
          const exercisesRows = w.exercises.map((ex, exIdx) => ({
            workout_id: insertedWorkout.id,
            exercise_name: ex.exercise_name,
            muscle_group: ex.muscle_group,
            sets: ex.sets,
            reps: ex.reps,
            rest_seconds: ex.rest_seconds,
            notes: ex.notes || null,
            order_index: exIdx,
          }));

          const { error: exErr } = await supabase
            .from('workout_exercises')
            .insert(exercisesRows);

          if (exErr) throw exErr;
        }
      }

      // 2. Desativa dietas anteriores e insere a nova dieta + refeições
      await supabase
        .from('diets')
        .update({ is_active: false })
        .eq('user_id', user.id)
        .eq('is_active', true);

      const { data: insertedDiet, error: dietErr } = await supabase
        .from('diets')
        .insert({
          user_id: user.id,
          title: suggestedPlan.diet.title,
          calories_target: suggestedPlan.diet.calories_target,
          protein_g: suggestedPlan.diet.protein_g,
          carbs_g: suggestedPlan.diet.carbs_g,
          fats_g: suggestedPlan.diet.fats_g,
          water_ml_target: suggestedPlan.diet.water_ml_target,
          is_active: true,
          generated_by_ai: true,
        })
        .select('id')
        .single();

      if (dietErr) throw dietErr;

      if (insertedDiet && suggestedPlan.diet.meals.length > 0) {
        const mealsRows = suggestedPlan.diet.meals.map((m, mIdx) => ({
          diet_id: insertedDiet.id,
          meal_name: m.meal_name,
          time_label: m.time_label,
          foods: m.foods,
          total_calories: m.total_calories,
          order_index: mIdx,
        }));

        const { error: mealsErr } = await supabase.from('diet_meals').insert(mealsRows);
        if (mealsErr) throw mealsErr;
      }

      setStep('preferences');
      showMessage(
        'Plano aplicado!',
        'Seu treino e sua alimentação já estão ativos na tela Hoje.',
        () => navigation.navigate('Hoje')
      );
    } catch (error: any) {
      console.error('Erro ao aplicar plano:', error);
      showMessage('Erro ao aplicar', error.message || 'Não foi possível salvar o novo plano.');
    } finally {
      setApplying(false);
    }
  };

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
        keyboardShouldPersistTaps="handled"
      >
        {step === 'preferences' ? (
          /* ================================================================= */
          /* TELA 1: SEU PLANO COM IA (PREFERÊNCIAS)                           */
          /* ================================================================= */
          <View>
            <View style={styles.headerSection}>
              <Text style={styles.overline}>ASSISTENTE RITMA</Text>
              <Text style={styles.pageTitle}>Seu plano com IA</Text>
              <Text style={styles.pageSubtitle}>Ajuste o treino e a alimentação à sua rotina.</Text>
            </View>

            {/* HERO CARD VERDE-FLORESTA */}
            <View style={styles.heroCard}>
              <View style={styles.heroTopRow}>
                <View style={styles.heroSparkBox}>
                  <Ionicons name="sparkles" size={18} color={ritmaTheme.colors.textOnLime} />
                </View>
                <View style={styles.reviewPill}>
                  <Text style={styles.reviewPillText}>REVISAR ANTES DE APLICAR</Text>
                </View>
              </View>

              <Text style={styles.heroTitle}>A rotina mudou?</Text>
              <Text style={styles.heroSubtitle}>
                Atualize suas preferências para receber uma nova sugestão de treino e alimentação.
              </Text>
            </View>

            {/* SUAS PREFERÊNCIAS */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Suas preferências</Text>
              <Text style={styles.sectionCount}>3 itens</Text>
            </View>

            {/* ITEM 1: OBJETIVO */}
            <TouchableOpacity
              style={styles.prefCard}
              onPress={() => setActiveModal('goal')}
              activeOpacity={0.85}
            >
              <View style={styles.prefIconBox}>
                <Ionicons
                  name="radio-button-on-outline"
                  size={18}
                  color={ritmaTheme.colors.textPrimary}
                />
              </View>
              <View style={styles.prefTextCol}>
                <Text style={styles.prefLabel}>Objetivo</Text>
                <Text style={styles.prefValue}>{goal}</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={ritmaTheme.colors.textMuted}
              />
            </TouchableOpacity>

            {/* ITEM 2: DISPONIBILIDADE */}
            <TouchableOpacity
              style={styles.prefCard}
              onPress={() => setActiveModal('availability')}
              activeOpacity={0.85}
            >
              <View style={styles.prefIconBox}>
                <Ionicons
                  name="calendar-outline"
                  size={18}
                  color={ritmaTheme.colors.textPrimary}
                />
              </View>
              <View style={styles.prefTextCol}>
                <Text style={styles.prefLabel}>Disponibilidade</Text>
                <Text style={styles.prefValue}>
                  {daysPerWeek} dias por semana • até {sessionMinutes} min
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={ritmaTheme.colors.textMuted}
              />
            </TouchableOpacity>

            {/* ITEM 3: ALIMENTAÇÃO */}
            <TouchableOpacity
              style={styles.prefCard}
              onPress={() => setActiveModal('diet')}
              activeOpacity={0.85}
            >
              <View style={styles.prefIconBox}>
                <Ionicons
                  name="restaurant-outline"
                  size={18}
                  color={ritmaTheme.colors.textPrimary}
                />
              </View>
              <View style={styles.prefTextCol}>
                <Text style={styles.prefLabel}>Alimentação</Text>
                <Text style={styles.prefValue} numberOfLines={1}>
                  {dietStyle}
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={ritmaTheme.colors.textMuted}
              />
            </TouchableOpacity>

            {/* CAMPO OPCIONAL: QUER CONTAR MAIS ALGUMA COISA? */}
            <View style={styles.notesCard}>
              <Text style={styles.notesTitle}>Quer contar mais alguma coisa?</Text>
              <TextInput
                style={styles.notesInput}
                placeholder="Ex.: só tenho halteres em casa hoje."
                placeholderTextColor={ritmaTheme.colors.textSecondary}
                value={extraNotes}
                onChangeText={setExtraNotes}
                multiline
              />
            </View>

            {/* BOTÃO GERAR SUGESTÃO */}
            <TouchableOpacity
              style={[styles.primaryLimeBtn, generating && styles.btnDisabled]}
              onPress={handleGenerateSuggestion}
              disabled={generating}
              activeOpacity={0.9}
            >
              {generating ? (
                <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
              ) : (
                <>
                  <Text style={styles.primaryLimeBtnText}>Gerar sugestão</Text>
                  <Ionicons
                    name="sparkles"
                    size={18}
                    color={ritmaTheme.colors.textOnLime}
                  />
                </>
              )}
            </TouchableOpacity>

            <Text style={styles.footnoteText}>
              Seu plano atual só muda depois que você aprovar.
            </Text>
          </View>
        ) : (
          /* ================================================================= */
          /* TELA 2: REVISAR SEU PLANO (PRÉ-VISUALIZAÇÃO ANTES DE APLICAR)     */
          /* ================================================================= */
          suggestedPlan && (
            <View>
              <View style={styles.headerSection}>
                <Text style={styles.overline}>ASSISTENTE RITMA • REVISÃO</Text>
                <Text style={styles.pageTitle}>Revise seu plano</Text>
                <Text style={styles.pageSubtitle}>
                  Confira a sugestão da IA antes de substituir seu plano atual.
                </Text>
              </View>

              {/* BANNER VERDE-CLARO: SUGESTÃO NÃO APLICADA */}
              <View style={styles.notAppliedBanner}>
                <Text style={styles.notAppliedOverline}>SUGESTÃO • NÃO APLICADA</Text>
                <Text style={styles.notAppliedTitle}>{suggestedPlan.summaryTitle}</Text>
              </View>

              {/* BLOCO 01 / TREINO */}
              <View style={styles.reviewBlockCard}>
                <Text style={styles.reviewBlockOverline}>01 / TREINO</Text>
                <Text style={styles.reviewBlockTitle}>{suggestedPlan.workoutHeadline}</Text>
                <Text style={styles.reviewBlockSub}>{suggestedPlan.workoutDescription}</Text>

                <View style={styles.splitPreviewBox}>
                  {suggestedPlan.workouts.map((w, idx) => {
                    const dayLabels = ['Seg.', 'Qua.', 'Sex.', 'Sáb.', 'Dom.'];
                    return (
                      <Text key={idx} style={styles.splitPreviewLine}>
                        <Text style={styles.splitPreviewDay}>
                          {dayLabels[idx] || `Dia ${idx + 1}`}
                        </Text>{' '}
                        • {w.title} ({w.exercises.length} exerc.)
                      </Text>
                    );
                  })}
                </View>
              </View>

              {/* BLOCO 02 / ALIMENTAÇÃO */}
              <View style={styles.reviewBlockCard}>
                <Text style={styles.reviewBlockOverline}>02 / ALIMENTAÇÃO</Text>
                <Text style={styles.reviewBlockTitle}>{suggestedPlan.dietHeadline}</Text>
                <Text style={styles.reviewBlockSub}>
                  {suggestedPlan.dietDescription} • {suggestedPlan.diet.calories_target} kcal/dia
                </Text>

                <View style={styles.splitPreviewBox}>
                  <Text style={styles.splitPreviewLine}>{suggestedPlan.dietExample}</Text>
                </View>
              </View>

              {/* BOTÃO APLICAR ESTE PLANO */}
              <TouchableOpacity
                style={[styles.primaryLimeBtn, applying && styles.btnDisabled]}
                onPress={handleApplyPlan}
                disabled={applying}
                activeOpacity={0.9}
              >
                {applying ? (
                  <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
                ) : (
                  <>
                    <Text style={styles.primaryLimeBtnText}>Aplicar este plano</Text>
                    <Ionicons
                      name="arrow-forward"
                      size={18}
                      color={ritmaTheme.colors.textOnLime}
                    />
                  </>
                )}
              </TouchableOpacity>

              {/* LINK VOLTAR PARA EDITAR PREFERÊNCIAS */}
              <TouchableOpacity
                style={styles.editPrefsLink}
                onPress={() => setStep('preferences')}
                disabled={applying}
              >
                <Text style={styles.editPrefsText}>Editar preferências</Text>
              </TouchableOpacity>
            </View>
          )
        )}
      </ScrollView>

      {/* ===================================================================== */}
      {/* MODAL DE SELEÇÃO DE PREFERÊNCIAS                                      */}
      {/* ===================================================================== */}
      <Modal visible={activeModal !== null} transparent animationType="fade">
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setActiveModal(null)}
        >
          <View style={styles.modalSheet} onStartShouldSetResponder={() => true}>
            {activeModal === 'goal' && (
              <>
                <Text style={styles.modalTitle}>Qual é o seu objetivo?</Text>
                {GOAL_OPTIONS.map(item => {
                  const selected = goal === item;
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.optionRow, selected && styles.optionRowSelected]}
                      onPress={() => {
                        setGoal(item);
                        setActiveModal(null);
                      }}
                    >
                      <Text
                        style={[styles.optionText, selected && styles.optionTextSelected]}
                      >
                        {item}
                      </Text>
                      {selected && (
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={ritmaTheme.colors.forest}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </>
            )}

            {activeModal === 'availability' && (
              <>
                <Text style={styles.modalTitle}>Dias por semana</Text>
                <View style={styles.chipsRow}>
                  {DAYS_OPTIONS.map(d => {
                    const selected = daysPerWeek === d;
                    return (
                      <TouchableOpacity
                        key={d}
                        style={[styles.chipBtn, selected && styles.chipBtnActive]}
                        onPress={() => setDaysPerWeek(d)}
                      >
                        <Text
                          style={[styles.chipText, selected && styles.chipTextActive]}
                        >
                          {d} dias
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Text style={[styles.modalTitle, { marginTop: 18 }]}>
                  Duração máxima por treino
                </Text>
                <View style={styles.chipsRow}>
                  {DURATION_OPTIONS.map(min => {
                    const selected = sessionMinutes === min;
                    return (
                      <TouchableOpacity
                        key={min}
                        style={[styles.chipBtn, selected && styles.chipBtnActive]}
                        onPress={() => setSessionMinutes(min)}
                      >
                        <Text
                          style={[styles.chipText, selected && styles.chipTextActive]}
                        >
                          {min} min
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TouchableOpacity
                  style={[styles.primaryLimeBtn, { marginTop: 22 }]}
                  onPress={() => setActiveModal(null)}
                >
                  <Text style={styles.primaryLimeBtnText}>Confirmar</Text>
                  <Ionicons
                    name="checkmark"
                    size={18}
                    color={ritmaTheme.colors.textOnLime}
                  />
                </TouchableOpacity>
              </>
            )}

            {activeModal === 'diet' && (
              <>
                <Text style={styles.modalTitle}>Preferência alimentar</Text>
                {DIET_OPTIONS.map(item => {
                  const selected = dietStyle === item;
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.optionRow, selected && styles.optionRowSelected]}
                      onPress={() => {
                        setDietStyle(item);
                        setActiveModal(null);
                      }}
                    >
                      <Text
                        style={[styles.optionText, selected && styles.optionTextSelected]}
                      >
                        {item}
                      </Text>
                      {selected && (
                        <Ionicons
                          name="checkmark-circle"
                          size={20}
                          color={ritmaTheme.colors.forest}
                        />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ritmaTheme.colors.background,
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

  // HERO CARD VERDE-FLORESTA
  heroCard: {
    backgroundColor: ritmaTheme.colors.forest,
    borderRadius: ritmaTheme.radius.lg,
    padding: 20,
    marginBottom: 22,
    ...ritmaTheme.shadows.forestHero,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  heroSparkBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reviewPill: {
    backgroundColor: ritmaTheme.colors.forestElevated,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: ritmaTheme.radius.pill,
  },
  reviewPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnForestMuted,
    letterSpacing: 0.6,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnForest,
    marginBottom: 6,
  },
  heroSubtitle: {
    fontSize: 13,
    color: ritmaTheme.colors.textOnForestMuted,
    lineHeight: 19,
  },

  // PREFERENCES LIST
  sectionHeaderRow: {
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
  prefCard: {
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
  prefIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  prefTextCol: {
    flex: 1,
  },
  prefLabel: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    marginBottom: 2,
  },
  prefValue: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },

  // NOTES CARD
  notesCard: {
    backgroundColor: ritmaTheme.colors.surfaceTint,
    borderRadius: ritmaTheme.radius.md,
    padding: 16,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginTop: 4,
    marginBottom: 16,
  },
  notesTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 6,
  },
  notesInput: {
    fontSize: 13,
    color: ritmaTheme.colors.textPrimary,
    minHeight: 36,
    paddingVertical: 2,
  },

  // BUTTONS
  primaryLimeBtn: {
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: ritmaTheme.radius.md,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  btnDisabled: {
    opacity: 0.65,
  },
  primaryLimeBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
  },
  footnoteText: {
    fontSize: 12,
    color: ritmaTheme.colors.textMuted,
    textAlign: 'center',
    marginTop: 12,
  },

  // =========================================================================
  // TELA 2: REVISAR SEU PLANO
  // =========================================================================
  notAppliedBanner: {
    backgroundColor: ritmaTheme.colors.surfaceTint,
    borderRadius: ritmaTheme.radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.borderStrong,
    marginBottom: 16,
  },
  notAppliedOverline: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.forest,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  notAppliedTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },

  reviewBlockCard: {
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginBottom: 14,
    ...ritmaTheme.shadows.card,
  },
  reviewBlockOverline: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  reviewBlockTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.4,
  },
  reviewBlockSub: {
    fontSize: 13,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
    marginBottom: 14,
  },
  splitPreviewBox: {
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    borderRadius: ritmaTheme.radius.md,
    padding: 14,
    gap: 6,
  },
  splitPreviewLine: {
    fontSize: 13,
    color: ritmaTheme.colors.textPrimary,
  },
  splitPreviewDay: {
    fontWeight: '800',
    color: ritmaTheme.colors.forest,
  },

  editPrefsLink: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  editPrefsText: {
    fontSize: 14,
    fontWeight: '700',
    color: ritmaTheme.colors.textSecondary,
  },

  // MODAL
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(20, 41, 29, 0.65)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: ritmaTheme.colors.surface,
    borderTopLeftRadius: ritmaTheme.radius.xl,
    borderTopRightRadius: ritmaTheme.radius.xl,
    padding: 24,
    paddingBottom: 34,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 14,
  },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 15,
    borderRadius: ritmaTheme.radius.md,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginBottom: 10,
    backgroundColor: ritmaTheme.colors.background,
  },
  optionRowSelected: {
    backgroundColor: ritmaTheme.colors.surfaceTint,
    borderColor: ritmaTheme.colors.forest,
  },
  optionText: {
    fontSize: 14,
    fontWeight: '600',
    color: ritmaTheme.colors.textPrimary,
  },
  optionTextSelected: {
    fontWeight: '800',
    color: ritmaTheme.colors.forest,
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  chipBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: ritmaTheme.radius.md,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.background,
  },
  chipBtnActive: {
    backgroundColor: ritmaTheme.colors.forest,
    borderColor: ritmaTheme.colors.forest,
  },
  chipText: {
    fontSize: 14,
    fontWeight: '700',
    color: ritmaTheme.colors.textPrimary,
  },
  chipTextActive: {
    color: ritmaTheme.colors.textOnForest,
  },
});