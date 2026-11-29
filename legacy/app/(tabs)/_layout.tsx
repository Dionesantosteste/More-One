import { Tabs, router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { View, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ENABLE_JOURNEYS } from '../../constants/featureFlags';
import { colors, shadows } from '../../constants/theme';

function FabButton({ bottom }: { bottom: number }) {
  return (
    <TouchableOpacity
      style={[styles.fab, { bottom }]}
      onPress={() => router.push('/goal/create')}
      activeOpacity={0.9}
      accessibilityLabel="Criar meta"
    >
      <Ionicons name="add" size={28} color={colors.textOnPrimary} />
    </TouchableOpacity>
  );
}

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  // Android edge-to-edge: respeitar a barra de navegação do sistema.
  // iOS mantém os valores fixos atuais.
  const androidBottomInset = Platform.OS === 'android' ? insets.bottom : 0;
  const tabBarHeight = Platform.OS === 'ios' ? 88 : 58 + Math.max(androidBottomInset, 10);
  const tabBarPaddingBottom = Platform.OS === 'ios' ? 28 : Math.max(androidBottomInset, 10);
  const fabBottom = Platform.OS === 'ios' ? 100 : tabBarHeight + 12;

  return (
    <View style={styles.root}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.borderLight,
            borderTopWidth: 1,
            height: tabBarHeight,
            paddingBottom: tabBarPaddingBottom,
            paddingTop: 10,
          },
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textTertiary,
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '600',
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Hoje',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'sunny' : 'sunny-outline'} size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="goals"
          options={{
            title: 'Metas',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'flag' : 'flag-outline'} size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="challenges"
          options={{
            title: 'Desafios',
            href: ENABLE_JOURNEYS ? undefined : null,
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'flash' : 'flash-outline'} size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="progress"
          options={{
            title: 'Progresso',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'trending-up' : 'trending-up-outline'} size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: 'Perfil',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'person' : 'person-outline'} size={size} color={color} />
            ),
          }}
        />
      </Tabs>
      <FabButton bottom={fabBottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  fab: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.soft,
    zIndex: 20,
  },
});
