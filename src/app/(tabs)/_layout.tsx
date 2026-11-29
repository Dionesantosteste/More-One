import { Tabs } from 'expo-router/tabs';

import { Icon, type IconName } from '@/components/icon';
import { colors, fonts } from '@/theme';

const TABS: { name: string; title: string; icon: IconName }[] = [
  { name: 'index', title: 'Hoje', icon: 'sun' },
  { name: 'metas', title: 'Metas', icon: 'flag' },
  { name: 'desafios', title: 'Desafios', icon: 'bolt' },
  { name: 'juntos', title: 'Juntos', icon: 'people' },
  { name: 'progresso', title: 'Progresso', icon: 'chart' },
];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.line },
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 11 },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ focused }) => (
              <Icon name={t.icon} color={focused ? colors.ink : colors.muted} fill={focused && t.icon !== 'chart' ? colors.lime : 'none'} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
