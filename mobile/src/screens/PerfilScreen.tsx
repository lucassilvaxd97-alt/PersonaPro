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

export default function PerfilScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [markedDates, setMarkedDates] = useState({});
  const [userName, setUserName] = useState('Atleta');
  const [userEmail, setUserEmail] = useState('');

  const fetchProfileData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      setUserEmail(user.email || '');

      const { data: profile } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .single();

      if (profile?.full_name) {
        setUserName(profile.full_name);
      } else {
        setUserName(user.email?.split('@')[0] || 'Atleta');
      }

      // Colunas alinhadas ao banco novo: completed_at e user_id
      const { data: logs } = await supabase
        .from('workout_logs')
        .select('completed_at')
        .eq('user_id', user.id);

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

        {/* CARD DE IDENTIFICAÇÃO */}
        <View style={styles.profileCard}>
          <View style={styles.avatarBox}>
            <Ionicons name="person-outline" size={24} color={ritmaTheme.colors.forest} />
          </View>
          <View style={styles.profileInfo}>
            <Text style={styles.userName}>{userName}</Text>
            <Text style={styles.userEmail}>{userEmail}</Text>
          </View>
        </View>

        {/* PREFERÊNCIAS */}
        <Text style={styles.sectionTitle}>Preferências</Text>
        <View style={styles.menuGroup}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('DadosPessoais')}
            activeOpacity={0.8}
          >
            <View style={styles.menuIconBox}>
              <Ionicons name="person-outline" size={18} color={ritmaTheme.colors.textPrimary} />
            </View>
            <View style={styles.menuTextCol}>
              <Text style={styles.menuTitle}>Dados pessoais</Text>
              <Text style={styles.menuSub}>Nome e e-mail</Text>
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
              <Text style={styles.menuTitle}>Objetivos e rotina</Text>
              <Text style={styles.menuSub}>Treino e alimentação com IA</Text>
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

        {/* BOTÃO DE SAIR CORRIGIDO (WEB + MOBILE) */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout} activeOpacity={0.85}>
          <Ionicons name="log-out-outline" size={20} color={ritmaTheme.colors.danger} />
          <Text style={styles.logoutText}>Sair da conta</Text>
        </TouchableOpacity>
      </ScrollView>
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
    paddingBottom: 40,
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
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ritmaTheme.colors.surfaceTint,
    padding: 16,
    borderRadius: ritmaTheme.radius.lg,
    borderWidth: 1,
    borderColor: ritmaTheme.colors.border,
    marginBottom: 24,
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
});