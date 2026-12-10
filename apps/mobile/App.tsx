/**
 * SkillSwap mobile app entry point.
 *
 * Wiring: TanStack Query -> Theme -> SafeArea -> Auth (session + profile
 * gate) -> Navigation. The root navigator shows a splash while the session
 * restores, a setup screen when Supabase is not configured, the auth stack
 * when signed out, onboarding until the profile is complete, then the main
 * tabs.
 *
 * @format
 */

import React, { useEffect } from 'react';
import { AppState, StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import {
  focusManager,
  QueryClientProvider,
} from '@tanstack/react-query';
import { queryClient } from './src/lib/queryClient';
import { useRealtimeSync } from './src/lib/realtime';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';
import { AuthProvider } from './src/features/auth/AuthContext';
import { RootNavigator } from './src/navigation/RootNavigator';

/**
 * React Query's refetch-on-focus must be driven manually on React Native:
 * without this, queries are not refreshed when the app returns to the
 * foreground (the browser visibility events it listens for never fire),
 * which made stale data survive until the app was killed and reopened.
 */
function useAppStateRefetch(): void {
  useEffect(() => {
    const subscription = AppState.addEventListener('change', status => {
      focusManager.setFocused(status === 'active');
    });
    return () => subscription.remove();
  }, []);
}

/**
 * App-wide realtime subscription (notifications + connection requests).
 * Mounted once per signed-in session so every screen updates live.
 */
function RealtimeSync(): null {
  useRealtimeSync();
  return null;
}

function AppShell() {
  const { scheme } = useTheme();
  useAppStateRefetch();
  return (
    <>
      <StatusBar
        barStyle={scheme === 'dark' ? 'light-content' : 'dark-content'}
      />
      <RealtimeSync />
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
    </>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <SafeAreaProvider>
          <AuthProvider>
            <AppShell />
          </AuthProvider>
        </SafeAreaProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
