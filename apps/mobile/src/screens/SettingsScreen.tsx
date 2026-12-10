import React, { useState } from 'react';
import { Alert, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useAuth } from '../features/auth/AuthContext';
import type { MainStackParamList } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { InfoRow } from '../components/InfoRow';
import { Notice } from '../components/Notice';
import { OptionPicker } from '../components/OptionPicker';
import { SectionHeader } from '../components/SectionHeader';
import {
  describeDeleteAccountError,
  useDeleteAccount,
} from '../lib/account';
import { useTheme, type ThemeMode } from '../theme/ThemeProvider';

type Props = NativeStackScreenProps<MainStackParamList, 'Settings'>;

const THEME_OPTIONS = [
  { label: 'System default', value: 'system' as ThemeMode },
  { label: 'Light', value: 'light' as ThemeMode },
  { label: 'Dark', value: 'dark' as ThemeMode },
];

export function SettingsScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const { mode, setMode } = useTheme();
  const { email, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const deleteAccount = useDeleteAccount(signOut);

  const handleSignOut = async () => {
    setError(null);
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      setError('Could not sign out. Please try again.');
    } finally {
      setSigningOut(false);
    }
  };

  const handleDeleteAccount = () => {
    setError(null);
    Alert.alert(
      'Delete account?',
      'This permanently deletes your account, profile, skills, connections, requests and history. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete permanently',
          style: 'destructive',
          onPress: () => {
            deleteAccount.mutate(undefined, {
              onError: err => {
                setError(describeDeleteAccountError(err));
              },
            });
          },
        },
      ],
    );
  };

  return (
    <Screen>
      <ScreenHeader title="Settings" onBack={() => navigation.goBack()} large />
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Appearance" />
          <OptionPicker
            label="Theme"
            value={mode}
            options={THEME_OPTIONS}
            onChange={setMode}
          />
        </View>

        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Account" />
          <Card>
            <View style={{ gap: spacing.md }}>
              {email ? (
                <InfoRow icon="mail" label="Signed in as" value={email} />
              ) : null}
              <AppText variant="caption" tone="muted">
                Deleting your account permanently removes your profile, skills,
                requests, connections and history. People you were connected
                with see the connection disappear automatically.
              </AppText>
              <Button
                title="Delete account"
                variant="danger"
                leftIcon="trash"
                onPress={handleDeleteAccount}
                loading={deleteAccount.isPending}
                fullWidth
              />
            </View>
          </Card>
        </View>

        <View style={{ gap: spacing.md }}>
          <SectionHeader title="Privacy" />
          <Notice
            variant="info"
            message="Your phone number is private. It is shown only to people you are connected with, after an accepted connection, and only through a server check. It never appears in search results, match lists or notifications."
          />
        </View>

        <View style={{ gap: spacing.md }}>
          <SectionHeader title="About" />
          <Card>
            <View style={{ gap: spacing.sm }}>
              <AppText variant="body" weight="semibold">
                SkillSwap 1.0.0
              </AppText>
              <AppText variant="small" tone="secondary">
                Swap skills with people who teach what you want to learn. No
                in-app chat, no calls, no payments — you arrange everything on
                WhatsApp or by phone after connecting.
              </AppText>
            </View>
          </Card>
        </View>

        {error ? <Notice variant="error" message={error} /> : null}
        <Button
          title="Sign out"
          variant="danger"
          leftIcon="log-out"
          onPress={handleSignOut}
          loading={signingOut}
          fullWidth
        />
      </View>
    </Screen>
  );
}
