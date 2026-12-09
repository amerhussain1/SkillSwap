import React from 'react';
import { View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from '../components/Icon';
import type { MainStackParamList, MainTabParamList } from './types';
import { HomeScreen } from '../screens/HomeScreen';
import { SearchScreen } from '../screens/SearchScreen';
import { RequestsScreen } from '../screens/RequestsScreen';
import { ConnectionsScreen } from '../screens/ConnectionsScreen';
import { DashboardScreen } from '../screens/DashboardScreen';
import { MatchDetailScreen } from '../screens/MatchDetailScreen';
import { ConnectionDetailScreen } from '../screens/ConnectionDetailScreen';
import { EditProfileScreen } from '../screens/EditProfileScreen';
import { ManageSkillsScreen } from '../screens/ManageSkillsScreen';
import { NotificationsScreen } from '../screens/NotificationsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { useUnreadNotifications } from '../hooks/useNotifications';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<MainStackParamList>();

const TAB_ICONS: Record<keyof MainTabParamList, IconName> = {
  Home: 'home',
  Search: 'search',
  Requests: 'inbox',
  Connections: 'users',
  Dashboard: 'user',
};

function MainTabs() {
  const { colors, layout, shadow } = useTheme();
  const insets = useSafeAreaInsets();
  const unread = useUnreadNotifications();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ color, focused }) => (
          <View
            style={{
              minWidth: 52,
              height: 30,
              borderRadius: 999,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: focused ? colors.primarySoft : 'transparent',
              paddingHorizontal: 12,
            }}
          >
            <Icon name={TAB_ICONS[route.name]} size={22} color={color} />
          </View>
        ),
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
        },
        tabBarItemStyle: {
          paddingTop: 6,
        },
        tabBarBadgeStyle: {
          backgroundColor: colors.danger,
          color: '#FFFFFF',
          fontSize: 10,
          fontWeight: '700',
          lineHeight: 14,
          minWidth: 18,
          height: 18,
          borderRadius: 9,
          paddingHorizontal: 4,
        },
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          // 64dp bar + the device safe-area inset, so labels are never
          // clipped by the gesture bar on any phone or tablet.
          height: layout.tabBarHeight + insets.bottom,
          paddingBottom: Math.max(insets.bottom, 6),
          paddingTop: 4,
          shadowColor: shadow.tabBar.shadowColor,
          shadowOffset: shadow.tabBar.shadowOffset,
          shadowOpacity: shadow.tabBar.shadowOpacity,
          shadowRadius: shadow.tabBar.shadowRadius,
          elevation: shadow.tabBar.elevation,
        },
      })}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: 'Home' }}
      />
      <Tab.Screen
        name="Search"
        component={SearchScreen}
        options={{ title: 'Search' }}
      />
      <Tab.Screen
        name="Requests"
        component={RequestsScreen}
        options={{
          title: 'Requests',
          tabBarBadge: unread > 0 ? unread : undefined,
        }}
      />
      <Tab.Screen
        name="Connections"
        component={ConnectionsScreen}
        options={{ title: 'Connections' }}
      />
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{ title: 'Profile' }}
      />
    </Tab.Navigator>
  );
}

export function MainNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Tabs" component={MainTabs} />
      <Stack.Screen name="MatchDetail" component={MatchDetailScreen} />
      <Stack.Screen
        name="ConnectionDetail"
        component={ConnectionDetailScreen}
      />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="ManageSkills" component={ManageSkillsScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
    </Stack.Navigator>
  );
}
