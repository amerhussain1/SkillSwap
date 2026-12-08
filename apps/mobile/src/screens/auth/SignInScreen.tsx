import React, { useState } from 'react';
import { View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { signInSchema } from '@skillswap/shared';
import type { z } from 'zod';
import { getSupabase } from '../../lib/supabase';
import { toUserMessage } from '../../lib/errors';
import type { AuthStackParamList } from '../../navigation/types';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Notice } from '../../components/Notice';
import { TextField } from '../../components/TextField';
import { useTheme } from '../../theme/ThemeProvider';

type Props = NativeStackScreenProps<AuthStackParamList, 'SignIn'>;
type FormValues = z.infer<typeof signInSchema>;

export function SignInScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(signInSchema) });

  const onSubmit = async (values: FormValues) => {
    setError(null);
    setSubmitting(true);
    try {
      const { error: authError } = await getSupabase().auth.signInWithPassword(
        values,
      );
      if (authError) throw authError;
      // AuthContext picks up the session and routes onward.
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        title="Welcome back"
        subtitle="Sign in to continue swapping skills."
        onBack={() => navigation.goBack()}
        large
      />
      <View style={{ gap: spacing.md }}>
        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Email"
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.email?.message}
              leftIcon="mail"
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Password"
              placeholder="Your password"
              secureTextEntry
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.password?.message}
              leftIcon="lock"
            />
          )}
        />
        {error ? <Notice variant="error" message={error} /> : null}
        <Button
          title="Sign in"
          onPress={handleSubmit(onSubmit)}
          loading={submitting}
          fullWidth
          size="lg"
        />
        <Button
          title="Forgot password?"
          variant="ghost"
          onPress={() => navigation.navigate('ResetPassword')}
          fullWidth
        />
        <AppText variant="small" tone="muted" center>
          No account yet?{' '}
          <AppText
            variant="small"
            tone="primary"
            weight="semibold"
            onPress={() => navigation.navigate('SignUp')}
          >
            Create one
          </AppText>
        </AppText>
      </View>
    </Screen>
  );
}
