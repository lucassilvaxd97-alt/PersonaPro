import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Dimensions,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BarChart } from 'react-native-gifted-charts';
import { useFocusEffect } from '@react-navigation/native';
import Svg, { Path, Circle, Polygon } from 'react-native-svg';
import { supabase } from '../services/supabase';
import { ritmaTheme } from '../theme/ritmaTheme';
import { RitmaAmbientBackground } from '../components/RitmaAmbientBackground';

const SCREEN_WIDTH = Dimensions.get('window').width;

interface FoodItem {
  name: string;
  qty: string;
  kcal?: number;
}

interface MealItem {
  id: string;
  nome: string;
  horario: string;
  totalCalories: number;
  foods: FoodItem[];
  feito: boolean;
  expanded: boolean;
}

interface ShoppingItem {
  id: string;
  item: string;
  check: boolean;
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
      <Svg width="100%" height="100%" viewBox="0 0 340 160" preserveAspectRatio="none">
        <Polygon points="235,0 265,0 185,160 155,160" fill="rgba(255, 255, 255, 0.035)" />
        <Polygon points="285,0 315,0 235,160 205,160" fill="rgba(255, 255, 255, 0.035)" />
        <Polygon points="335,0 365,0 285,160 255,160" fill="rgba(255, 255, 255, 0.03)" />
      </Svg>
    </View>
  );
}

