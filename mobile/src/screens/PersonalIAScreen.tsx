import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  Platform,
  StatusBar,
  KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Path, Circle, Polygon } from 'react-native-svg';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';
import { RitmaAmbientBackground } from '../components/RitmaAmbientBackground';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  structured_plan?: any | null;
}

function RitmaHeaderLogo() {
  return (
    <Svg width={36} height={36} viewBox="0 0 116 116" fill="none">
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

/**
 * Renderiza **negrito** e listas com marcadores visuais limpos dentro do balão do chat
 */
function FormattedChatText({ text, isUser }: { text: string; isUser: boolean }) {
  const lines = text.split('\n');

  const renderInlineBold = (lineText: string) => {
    const parts = lineText.split(/(\*\*.*?\*\*)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <Text
            key={idx}
            style={isUser ? styles.userTextBold : styles.assistantTextBold}
          >
            {part.slice(2, -2)}
          </Text>
        );
      }
      return <Text key={idx}>{part}</Text>;
    });
  };

  return (
    <View style={styles.formattedTextContainer}>
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <View key={index} style={styles.paragraphSpacer} />;
        }

        const bulletMatch = trimmed.match(/^([-*•]|\d+\.)\s+(.*)$/);
        if (bulletMatch) {
          const marker = bulletMatch[1];
          const body = bulletMatch[2];
          const isNumbered = /^\d+\./.test(marker);

          return (
            <View key={index} style={styles.bulletRow}>
              {isNumbered ? (
                <Text
                  style={[
                    styles.bulletNumber,
                    isUser && { color: ritmaTheme.colors.lime },
                  ]}
                >
                  {marker}
                </Text>
              ) : (
                <View
                  style={[
                    styles.bulletDot,
                    isUser && { backgroundColor: ritmaTheme.colors.lime },
                  ]}
                />
              )}
              <Text style={[isUser ? styles.userText : styles.assistantText, styles.flex]}>
                {renderInlineBold(body)}
              </Text>
            </View>
          );
        }

        return (
          <Text key={index} style={isUser ? styles.userText : styles.assistantText}>
            {renderInlineBold(line)}
          </Text>
        );
      })}
    </View>
  );
}

const QUICK_SUGGESTIONS: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { label: 'Quero ganhar massa muscular', icon: 'barbell-outline' },
  { label: 'Meu foco é emagrecimento', icon: 'flame-outline' },
  { label: 'Treino 4x na semana, 60 min', icon: 'calendar-outline' },
  { label: 'Pode gerar meu plano completo', icon: 'sparkles-outline' },
];

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

