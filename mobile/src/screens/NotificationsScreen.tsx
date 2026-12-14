import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Switch,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  StatusBar,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';

interface ReminderPrefs {
  workout_reminder: boolean;
  meals_reminder: boolean;
  water_reminder: boolean;
  ai_plan_unlock: boolean;
}

const DEFAULT_PREFS: ReminderPrefs = {
  workout_reminder: true,
  meals_reminder: true,
  water_reminder: true,
  ai_plan_unlock: true,
};

export default function NotificationsScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [prefs, setPrefs] = useState<ReminderPrefs>(DEFAULT_PREFS);

  const showMessage = (title: string, message: string, onOk?: () => void) => {
    if (Platform.OS === 'web') {
      window.alert(`${title}\n\n${message}`);
      if (onOk) onOk();
    } else {
      Alert.alert(title, message, [{ text: 'OK', onPress: onOk }]);
    }
  };

  const fetchPreferences = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('profiles')
        .select('preferences')
        .eq('id', user.id)
        .maybeSingle();

      if (error) throw error;

      if (data?.preferences && typeof data.preferences === 'object') {
        setPrefs(prev => ({ ...prev, ...data.preferences }));
      }
    } catch (error) {
      console.log('Erro ao carregar lembretes:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchPreferences();
    }, [fetchPreferences])
  );

  const toggleSwitch = (key: keyof ReminderPrefs) => {
    setPrefs(prev => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      const resolvedFullName =
        user.user_metadata?.full_name ||
        (user.email ? user.email.split('@')[0] : 'Atleta');

      const { error } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          full_name: resolvedFullName,
          preferences: prefs,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );

      if (error) throw error;

      showMessage('Preferências salvas', 'Seus lembretes foram atualizados.', () =>
        navigation.goBack()
      );
    } catch (error: any) {
      showMessage('Erro ao salvar', error.message || 'Não foi possível salvar os lembretes.');
    } finally {
      setSaving(false);
    }
  };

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
          <Text style={styles.overline}>ROTINA E AVISOS</Text>
          <Text style={styles.title}>Lembretes</Text>
          <Text style={styles.subtitle}>
            Escolha quais notificações ajudam você a manter a constância.
          </Text>
        </View>

        {/* GRUPO 1: ROTINA DIÁRIA */}
        <Text style={styles.sectionTitle}>Rotina diária</Text>
        <View style={styles.sectionCard}>
          <ReminderRow
            icon="barbell-outline"
            title="Treino do dia"
            desc="Aviso para iniciar sua ficha programada e manter sua sequência."
            value={prefs.workout_reminder}
            onValueChange={() => toggleSwitch('workout_reminder')}
          />

          <View style={styles.divider} />

          <ReminderRow
            icon="restaurant-outline"
            title="Refeições e macros"
            desc="Lembretes nos horários das suas refeições planejadas."
            value={prefs.meals_reminder}
            onValueChange={() => toggleSwitch('meals_reminder')}
          />

          <View style={styles.divider} />

          <ReminderRow
            icon="water-outline"
            title="Meta de hidratação"
            desc="Alertas ao longo do dia para bater sua meta diária de água."
            value={prefs.water_reminder}
            onValueChange={() => toggleSwitch('water_reminder')}
            isLast
          />
        </View>

        {/* GRUPO 2: INTELIGÊNCIA ARTIFICIAL */}
        <Text style={styles.sectionTitle}>Acompanhamento IA</Text>
        <View style={styles.sectionCard}>
          <ReminderRow
            icon="sparkles-outline"
            title="Liberação do Personal IA"
            desc="Avise quando completar 7 dias e o chat liberar para revisar seu plano."
            value={prefs.ai_plan_unlock}
            onValueChange={() => toggleSwitch('ai_plan_unlock')}
            highlightIcon
            isLast
          />
        </View>

        <Text style={styles.infoText}>
          Suas preferências ficam sincronizadas com a sua conta no ritma.
        </Text>

        <TouchableOpacity
          style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.9}
        >
          {saving ? (
            <ActivityIndicator color={ritmaTheme.colors.textOnLime} />
          ) : (
            <>
              <Text style={styles.saveBtnText}>Salvar preferências</Text>
              <Ionicons name="checkmark" size={18} color={ritmaTheme.colors.textOnLime} />
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

interface ReminderRowProps {
  icon: any;
  title: string;
  desc: string;
  value: boolean;
  onValueChange: () => void;
  highlightIcon?: boolean;
  isLast?: boolean;
}

const ReminderRow = ({
  icon,
  title,
  desc,
  value,
  onValueChange,
  highlightIcon = false,
  isLast = false,
}: ReminderRowProps) => (
  <View style={[styles.itemContainer, isLast && styles.itemLast]}>
    <View style={styles.itemLeft}>
      <View style={[styles.iconBox, highlightIcon && styles.iconBoxHighlight]}>
        <Ionicons
          name={icon}
          size={18}
          color={highlightIcon ? ritmaTheme.colors.forest : ritmaTheme.colors.textPrimary}
        />
      </View>
      <View style={styles.itemTextCol}>
        <Text style={styles.itemTitle}>{title}</Text>
        <Text style={styles.itemDesc}>{desc}</Text>
      </View>
    </View>
    <Switch
      trackColor={{
        false: ritmaTheme.colors.borderStrong,
        true: ritmaTheme.colors.forest,
      }}
      thumbColor={value ? ritmaTheme.colors.lime : ritmaTheme.colors.surface}
      ios_backgroundColor={ritmaTheme.colors.borderStrong}
      onValueChange={onValueChange}
      value={value}
    />
  </View>
);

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
    marginBottom: 22,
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
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 10,
  },
  sectionCard: {
    backgroundColor: ritmaTheme.colors.surface,
    borderRadius: ritmaTheme.radius.lg,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginBottom: 22,
    overflow: 'hidden',
    ...ritmaTheme.shadows.card,
  },
  divider: {
    height: 1,
    backgroundColor: ritmaTheme.colors.border,
    marginLeft: 64,
  },
  itemContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 15,
    gap: 12,
  },
  itemLast: {
    borderBottomWidth: 0,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: ritmaTheme.colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconBoxHighlight: {
    backgroundColor: ritmaTheme.colors.lime,
  },
  itemTextCol: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 2,
  },
  itemDesc: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    lineHeight: 16,
  },
  infoText: {
    fontSize: 12,
    color: ritmaTheme.colors.textMuted,
    textAlign: 'center',
    marginBottom: 18,
  },
  saveBtn: {
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: ritmaTheme.radius.md,
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.65,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textOnLime,
  },
});