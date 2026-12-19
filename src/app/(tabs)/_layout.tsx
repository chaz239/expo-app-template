import { Redirect, Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { hasSupabase } from '@/constants/config';
import { content } from '@/constants/content';
import { colors } from '@/constants/theme';
import { useSession } from '@/features/auth/hooks/use-session';
import { useOrganization } from '@/features/club/hooks/use-club';

export default function TabsLayout() {
  const { isSignedIn, isLoading: sessionLoading } = useSession();
  const { organization, isLoading: organizationLoading } = useOrganization();

  if ((hasSupabase && sessionLoading) || organizationLoading) {
    return <View style={styles.gate} />;
  }

  if (hasSupabase && !isSignedIn) {
    return <Redirect href="/sign-in" />;
  }

  if (!organization) {
    return <Redirect href="/club-setup" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.fairway,
        tabBarInactiveTintColor: colors.disabledFill,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.hairline,
        },
      }}
    >
      <Tabs.Screen
        name="events"
        options={{
          title: content.tabs.events,
          tabBarIcon: ({ color, size }) => <Icon name="flag.fill" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="players"
        options={{
          title: content.tabs.players,
          tabBarIcon: ({ color, size }) => <Icon name="person.2.fill" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="courses"
        options={{
          title: content.tabs.courses,
          tabBarIcon: ({ color, size }) => <Icon name="map.fill" size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: content.tabs.settings,
          tabBarIcon: ({ color, size }) => <Icon name="gearshape.fill" size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  gate: {
    flex: 1,
    backgroundColor: colors.white,
  },
});
