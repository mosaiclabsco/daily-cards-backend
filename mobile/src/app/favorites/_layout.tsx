import { Stack } from 'expo-router';

import { palette } from '@/components/daily-ui';

export default function FavoritesLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: palette.paper },
      }}
    />
  );
}
