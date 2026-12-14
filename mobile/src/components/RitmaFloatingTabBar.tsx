import React, { useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
  LayoutAnimation,
  UIManager,
  Animated,
} from 'react-native';
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ritmaTheme } from '../theme/ritmaTheme';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const TAB_CONFIG: Record<
  string,
  {
    label: string;
    activeIcon: keyof typeof Ionicons.glyphMap;
    inactiveIcon: keyof typeof Ionicons.glyphMap;
  }
> = {
  Hoje: {
    label: 'Hoje',
    activeIcon: 'home',
    inactiveIcon: 'home-outline',
  },
  Treino: {
    label: 'Treino',
    activeIcon: 'barbell',
    inactiveIcon: 'barbell-outline',
  },
  Nutrição: {
    label: 'Nutrição',
    activeIcon: 'restaurant',
    inactiveIcon: 'restaurant-outline',
  },
  Evolução: {
    label: 'Evolução',
    activeIcon: 'trending-up',
    inactiveIcon: 'trending-up-outline',
  },
  IA: {
    label: 'IA',
    activeIcon: 'sparkles',
    inactiveIcon: 'sparkles-outline',
  },
};

interface TabItemProps {
  routeName: string;
  isFocused: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

function FloatingTabItem({ routeName, isFocused, onPress, onLongPress }: TabItemProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const config = TAB_CONFIG[routeName] || {
    label: routeName,
    activeIcon: 'ellipse',
    inactiveIcon: 'ellipse-outline',
  };

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.92,
      useNativeDriver: true,
      speed: 35,
      bounciness: 6,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      speed: 25,
      bounciness: 10,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityState={isFocused ? { selected: true } : {}}
        onPress={onPress}
        onLongPress={onLongPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.9}
        style={[styles.tabPill, isFocused && styles.tabPillActive]}
      >
        <Ionicons
          name={isFocused ? config.activeIcon : config.inactiveIcon}
          size={20}
          color={isFocused ? '#132A1E' : 'rgba(243, 246, 241, 0.72)'}
        />

        {isFocused && (
          <Text style={styles.tabLabelActive} numberOfLines={1}>
            {config.label}
          </Text>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
}

export function RitmaFloatingTabBar({
  state,
  descriptors,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomOffset = Math.max(insets.bottom, 14);

  const renderTabs = () => (
    <View style={styles.innerRow}>
      {state.routes.map((route, index) => {
        const isFocused = state.index === index;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });

          if (!isFocused && !event.defaultPrevented) {
            if (Platform.OS !== 'web') {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
            }

            LayoutAnimation.configureNext({
              duration: 240,
              create: {
                type: LayoutAnimation.Types.easeInEaseOut,
                property: LayoutAnimation.Properties.opacity,
              },
              update: {
                type: LayoutAnimation.Types.spring,
                springDamping: 0.82,
              },
            });

            navigation.navigate(route.name, route.params);
          }
        };

        const onLongPress = () => {
          navigation.emit({
            type: 'tabLongPress',
            target: route.key,
          });
        };

        return (
          <FloatingTabItem
            key={route.key}
            routeName={route.name}
            isFocused={isFocused}
            onPress={onPress}
            onLongPress={onLongPress}
          />
        );
      })}
    </View>
  );

  return (
    <View pointerEvents="box-none" style={[styles.floatingWrapper, { bottom: bottomOffset }]}>
      {Platform.OS === 'web' ? (
        <View style={[styles.glassContainer, styles.webGlassFallback]}>
          <View style={styles.topRimGlow} />
          {renderTabs()}
        </View>
      ) : (
        <BlurView intensity={75} tint="dark" style={styles.glassContainer}>
          <View style={styles.topRimGlow} />
          <View style={styles.glassTintOverlay}>{renderTabs()}</View>
        </BlurView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  floatingWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 50,
  },
  glassContainer: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(217, 248, 116, 0.22)',
    shadowColor: '#0B1911',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 22,
    elevation: 14,
  },
  topRimGlow: {
    position: 'absolute',
    top: 0,
    left: 28,
    right: 28,
    height: 1.5,
    backgroundColor: 'rgba(217, 248, 116, 0.45)',
    zIndex: 2,
  },
  glassTintOverlay: {
    backgroundColor: 'rgba(19, 42, 30, 0.86)',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  webGlassFallback: {
    backgroundColor: 'rgba(19, 42, 30, 0.90)',
    paddingVertical: 8,
    paddingHorizontal: 10,
    // @ts-ignore - suporte a blur no navegador
    backdropFilter: 'blur(18px)',
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    paddingHorizontal: 13,
    borderRadius: 22,
    gap: 6,
  },
  tabPillActive: {
    backgroundColor: ritmaTheme.colors.lime,
    paddingHorizontal: 16,
    shadowColor: '#D9F874',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
  },
  tabLabelActive: {
    fontSize: 13,
    fontWeight: '800',
    color: '#132A1E',
    letterSpacing: -0.2,
  },
});