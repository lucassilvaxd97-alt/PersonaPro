import React, { useEffect } from 'react';
import {
  NavigationContainer,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ritmaTheme } from './src/theme/ritmaTheme';
import { RitmaFloatingTabBar } from './src/components/RitmaFloatingTabBar';
import { supabase } from './src/services/supabase';

// --- TELAS DO ALUNO ---
import SplashScreen from './src/screens/SplashScreen';
import LoginScreen from './src/screens/LoginScreen';
import SignUpScreen from './src/screens/SignUpScreen';
import HomeScreen from './src/screens/HomeScreen';
import TreinoScreen from './src/screens/TreinoScreen';
import DietaScreen from './src/screens/DietaScreen';
import AvatarScreen from './src/screens/AvatarScreen';
import PersonalIAScreen from './src/screens/PersonalIAScreen';
import PerfilScreen from './src/screens/PerfilScreen';
import EditProfileScreen from './src/screens/EditProfileScreen';
import NotificationsScreen from './src/screens/NotificationsScreen';
import DadosPessoaisScreen from './src/screens/DadosPessoaisScreen';
import ResumoTreinoScreen from './src/screens/ResumoTreinoScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
export const navigationRef = createNavigationContainerRef<any>();

// 1. MENU DE 5 ABAS FLUTUANTE (PADRÃO RITMA.)
function TabNavigator() {
  return (
    <Tab.Navigator
      tabBar={props => <RitmaFloatingTabBar {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tab.Screen name="Hoje" component={HomeScreen} />
      <Tab.Screen name="Treino" component={TreinoScreen} />
      <Tab.Screen name="Nutrição" component={DietaScreen} />
      <Tab.Screen name="Evolução" component={AvatarScreen} />
      <Tab.Screen name="IA" component={PersonalIAScreen} />
    </Tab.Navigator>
  );
}

// 2. STACK PRINCIPAL
export default function App() {
  useEffect(() => {
    const syncAndNavigate = async (session: any) => {
      if (!session?.user) return;

      await supabase.from('profiles').upsert(
  {
    id: session.user.id,
    full_name:
      session.user.user_metadata?.full_name ||
      session.user.user_metadata?.name ||
      session.user.email?.split('@')[0] ||
      'Atleta',
  },
  { onConflict: 'id', ignoreDuplicates: true }
);

      if (navigationRef.isReady()) {
        const currentRoute = navigationRef.getCurrentRoute()?.name;
        if (currentRoute === 'Splash' || currentRoute === 'Login' || currentRoute === 'SignUp') {
          navigationRef.reset({
            index: 0,
            routes: [{ name: 'MainTabs' }],
          });
        }
      }
    };

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) syncAndNavigate(session);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) {
        syncAndNavigate(session);
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  return (
    <SafeAreaProvider style={{ flex: 1, backgroundColor: ritmaTheme.colors.background }}>
      <NavigationContainer ref={navigationRef}>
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