export default function PersonalIAScreen({ navigation }: any) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [applyingPlanId, setApplyingPlanId] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);

  const [lockInfo, setLockInfo] = useState<{
    isLocked: boolean;
    unlockDateLabel: string;
    daysRemaining: number;
  }>({
    isLocked: false,
    unlockDateLabel: '',
    daysRemaining: 0,
  });

  const scrollViewRef = useRef<ScrollView>(null);

  const showMessage = (title: string, message: string, onOk?: () => void) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, message, [{ text: 'OK', onPress: onOk }]);
    }
  };

  const evaluateCooldown = (lastPlanIso?: string | null) => {
    if (!lastPlanIso) {
      setLockInfo({ isLocked: false, unlockDateLabel: '', daysRemaining: 0 });
      return;
    }

    const lastMs = new Date(lastPlanIso).getTime();
    const unlockMs = lastMs + SEVEN_DAYS_MS;
    const nowMs = Date.now();

    if (nowMs < unlockMs) {
      const unlockDate = new Date(unlockMs);
      const formatted = unlockDate.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
      });
      const daysLeft = Math.max(1, Math.ceil((unlockMs - nowMs) / (24 * 60 * 60 * 1000)));
      setLockInfo({
        isLocked: true,
        unlockDateLabel: formatted,
        daysRemaining: daysLeft,
      });
    } else {
      setLockInfo({ isLocked: false, unlockDateLabel: '', daysRemaining: 0 });
    }
  };

  const loadChatAndProfile = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const [{ data: profile }, { data: history }] = await Promise.all([
        supabase
          .from('profiles')
          .select(
            'full_name, goal, weight_kg, height_cm, age, gender, weekly_frequency, experience_level, diet_restrictions, physical_limitations, last_plan_generated_at'
          )
          .eq('id', user.id)
          .maybeSingle(),
        supabase
          .from('ai_chat_messages')
          .select('id, role, content, structured_plan')
          .eq('user_id', user.id)
          .order('created_at', { ascending: true })
          .limit(30),
      ]);

      setUserProfile(profile);
      evaluateCooldown(profile?.last_plan_generated_at);

      if (history && history.length > 0) {
        setMessages(history as ChatMessage[]);
      } else {
        const firstName = profile?.full_name ? profile.full_name.split(' ')[0] : 'Atleta';
        const hasMetrics = profile?.weight_kg && profile?.height_cm;

        const welcomeText = hasMetrics
          ? `Olá, **${firstName}**! Já vi que você tem **${profile.height_cm} cm** e **${profile.weight_kg} kg**.\n\nQual é o seu objetivo atual, quantos dias na semana pretende treinar e você possui alguma restrição física ou lesão?`
          : `Olá, **${firstName}**! Sou seu Personal e Nutricionista do **ritma.** ⚡\n\nPara montar um treino e uma dieta sob medida, me conta:\n- Qual é o seu **principal objetivo** hoje (hipertrofia, emagrecimento, força)?\n- Quais são sua **idade, peso e altura**?\n- Tem alguma **lesão ou limitação física**?`;

        setMessages([
          {
            id: 'welcome-msg',
            role: 'assistant',
            content: welcomeText,
          },
        ]);
      }
    } catch (error) {
      console.log('Erro ao carregar chat IA:', error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadChatAndProfile();
    }, [loadChatAndProfile])
  );

  const handleSendMessage = async (customText?: string) => {
    if (lockInfo.isLocked) return;

    const textToSend = (customText ?? inputText).trim();
    if (!textToSend || sending) return;

    setInputText('');
    setSending(true);

    const tempUserMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: textToSend,
    };

    const updatedHistory = [...messages, tempUserMsg];
    setMessages(updatedHistory);

    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      await supabase.from('ai_chat_messages').insert({
        user_id: user.id,
        role: 'user',
        content: textToSend,
      });

      const { data, error } = await supabase.functions.invoke('hyper-task', {
        body: {
          messages: updatedHistory.slice(-12).map(m => ({
            role: m.role,
            content: m.content,
          })),
          profile: userProfile,
        },
      });

      if (error) {
        let serverDetail = error.message;
        try {
          if (error.context && typeof error.context.json === 'function') {
            const errJson = await error.context.json();
            if (errJson?.error) serverDetail = errJson.error;
          }
        } catch {}
        throw new Error(serverDetail);
      }

      const assistantReply = data?.reply || 'Não consegui responder agora. Tente novamente.';
      const structuredPlan = data?.structured_plan || null;

      const { data: savedAssistantMsg } = await supabase
        .from('ai_chat_messages')
        .insert({
          user_id: user.id,
          role: 'assistant',
          content: assistantReply,
          structured_plan: structuredPlan,
        })
        .select('id, role, content, structured_plan')
        .single();

      setMessages(prev => [
        ...prev,
        savedAssistantMsg || {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: assistantReply,
          structured_plan: structuredPlan,
        },
      ]);
    } catch (err: any) {
      console.error('Erro na Edge Function:', err);
      setMessages(prev => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: `Ops! Não consegui processar sua mensagem (${err?.message || 'Erro de conexão'}). Verifique se o segredo **GEMINI_API_KEY** está configurado no Supabase.`,
        },
      ]);
    } finally {
      setSending(false);
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 150);
    }
  };

  const handleClearChat = async () => {
    if (lockInfo.isLocked) {
      showMessage(
        'Plano em adaptação',
        `Você já gerou seu plano recentemente. O chat será liberado novamente em ${lockInfo.unlockDateLabel} (após 7 dias) para novas atualizações.`
      );
      return;
    }

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from('ai_chat_messages').delete().eq('user_id', user.id);
      setMessages([
        {
          id: `reset-${Date.now()}`,
          role: 'assistant',
          content:
            'Conversa reiniciada! Me diga seu **objetivo**, **peso**, **altura** e **quantos dias** quer treinar para montarmos seu novo plano.',
        },
      ]);
    } catch (error) {
      console.log('Erro ao limpar chat:', error);
    }
  };

  const handleApplyPlan = async (msgId: string, plan: any) => {
    if (!plan || applyingPlanId) return;
    setApplyingPlanId(msgId);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      const nowIso = new Date().toISOString();

      const resolvedFullName =
        userProfile?.full_name ||
        user.user_metadata?.full_name ||
        (user.email ? user.email.split('@')[0] : 'Atleta');

      const { error: profileErr } = await supabase
        .from('profiles')
        .upsert(
          {
            id: user.id,
            full_name: resolvedFullName,
            ...(plan.profile_update || {}),
            last_plan_generated_at: nowIso,
            updated_at: nowIso,
          },
          { onConflict: 'id' }
        );

      if (profileErr) throw profileErr;

      if (Array.isArray(plan.workouts) && plan.workouts.length > 0) {
        await supabase
          .from('workouts')
          .update({ is_active: false })
          .eq('user_id', user.id)
          .eq('is_active', true);

        for (let i = 0; i < plan.workouts.length; i++) {
          const w = plan.workouts[i];
          const { data: insertedWorkout, error: wErr } = await supabase
            .from('workouts')
            .insert({
              user_id: user.id,
              title: w.title,
              focus_muscle: w.focus_muscle || 'Geral',
              estimated_minutes: w.estimated_minutes || 50,
              order_index: i,
              is_active: true,
              generated_by_ai: true,
            })
            .select('id')
            .single();

          if (wErr) throw wErr;

          if (insertedWorkout && Array.isArray(w.exercises) && w.exercises.length > 0) {
            const exRows = w.exercises.map((ex: any, exIdx: number) => ({
              workout_id: insertedWorkout.id,
              exercise_name: ex.exercise_name,
              muscle_group: ex.muscle_group || 'Geral',
              sets: ex.sets || 3,
              reps: ex.reps || '10-12',
              rest_seconds: ex.rest_seconds || 60,
              notes: ex.notes || null,
              order_index: exIdx,
            }));

            const { error: exErr } = await supabase.from('workout_exercises').insert(exRows);
            if (exErr) throw exErr;
          }
        }
      }

      if (plan.diet) {
        await supabase
          .from('diets')
          .update({ is_active: false })
          .eq('user_id', user.id)
          .eq('is_active', true);

        const { data: insertedDiet, error: dErr } = await supabase
          .from('diets')
          .insert({
            user_id: user.id,
            title: plan.diet.title || 'Plano Personalizado IA',
            calories_target: plan.diet.calories_target || 2000,
            protein_g: plan.diet.protein_g || 150,
            carbs_g: plan.diet.carbs_g || 200,
            fats_g: plan.diet.fats_g || 60,
            water_ml_target: plan.diet.water_ml_target || 2000,
            is_active: true,
          })
          .select('id')
          .single();

        if (dErr) throw dErr;

        if (insertedDiet && Array.isArray(plan.diet.meals) && plan.diet.meals.length > 0) {
          const mealRows = plan.diet.meals.map((m: any, mIdx: number) => ({
            diet_id: insertedDiet.id,
            meal_name: m.meal_name,
            time_label: m.time_label || '',
            foods: Array.isArray(m.foods) ? m.foods : [],
            total_calories: m.total_calories || 0,
            order_index: mIdx,
          }));

          const { error: mErr } = await supabase.from('diet_meals').insert(mealRows);
          if (mErr) throw mErr;
        }
      }

      setUserProfile((prev: any) => ({
        ...(prev || {}),
        ...(plan.profile_update || {}),
        last_plan_generated_at: nowIso,
      }));
      evaluateCooldown(nowIso);

      const unlockDateStr = new Date(Date.now() + SEVEN_DAYS_MS).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
      });

      await supabase.from('ai_chat_messages').insert({
        user_id: user.id,
        role: 'assistant',
        content: `Plano aplicado com sucesso! ⚡ Siga essa rotina pelos próximos **7 dias** para o seu corpo responder bem. O chat será liberado novamente em **${unlockDateStr}** caso precise ajustar algo.`,
      });

      showMessage(
        'Plano ativado!',
        `Seu treino e dieta já estão ativos. O chat ficará bloqueado até ${unlockDateStr} (7 dias) para você focar na execução do plano.`,
        () => navigation.navigate('Hoje')
      );
    } catch (error: any) {
      console.error('Erro ao aplicar plano da IA:', error);
      showMessage('Erro ao aplicar', error.message || 'Não foi possível salvar o plano.');
    } finally {
      setApplyingPlanId(null);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar barStyle="dark-content" backgroundColor="#F3F6F1" />
      <RitmaAmbientBackground />

      {/* TOP BAR */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <RitmaHeaderLogo />
          <View>
            <View style={styles.titleBadgeRow}>
              <Text style={styles.brandText}>Personal IA</Text>
              <View style={styles.onlinePill}>
                <View style={styles.onlineDot} />
                <Text style={styles.onlineText}>ONLINE</Text>
              </View>
            </View>
            <Text style={styles.brandSub}>Treino e nutrição sob medida</Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.resetChatBtn}
          onPress={handleClearChat}
          activeOpacity={0.85}
        >
          <Ionicons
            name={lockInfo.isLocked ? 'lock-closed-outline' : 'refresh-outline'}
            size={18}
            color={ritmaTheme.colors.forest}
          />
        </TouchableOpacity>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={styles.chatScrollContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.map(msg => {
            const isUser = msg.role === 'user';
            return (
              <View key={msg.id} style={styles.messageWrapper}>
                <View
                  style={[
                    styles.bubble,
                    isUser ? styles.userBubble : styles.assistantBubble,
                  ]}
                >
                  {!isUser && (
                    <View style={styles.aiHeaderRow}>
                      <View style={styles.aiAvatarBadge}>
                        <Ionicons name="sparkles" size={11} color={ritmaTheme.colors.forest} />
                      </View>
                      <Text style={styles.aiTagText}>RITMA COACH</Text>
                    </View>
                  )}

                  <FormattedChatText text={msg.content} isUser={isUser} />
                </View>

                {msg.structured_plan?.ready && (
                  <View style={styles.planCard}>
                    <HeroDiagonalStripes />

                    <View style={styles.planCardHeader}>
                      <View style={styles.planTagPill}>
                        <Ionicons name="checkmark-done" size={12} color={ritmaTheme.colors.lime} />
                        <Text style={styles.planCardOverline}>PLANO PRONTO PARA ATIVAR</Text>
                      </View>
                      <Text style={styles.planCardTitle}>
                        {msg.structured_plan.summaryTitle || 'Novo Plano Personalizado'}
                      </Text>
                    </View>

                    {Array.isArray(msg.structured_plan.workouts) && (
                      <View style={styles.planDetailCard}>
                        <View style={styles.planDetailIcon}>
                          <Ionicons name="barbell-outline" size={16} color={ritmaTheme.colors.lime} />
                        </View>
                        <Text style={styles.planDetailText}>
                          <Text style={styles.planDetailStrong}>
                            {msg.structured_plan.workouts.length} fichas de treino:{' '}
                          </Text>
                          {msg.structured_plan.workouts.map((w: any) => w.title).join(' • ')}
                        </Text>
                      </View>
                    )}

                    {msg.structured_plan.diet && (
                      <View style={styles.planDetailCard}>
                        <View style={styles.planDetailIcon}>
                          <Ionicons
                            name="restaurant-outline"
                            size={16}
                            color={ritmaTheme.colors.lime}
                          />
                        </View>
                        <Text style={styles.planDetailText}>
                          <Text style={styles.planDetailStrong}>
                            {msg.structured_plan.diet.calories_target} kcal/dia:{' '}
                          </Text>
                          {msg.structured_plan.diet.protein_g}g prot •{' '}
                          {msg.structured_plan.diet.carbs_g}g carb •{' '}
                          {msg.structured_plan.diet.fats_g}g gord
                        </Text>
                      </View>
                    )}

                    <TouchableOpacity
                      style={styles.applyPlanBtn}
                      onPress={() => handleApplyPlan(msg.id, msg.structured_plan)}
                      disabled={applyingPlanId === msg.id}
                      activeOpacity={0.9}
                    >
                      {applyingPlanId === msg.id ? (
                        <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
                      ) : (
                        <>
                          <Text style={styles.applyPlanBtnText}>Aplicar este plano no app</Text>
                          <Ionicons
                            name="arrow-forward"
                            size={18}
                            color={ritmaTheme.colors.textOnLime}
                          />
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            );
          })}

          {sending && (
            <View style={[styles.bubble, styles.assistantBubble, styles.typingBubble]}>
              <View style={styles.aiAvatarBadge}>
                <ActivityIndicator size="small" color={ritmaTheme.colors.forest} />
              </View>
              <Text style={styles.typingText}>Montando resposta personalizada...</Text>
            </View>
          )}
        </ScrollView>

        {lockInfo.isLocked ? (
          <View style={styles.lockedFooterWrapper}>
            <View style={styles.lockedBanner}>
              <View style={styles.lockedIconBox}>
                <Ionicons name="lock-closed" size={18} color={ritmaTheme.colors.lime} />
              </View>
              <View style={styles.lockedTextCol}>
                <Text style={styles.lockedTitle}>
                  Plano ativo • Libera em {lockInfo.unlockDateLabel}
                </Text>
                <Text style={styles.lockedSub}>
                  Faltam {lockInfo.daysRemaining}{' '}
                  {lockInfo.daysRemaining === 1 ? 'dia' : 'dias'} para liberar novas atualizações
                  no chat.
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.activeFooterWrapper}>
            <View style={styles.quickChipsContainer}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickChipsScroll}
              >
                {QUICK_SUGGESTIONS.map((chip, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.quickChip}
                    onPress={() => handleSendMessage(chip.label)}
                    disabled={sending}
                    activeOpacity={0.8}
                  >
                    <Ionicons name={chip.icon} size={14} color={ritmaTheme.colors.forest} />
                    <Text style={styles.quickChipText}>{chip.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            <View style={styles.inputBar}>
              <TextInput
                style={styles.textInput}
                placeholder="Ex.: Tenho 27 anos, 1,78m, 82kg e quero hipertrofia..."
                placeholderTextColor={ritmaTheme.colors.textMuted}
                value={inputText}
                onChangeText={setInputText}
                multiline
                maxLength={500}
              />
              <TouchableOpacity
                style={[
                  styles.sendBtn,
                  (!inputText.trim() || sending) && styles.sendBtnDisabled,
                ]}
                onPress={() => handleSendMessage()}
                disabled={!inputText.trim() || sending}
                activeOpacity={0.85}
              >
                <Ionicons name="arrow-up" size={20} color={ritmaTheme.colors.textOnLime} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: '#F3F6F1',
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: ritmaTheme.spacing.lg,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(20, 41, 29, 0.06)',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  titleBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandText: {
    fontSize: 19,
    fontWeight: '900',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.5,
  },
  onlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(217, 248, 116, 0.65)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: ritmaTheme.radius.pill,
  },
  onlineDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ritmaTheme.colors.forest,
  },
  onlineText: {
    fontSize: 9,
    fontWeight: '800',
    color: ritmaTheme.colors.forest,
    letterSpacing: 0.5,
  },
  brandSub: {
    fontSize: 12,
    fontWeight: '600',
    color: ritmaTheme.colors.textSecondary,
    marginTop: 1,
  },
  resetChatBtn: {
    width: 40,
    height: 40,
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
  chatScrollContent: {
    paddingHorizontal: ritmaTheme.spacing.lg,
    paddingTop: 16,
    paddingBottom: 24,
    gap: 14,
  },
  messageWrapper: {
    width: '100%',
  },
  bubble: {
    maxWidth: '88%',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: ritmaTheme.colors.forest,
    borderBottomRightRadius: 6,
    shadowColor: '#132A1E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 3,
  },
  assistantBubble: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.08)',
    borderBottomLeftRadius: 6,
    shadowColor: '#14291D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  aiHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  aiAvatarBadge: {
    width: 20,
    height: 20,
    borderRadius: 7,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
  },
  aiTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.forest,
    letterSpacing: 0.7,
  },

  // FORMATAÇÃO RICA DE TEXTO DO CHAT
  formattedTextContainer: {
    gap: 4,
  },
  paragraphSpacer: {
    height: 6,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingLeft: 2,
    marginVertical: 2,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: ritmaTheme.colors.forest,
    marginTop: 8,
  },
  bulletNumber: {
    fontSize: 14,
    fontWeight: '800',
    color: ritmaTheme.colors.forest,
    lineHeight: 22,
  },
  userText: {
    fontSize: 15,
    fontWeight: '500',
    color: ritmaTheme.colors.textOnForest,
    lineHeight: 22,
    letterSpacing: -0.1,
  },
  userTextBold: {
    fontWeight: '800',
    color: ritmaTheme.colors.lime,
  },
  assistantText: {
    fontSize: 15,
    fontWeight: '500',
    color: ritmaTheme.colors.textPrimary,
    lineHeight: 22,
    letterSpacing: -0.1,
  },
  assistantTextBold: {
    fontWeight: '800',
    color: ritmaTheme.colors.forest,
  },

  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  typingText: {
    fontSize: 13,
    color: ritmaTheme.colors.textSecondary,
    fontWeight: '700',
  },

  // CARD DE PLANO PRONTO
  planCard: {
    marginTop: 12,
    backgroundColor: ritmaTheme.colors.forest,
    borderRadius: 22,
    padding: 18,
    overflow: 'hidden',
    ...ritmaTheme.shadows.forestHero,
  },
  planCardHeader: {
    marginBottom: 14,
  },
  planTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 4,
  },
  planCardOverline: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.lime,
    letterSpacing: 0.8,
  },
  planCardTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnForest,
    letterSpacing: -0.4,
  },
  planDetailCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 14,
    padding: 10,
    gap: 10,
    marginBottom: 8,
  },
  planDetailIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(217, 248, 116, 0.14)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  planDetailText: {
    flex: 1,
    fontSize: 13,
    color: ritmaTheme.colors.textOnForestMuted,
    lineHeight: 18,
  },
  planDetailStrong: {
    fontWeight: '800',
    color: ritmaTheme.colors.textOnForest,
  },
  applyPlanBtn: {
    marginTop: 8,
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 18,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  applyPlanBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
  },

  // FOOTER E INPUT
  activeFooterWrapper: {
    backgroundColor: 'transparent',
    paddingBottom: 96,
  },
  lockedFooterWrapper: {
    paddingHorizontal: ritmaTheme.spacing.lg,
    paddingTop: 8,
    paddingBottom: 98,
    backgroundColor: 'transparent',
  },
  lockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.forest,
    borderRadius: 20,
    padding: 14,
    gap: 12,
  },
  lockedIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: ritmaTheme.colors.forestElevated,
    justifyContent: 'center',
    alignItems: 'center',
  },
  lockedTextCol: {
    flex: 1,
  },
  lockedTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnForest,
  },
  lockedSub: {
    fontSize: 12,
    color: ritmaTheme.colors.textOnForestMuted,
    marginTop: 2,
    lineHeight: 16,
  },
  quickChipsContainer: {
    paddingVertical: 8,
  },
  quickChipsScroll: {
    paddingHorizontal: ritmaTheme.spacing.lg,
    gap: 8,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(232, 239, 229, 0.90)',
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.08)',
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: ritmaTheme.radius.pill,
  },
  quickChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: ritmaTheme.colors.forest,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: ritmaTheme.spacing.lg,
    paddingTop: 4,
    gap: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 46,
    maxHeight: 110,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.12)',
    borderRadius: 23,
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 12,
    fontSize: 14,
    fontWeight: '500',
    color: ritmaTheme.colors.textPrimary,
    shadowColor: '#14291D',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sendBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#14291D',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  sendBtnDisabled: {
    opacity: 0.45,
  },
});