export default function DietaScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [addingWater, setAddingWater] = useState(false);
  const [abaAtiva, setAbaAtiva] = useState<'Refeicoes' | 'Compras' | 'Resumo'>('Refeicoes');

  const [refeicoes, setRefeicoes] = useState<MealItem[]>([]);
  const [metaDiaria, setMetaDiaria] = useState({
    calorias: 2000,
    proteina: 150,
    carbo: 200,
    gordura: 60,
  });
  const [waterMl, setWaterMl] = useState(0);
  const [waterTargetMl, setWaterTargetMl] = useState(2000);
  const [listaCompras, setListaCompras] = useState<ShoppingItem[]>([]);

  const fetchDietAndLogs = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const todayKey = getLocalDateKey();

      // 1. Busca hidratação registrada hoje
      const { data: waterRows } = await supabase
        .from('water_logs')
        .select('amount_ml')
        .eq('user_id', user.id)
        .eq('log_date', todayKey);

      if (waterRows) {
        const totalWater = waterRows.reduce((sum, row) => sum + (row.amount_ml || 0), 0);
        setWaterMl(totalWater);
      }

      // 2. Busca o plano alimentar ativo do aluno
      const { data: activeDiet, error: dietError } = await supabase
        .from('diets')
        .select('id, title, calories_target, protein_g, carbs_g, fats_g, water_ml_target')
        .eq('user_id', user.id)
        .eq('is_active', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (dietError) throw dietError;

      if (!activeDiet) {
        setRefeicoes([]);
        setListaCompras([]);
        return;
      }

      setMetaDiaria({
        calorias: activeDiet.calories_target || 2000,
        proteina: activeDiet.protein_g || 150,
        carbo: activeDiet.carbs_g || 200,
        gordura: activeDiet.fats_g || 60,
      });
      setWaterTargetMl(activeDiet.water_ml_target || 2000);

      // 3. Busca as refeições vinculadas à dieta e o check-in de hoje
      const [{ data: mealsData, error: mealsError }, { data: completedLogs }] = await Promise.all([
        supabase
          .from('diet_meals')
          .select('id, meal_name, time_label, foods, total_calories, order_index')
          .eq('diet_id', activeDiet.id)
          .order('order_index', { ascending: true }),
        supabase
          .from('meal_logs')
          .select('diet_meal_id')
          .eq('user_id', user.id)
          .eq('log_date', todayKey),
      ]);

      if (mealsError) throw mealsError;

      const completedSet = new Set((completedLogs || []).map((l: any) => l.diet_meal_id));
      const itensMercado = new Set<string>();

      const formattedMeals: MealItem[] = (mealsData || []).map((meal: any) => {
        const foodsList: FoodItem[] = Array.isArray(meal.foods) ? meal.foods : [];
        foodsList.forEach(food => {
          if (food?.name) {
            itensMercado.add(food.name.trim());
          }
        });

        return {
          id: meal.id,
          nome: meal.meal_name || 'Refeição',
          horario: meal.time_label || '',
          totalCalories: meal.total_calories || 0,
          foods: foodsList,
          feito: completedSet.has(meal.id),
          expanded: false,
        };
      });

      setRefeicoes(prev => {
        const expandedMap = new Map(prev.map(m => [m.id, m.expanded]));
        return formattedMeals.map(m => ({
          ...m,
          expanded: expandedMap.get(m.id) ?? false,
        }));
      });

      setListaCompras(prev => {
        const checkedMap = new Map(prev.map(i => [i.item, i.check]));
        return Array.from(itensMercado)
          .filter(Boolean)
          .map((item, idx) => ({
            id: `compra_${idx}`,
            item,
            check: checkedMap.get(item) ?? false,
          }));
      });
    } catch (error) {
      console.log('Erro ao carregar dieta:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchDietAndLogs();
    }, [fetchDietAndLogs])
  );

  // --- AÇÕES PERSISTENTES ---
  const toggleRefeicao = async (mealId: string) => {
    const target = refeicoes.find(r => r.id === mealId);
    if (!target) return;

    const nextDone = !target.feito;

    setRefeicoes(prev => {
      const updated = prev.map(item =>
        item.id === mealId ? { ...item, feito: nextDone } : item
      );
      const todasFeitas = updated.length > 0 && updated.every(r => r.feito);

      if (todasFeitas && nextDone && Platform.OS !== 'web') {
        Alert.alert('Meta do dia concluída!', 'Você registrou todas as refeições de hoje.');
      }
      return updated;
    });

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const todayKey = getLocalDateKey();

      if (nextDone) {
        const { error } = await supabase.from('meal_logs').upsert(
          {
            user_id: user.id,
            diet_meal_id: mealId,
            log_date: todayKey,
          },
          { onConflict: 'user_id,diet_meal_id,log_date' }
        );
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('meal_logs')
          .delete()
          .eq('user_id', user.id)
          .eq('diet_meal_id', mealId)
          .eq('log_date', todayKey);
        if (error) throw error;
      }
    } catch (err) {
      console.log('Erro ao salvar check-in da refeição:', err);
      setRefeicoes(prev =>
        prev.map(item => (item.id === mealId ? { ...item, feito: !nextDone } : item))
      );
    }
  };

  const toggleExpandMeal = (id: string) => {
    setRefeicoes(prev =>
      prev.map(item => (item.id === id ? { ...item, expanded: !item.expanded } : item))
    );
  };

  const toggleCompra = (id: string) => {
    setListaCompras(prev =>
      prev.map(item => (item.id === id ? { ...item, check: !item.check } : item))
    );
  };

  const handleAddWater = async () => {
    if (addingWater) return;
    const incrementMl = 250;

    setAddingWater(true);
    setWaterMl(prev => prev + incrementMl);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error('Usuário não autenticado');

      const { error } = await supabase.from('water_logs').insert({
        user_id: user.id,
        log_date: getLocalDateKey(),
        amount_ml: incrementMl,
      });

      if (error) {
        setWaterMl(prev => Math.max(0, prev - incrementMl));
      }
    } finally {
      setAddingWater(false);
    }
  };

  const handleResetWater = async () => {
    const previousWater = waterMl;
    setWaterMl(0);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      const { error } = await supabase
        .from('water_logs')
        .delete()
        .eq('user_id', user.id)
        .eq('log_date', getLocalDateKey());

      if (error) {
        setWaterMl(previousWater);
      }
    } catch {
      setWaterMl(previousWater);
    }
  };

  const mealsDoneCount = refeicoes.filter(r => r.feito).length;
  const waterProgress = Math.min(waterMl / Math.max(waterTargetMl, 1), 1);

  const getMealIcon = (index: number): keyof typeof Ionicons.glyphMap => {
    const icons: (keyof typeof Ionicons.glyphMap)[] = [
      'cafe-outline',
      'restaurant-outline',
      'nutrition-outline',
      'moon-outline',
    ];
    return icons[index % icons.length];
  };

  const formatFoodsSummary = (foods: FoodItem[]) => {
    if (!foods || foods.length === 0) return 'Toque para ver detalhes';
    return foods.map(f => f.name).join(', ');
  };

  const barData = [
    {
      value: metaDiaria.proteina || 1,
      label: 'Proteína',
      frontColor: ritmaTheme.colors.forest,
      topLabelComponent: () => (
        <Text style={styles.chartTopLabel}>{metaDiaria.proteina}g</Text>
      ),
    },
    {
      value: metaDiaria.carbo || 1,
      label: 'Carbo',
      frontColor: ritmaTheme.colors.limeDark,
      topLabelComponent: () => (
        <Text style={styles.chartTopLabel}>{metaDiaria.carbo}g</Text>
      ),
    },
    {
      value: metaDiaria.gordura || 1,
      label: 'Gordura',
      frontColor: '#7A9E87',
      topLabelComponent: () => (
        <Text style={styles.chartTopLabel}>{metaDiaria.gordura}g</Text>
      ),
    },
  ];

  if (loading) {
    return (
      <View style={styles.loadingBox}>
        <RitmaAmbientBackground />
        <ActivityIndicator color={ritmaTheme.colors.forest} size="large" />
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
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* CABEÇALHO */}
        <View style={styles.headerSection}>
          <Text style={styles.overline}>PLANO ALIMENTAR</Text>
          <Text style={styles.headerTitle}>Nutrição</Text>
          <Text style={styles.headerSubtitle}>
            Veja suas refeições e registre o que consumiu.
          </Text>
        </View>

        {/* PÍLULAS DE NAVEGAÇÃO (Refeições | Compras | Resumo) */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabBtn, abaAtiva === 'Refeicoes' && styles.tabBtnActive]}
            onPress={() => setAbaAtiva('Refeicoes')}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, abaAtiva === 'Refeicoes' && styles.tabTextActive]}>
              Refeições
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, abaAtiva === 'Compras' && styles.tabBtnActive]}
            onPress={() => setAbaAtiva('Compras')}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, abaAtiva === 'Compras' && styles.tabTextActive]}>
              Compras
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabBtn, abaAtiva === 'Resumo' && styles.tabBtnActive]}
            onPress={() => setAbaAtiva('Resumo')}
            activeOpacity={0.85}
          >
            <Text style={[styles.tabText, abaAtiva === 'Resumo' && styles.tabTextActive]}>
              Resumo
            </Text>
          </TouchableOpacity>
        </View>

        {/* ================================================================= */}
        {/* ABA 1: REFEIÇÕES                                                  */}
        {/* ================================================================= */}
        {abaAtiva === 'Refeicoes' && (
          <View>
            {/* CARD DE HIDRATAÇÃO */}
            <View style={styles.waterCard}>
              <View style={styles.waterTopRow}>
                <View>
                  <Text style={styles.waterOverline}>HIDRATAÇÃO</Text>
                  <View style={styles.waterValueRow}>
                    <Text style={styles.waterCurrent}>
                      {waterMl.toLocaleString('pt-BR')} ml
                    </Text>
                    <Text style={styles.waterTarget}>
                      {' '}
                      / {waterTargetMl.toLocaleString('pt-BR')} ml
                    </Text>
                  </View>
                </View>

                <View style={styles.waterActionsRow}>
                  {waterMl > 0 && (
                    <TouchableOpacity
                      style={styles.resetWaterBtn}
                      onPress={handleResetWater}
                      activeOpacity={0.8}
                    >
                      <Ionicons
                        name="refresh"
                        size={16}
                        color={ritmaTheme.colors.textSecondary}
                      />
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={[styles.btnAddWater, addingWater && { opacity: 0.6 }]}
                    onPress={handleAddWater}
                    disabled={addingWater}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.textAddWater}>+ 250 ml</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.progressBarBg}>
                <View
                  style={[styles.progressBarFill, { width: `${waterProgress * 100}%` }]}
                />
              </View>
            </View>

            {/* CABEÇALHO DA LISTA DE REFEIÇÕES */}
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Refeições de hoje</Text>
              <Text style={styles.sectionCount}>
                {mealsDoneCount} de {refeicoes.length} registradas
              </Text>
            </View>

            {refeicoes.length === 0 ? (
              <View style={styles.emptyCard}>
                <View style={styles.emptyIconBox}>
                  <Ionicons name="sparkles" size={22} color={ritmaTheme.colors.forest} />
                </View>
                <Text style={styles.emptyTitle}>Nenhum plano alimentar ativo</Text>
                <Text style={styles.emptySubtitle}>
                  Peça ao Personal IA para montar refeições simples alinhadas ao seu objetivo e
                  horários.
                </Text>
                <TouchableOpacity
                  style={styles.emptyCtaBtn}
                  onPress={() => navigation.navigate('IA')}
                  activeOpacity={0.9}
                >
                  <Text style={styles.emptyCtaText}>Gerar dieta com IA</Text>
                  <Ionicons
                    name="arrow-forward"
                    size={18}
                    color={ritmaTheme.colors.textOnLime}
                  />
                </TouchableOpacity>
              </View>
            ) : (
              <>
                {refeicoes.map((ref, idx) => (
                  <View
                    key={ref.id}
                    style={[styles.mealCard, ref.feito && styles.mealCardDone]}
                  >
                    <View style={styles.mealMainRow}>
                      <TouchableOpacity
                        style={styles.mealLeftArea}
                        onPress={() => toggleExpandMeal(ref.id)}
                        activeOpacity={0.8}
                      >
                        <View
                          style={[
                            styles.mealIconBox,
                            ref.feito && styles.mealIconBoxDone,
                          ]}
                        >
                          <Ionicons
                            name={getMealIcon(idx)}
                            size={18}
                            color={
                              ref.feito
                                ? ritmaTheme.colors.lime
                                : ritmaTheme.colors.forest
                            }
                          />
                        </View>

                        <View style={styles.mealTextCol}>
                          <View style={styles.mealTitleRow}>
                            <Text
                              style={[styles.mealTitle, ref.feito && styles.textDone]}
                              numberOfLines={1}
                            >
                              {ref.nome}
                            </Text>
                            {ref.horario ? (
                              <Text style={styles.mealTimePill}>{ref.horario}</Text>
                            ) : null}
                          </View>
                          <Text
                            style={[styles.mealSummary, ref.feito && styles.textDone]}
                            numberOfLines={1}
                          >
                            {formatFoodsSummary(ref.foods)}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.checkButton}
                        onPress={() => toggleRefeicao(ref.id)}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={ref.feito ? 'checkmark-circle' : 'checkmark-outline'}
                          size={24}
                          color={
                            ref.feito
                              ? ritmaTheme.colors.forest
                              : ritmaTheme.colors.textMuted
                          }
                        />
                      </TouchableOpacity>
                    </View>

                    {/* LISTA EXPANDIDA DE ALIMENTOS */}
                    {ref.expanded && ref.foods.length > 0 && (
                      <View style={styles.expandedFoodsBox}>
                        {ref.foods.map((food, fIdx) => (
                          <View key={fIdx} style={styles.foodRow}>
                            <Text style={styles.foodQty}>{food.qty}</Text>
                            <Text style={styles.foodName}>{food.name}</Text>
                            {food.kcal ? (
                              <Text style={styles.foodKcal}>{food.kcal} kcal</Text>
                            ) : null}
                          </View>
                        ))}
                      </View>
                    )}
                  </View>
                ))}

                {/* CARD ATALHO: TROCAR UMA REFEIÇÃO COM IA */}
                <TouchableOpacity
                  style={styles.swapAiCard}
                  onPress={() => navigation.navigate('IA')}
                  activeOpacity={0.88}
                >
                  <View style={styles.swapAiIconBox}>
                    <Ionicons
                      name="sparkles-outline"
                      size={20}
                      color={ritmaTheme.colors.forest}
                    />
                  </View>
                  <View style={styles.swapAiTextCol}>
                    <Text style={styles.swapAiTitle}>Trocar uma refeição</Text>
                    <Text style={styles.swapAiSubtitle}>
                      Peça à IA uma opção prática com o que tem em casa.
                    </Text>
                  </View>
                  <Ionicons
                    name="arrow-forward"
                    size={18}
                    color={ritmaTheme.colors.textPrimary}
                  />
                </TouchableOpacity>
              </>
            )}
          </View>
        )}

        {/* ================================================================= */}
        {/* ABA 2: LISTA DE COMPRAS                                           */}
        {/* ================================================================= */}
        {abaAtiva === 'Compras' && (
          <View>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Lista de compras</Text>
              <Text style={styles.sectionCount}>
                {listaCompras.filter(i => i.check).length} de {listaCompras.length} itens
              </Text>
            </View>

            {listaCompras.length === 0 ? (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyTitle}>Lista vazia</Text>
                <Text style={styles.emptySubtitle}>
                  Assim que sua dieta estiver ativa, os alimentos aparecerão automaticamente
                  aqui.
                </Text>
              </View>
            ) : (
              <View style={styles.shoppingListCard}>
                {listaCompras.map((item, idx) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.shopItem,
                      idx === listaCompras.length - 1 && styles.shopItemLast,
                    ]}
                    onPress={() => toggleCompra(item.id)}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={item.check ? 'checkbox' : 'square-outline'}
                      size={22}
                      color={
                        item.check
                          ? ritmaTheme.colors.forest
                          : ritmaTheme.colors.textMuted
                      }
                    />
                    <Text style={[styles.shopText, item.check && styles.textDone]}>
                      {item.item}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </View>
        )}

        {/* ================================================================= */}
        {/* ABA 3: RESUMO DE MACROS                                           */}
        {/* ================================================================= */}
        {abaAtiva === 'Resumo' && (
          <View>
            <View style={styles.kcalBannerCard}>
              <HeroDiagonalStripes />
              <Text style={styles.kcalBannerOverline}>META DIÁRIA</Text>
              <Text style={styles.kcalBannerValue}>
                {metaDiaria.calorias.toLocaleString('pt-BR')} kcal
              </Text>
              <Text style={styles.kcalBannerSub}>
                Distribuição calculada para o seu plano atual
              </Text>
            </View>

            <View style={styles.detailsGrid}>
              <View style={styles.macroCard}>
                <Text style={styles.macroValue}>{metaDiaria.proteina}g</Text>
                <Text style={styles.macroLabel}>Proteína</Text>
              </View>
              <View style={styles.macroCard}>
                <Text style={styles.macroValue}>{metaDiaria.carbo}g</Text>
                <Text style={styles.macroLabel}>Carboidrato</Text>
              </View>
              <View style={styles.macroCard}>
                <Text style={styles.macroValue}>{metaDiaria.gordura}g</Text>
                <Text style={styles.macroLabel}>Gordura</Text>
              </View>
            </View>

            <View style={styles.chartCard}>
              <Text style={styles.chartTitle}>Proporção de macronutrientes</Text>
              <View style={styles.chartWrapper}>
                <BarChart
                  data={barData}
                  barWidth={48}
                  noOfSections={4}
                  barBorderTopLeftRadius={8}
                  barBorderTopRightRadius={8}
                  yAxisThickness={0}
                  xAxisThickness={1}
                  xAxisColor={ritmaTheme.colors.border}
                  yAxisTextStyle={{ color: ritmaTheme.colors.textMuted, fontSize: 11 }}
                  xAxisLabelTextStyle={{
                    color: ritmaTheme.colors.textPrimary,
                    fontWeight: '700',
                    fontSize: 12,
                    marginTop: 6,
                  }}
                  height={200}
                  width={SCREEN_WIDTH - 96}
                  spacing={38}
                  hideRules
                  isAnimated
                />
              </View>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F6F1',
  },
  loadingBox: {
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

  content: {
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
  headerTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    letterSpacing: -0.7,
  },
  headerSubtitle: {
    fontSize: 14,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },

  // TABS
  tabContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 18,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: ritmaTheme.radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.72)',
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
  },
  tabBtnActive: {
    backgroundColor: ritmaTheme.colors.forest,
    borderColor: ritmaTheme.colors.forest,
  },
  tabText: {
    color: ritmaTheme.colors.textSecondary,
    fontWeight: '700',
    fontSize: 13,
  },
  tabTextActive: {
    color: ritmaTheme.colors.textOnForest,
  },

  // WATER CARD
  waterCard: {
    backgroundColor: 'rgba(232, 239, 229, 0.78)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
    marginBottom: 22,
  },
  waterTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  waterOverline: {
    fontSize: 10,
    fontWeight: '800',
    color: ritmaTheme.colors.textMuted,
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  waterValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  waterCurrent: {
    fontSize: 22,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },
  waterTarget: {
    fontSize: 13,
    fontWeight: '600',
    color: ritmaTheme.colors.textMuted,
  },
  waterActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  resetWaterBtn: {
    width: 34,
    height: 34,
    borderRadius: ritmaTheme.radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnAddWater: {
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: ritmaTheme.radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.08)',
  },
  textAddWater: {
    color: ritmaTheme.colors.forest,
    fontWeight: '800',
    fontSize: 12,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: 'rgba(20, 41, 29, 0.1)',
    borderRadius: ritmaTheme.radius.pill,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: ritmaTheme.colors.forest,
    borderRadius: ritmaTheme.radius.pill,
  },

  // SECTION HEADER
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
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
    color: ritmaTheme.colors.textSecondary,
    lineHeight: 20,
    marginBottom: 18,
  },
  emptyCtaBtn: {
    width: '100%',
    backgroundColor: ritmaTheme.colors.lime,
    borderRadius: 16,
    paddingVertical: 14,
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

  // MEAL CARDS
  mealCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
  },
  mealCardDone: {
    backgroundColor: 'rgba(232, 239, 229, 0.88)',
    borderColor: ritmaTheme.colors.borderStrong,
  },
  mealMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mealLeftArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingRight: 8,
  },
  mealIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(20, 41, 29, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  mealIconBoxDone: {
    backgroundColor: ritmaTheme.colors.forest,
  },
  mealTextCol: {
    flex: 1,
  },
  mealTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  mealTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },
  mealTimePill: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.forest,
    backgroundColor: 'rgba(217, 248, 116, 0.45)',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  mealSummary: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },
  checkButton: {
    padding: 6,
  },
  textDone: {
    textDecorationLine: 'line-through',
    color: ritmaTheme.colors.textMuted,
  },
  expandedFoodsBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(20, 41, 29, 0.08)',
    gap: 8,
  },
  foodRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  foodQty: {
    fontSize: 13,
    fontWeight: '800',
    color: ritmaTheme.colors.forest,
    width: 68,
  },
  foodName: {
    flex: 1,
    fontSize: 13,
    color: ritmaTheme.colors.textPrimary,
  },
  foodKcal: {
    fontSize: 12,
    fontWeight: '600',
    color: ritmaTheme.colors.textMuted,
  },

  // SWAP AI CARD
  swapAiCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(236, 247, 214, 0.88)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
    marginTop: 8,
    gap: 12,
  },
  swapAiIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: ritmaTheme.colors.lime,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swapAiTextCol: {
    flex: 1,
  },
  swapAiTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },
  swapAiSubtitle: {
    fontSize: 12,
    color: ritmaTheme.colors.textSecondary,
    marginTop: 1,
  },

  // SHOPPING LIST
  shoppingListCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderRadius: 20,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
  },
  shopItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(20, 41, 29, 0.06)',
    gap: 12,
  },
  shopItemLast: {
    borderBottomWidth: 0,
  },
  shopText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: ritmaTheme.colors.textPrimary,
  },

  // RESUMO / MACROS
  kcalBannerCard: {
    backgroundColor: ritmaTheme.colors.forest,
    borderRadius: 22,
    padding: 20,
    marginBottom: 14,
    overflow: 'hidden',
    ...ritmaTheme.shadows.forestHero,
  },
  kcalBannerOverline: {
    fontSize: 11,
    fontWeight: '700',
    color: ritmaTheme.colors.textOnForestMuted,
    letterSpacing: 0.8,
  },
  kcalBannerValue: {
    fontSize: 32,
    fontWeight: '800',
    color: ritmaTheme.colors.lime,
    marginTop: 4,
  },
  kcalBannerSub: {
    fontSize: 13,
    color: ritmaTheme.colors.textOnForestMuted,
    marginTop: 2,
  },
  detailsGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  macroCard: {
    flex: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    padding: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
    alignItems: 'center',
  },
  macroValue: {
    fontSize: 20,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
  },
  macroLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: ritmaTheme.colors.textSecondary,
    marginTop: 2,
  },
  chartCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: 'rgba(20, 41, 29, 0.06)',
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: ritmaTheme.colors.textPrimary,
    marginBottom: 16,
  },
  chartWrapper: {
    alignItems: 'center',
  },
  chartTopLabel: {
    color: ritmaTheme.colors.textPrimary,
    fontSize: 12,
    marginBottom: 4,
    fontWeight: '800',
  },
});