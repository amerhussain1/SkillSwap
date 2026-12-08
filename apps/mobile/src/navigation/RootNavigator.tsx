import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../features/auth/AuthContext';
import type { RootStackParamList } from './types';
import { AuthNavigator } from './AuthNavigator';
import { MainNavigator } from './MainNavigator';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { SplashScreen } from '../screens/SplashScreen';
import { MissingConfigScreen } from '../screens/MissingConfigScreen';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Root switch: splash while the session is restoring, then exactly one of
 * the auth stack, onboarding, or the main tabs, driven by AuthContext.
 */
export function RootNavigator() {
  const { status } = useAuth();

  if (status === 'loading') return <SplashScreen />;
  if (status === 'no-config') return <MissingConfigScreen />;

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {status === 'auth' ? (
        <Stack.Screen name="Auth" component={AuthNavigator} />
      ) : status === 'onboarding' ? (
        <Stack.Screen name="Onboarding" component={OnboardingScreen} />
      ) : (
        <Stack.Screen name="Main" component={MainNavigator} />
      )}
    </Stack.Navigator>
  );
}
