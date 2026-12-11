import React from 'react';
import { View, Platform, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ritmaTheme } from './src/theme/ritmaTheme';
import PersonalIAScreen from './src/screens/PersonalIAScreen';

// --- TELAS DO ALUNO ---
import SplashScreen from './src/screens/SplashScreen';
import LoginScreen from './src/screens/LoginScreen';
import SignUpScreen from './src/screens/SignUpScreen';
import HomeScreen from './src/screens/HomeScreen';
import TreinoScreen from './src/screens/TreinoScreen';
import DietaScreen from './src/screens/DietaScreen';
import AvatarScreen from './src/screens/AvatarScreen';
import PerfilScreen from './src/screens/PerfilScreen';
import EditProfileScreen from './src/screens/EditProfileScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import DadosPessoaisScreen from './src/screens/DadosPessoaisScreen';
import ResumoTreinoScreen from './src/screens/ResumoTreinoScreen';
// Descomente após criar PersonalIAScreen.tsx (ou aponte temporariamente para HomeScreen se quiser testar já):
// import PersonalIAScreen from './src/screens/PersonalIAScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// 1. MENU DE 5 ABAS (PADRÃO RITMA.)
function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: ritmaTheme.colors.tabBar,
          borderTopColor: ritmaTheme.colors.border,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 88 : 72,
          paddingBottom: Platform.OS === 'ios' ? 28 : 10,
          paddingTop: 8,
          elevation: 8,
          shadowColor: '#14291D',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.04,
          shadowRadius: 8,
        },
        tabBarActiveTintColor: ritmaTheme.colors.textPrimary,
        tabBarInactiveTintColor: ritmaTheme.colors.textSecondary,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
          marginTop: 2,
        },
        tabBarIcon: ({ focused, color }) => {
          let iconName: keyof typeof Ionicons.glyphMap = 'home-outline';

          if (route.name === 'Hoje') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'Treino') {
            iconName = focused ? 'barbell' : 'barbell-outline';
          } else if (route.name === 'Nutrição') {
            iconName = focused ? 'restaurant' : 'restaurant-outline';
          } else if (route.name === 'Evolução') {
            iconName = focused ? 'trending-up' : 'trending-up-outline';
          } else if (route.name === 'IA') {
            iconName = focused ? 'sparkles' : 'sparkles-outline';
          }

          return (
            <View style={[styles.iconPill, focused && styles.iconPillActive]}>
              <Ionicons
                name={iconName}
                size={19}
                color={focused ? ritmaTheme.colors.textOnLime : color}
              />
            </View>
          );
        },
      })}
    >
      <Tab.Screen name="Hoje" component={HomeScreen} />
      <Tab.Screen name="Treino" component={TreinoScreen} />
      <Tab.Screen name="Nutrição" component={DietaScreen} />
      <Tab.Screen name="Evolução" component={AvatarScreen} />
      {/* Enquanto PersonalIAScreen.tsx não for criada, você pode usar HomeScreen como placeholder para não dar erro de import */}
      <Tab.Screen name="IA" component={PersonalIAScreen} />
    </Tab.Navigator>
  );
}

// 2. STACK PRINCIPAL
export default function App() {
  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: ritmaTheme.colors.background }}>
      <NavigationContainer>
        <StatusBar style="dark" backgroundColor={ritmaTheme.colors.background} />

        <Stack.Navigator initialRouteName="Splash" screenOptions={{ headerShown: false }}>
          {/* AUTENTICAÇÃO */}
          <Stack.Screen name="Splash" component={SplashScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="SignUp" component={SignUpScreen} />

          {/* ABAS PRINCIPAIS */}
          <Stack.Screen name="MainTabs" component={TabNavigator} />

          {/* TELAS SECUNDÁRIAS (ACESSADAS PELO TOPO OU CARDS) */}
          <Stack.Screen name="Perfil" component={PerfilScreen} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="DadosPessoais" component={DadosPessoaisScreen} />
          <Stack.Screen name="ResumoTreino" component={ResumoTreinoScreen} />
        </Stack.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  iconPill: {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: ritmaTheme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    backgroundColor: ritmaTheme.colors.lime,
  },
});