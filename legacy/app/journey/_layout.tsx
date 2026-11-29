import { Stack } from 'expo-router';

import { colors } from '../../constants/theme';

export default function JourneyLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="category/[category]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="[id]" options={{ animation: 'slide_from_right' }} />
      <Stack.Screen name="run/[id]" options={{ animation: 'slide_from_right' }} />
    </Stack>
  );
}
