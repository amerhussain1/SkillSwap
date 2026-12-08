import React, { useState } from 'react';
import { View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  COMMON_LANGUAGES,
  LEARNING_MODE_LABELS,
  LEARNING_MODES,
} from '@skillswap/shared';
import { useAuth } from '../features/auth/AuthContext';
import { getSupabase } from '../lib/supabase';
import { toUserMessage } from '../lib/errors';
import { normalizePhone } from '../lib/phone';
import { profileFormSchema, type ProfileFormValues } from '../lib/profileForm';
import type { MainStackParamList } from '../navigation/types';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { OptionPicker, type PickerOption } from '../components/OptionPicker';
import { TextField } from '../components/TextField';
import { useTheme } from '../theme/ThemeProvider';

type Props = NativeStackScreenProps<MainStackParamList, 'EditProfile'>;

const LANGUAGE_OPTIONS: PickerOption<string>[] = COMMON_LANGUAGES.map(
  language => ({
    label: language,
    value: language,
  }),
);

const LEARNING_MODE_OPTIONS = LEARNING_MODES.map(mode => ({
  label: LEARNING_MODE_LABELS[mode],
  value: mode,
}));

export function EditProfileScreen({ navigation }: Props) {
  const { spacing } = useTheme();
  const { profile, refreshProfile } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      display_name: profile?.display_name ?? '',
      username: profile?.username ?? '',
      bio: profile?.bio ?? '',
      phone_e164: profile?.phone_e164 ?? '',
      preferred_language: profile?.preferred_language ?? '',
      learning_mode: profile?.learning_mode ?? 'either',
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    setError(null);
    setSaved(false);
    setSubmitting(true);
    try {
      const { error: rpcError } = await getSupabase().rpc('update_my_profile', {
        p_display_name: values.display_name,
        p_username: values.username,
        p_bio: values.bio ?? null,
        p_phone_e164: normalizePhone(values.phone_e164),
        p_preferred_language: values.preferred_language,
        p_learning_mode: values.learning_mode,
      });
      if (rpcError) throw rpcError;
      await refreshProfile();
      setSaved(true);
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <ScreenHeader
        title="Edit profile"
        subtitle="Changes show on your public profile right away."
        onBack={() => navigation.goBack()}
        large
      />
      <View style={{ gap: spacing.md }}>
        {saved ? <Notice variant="success" message="Profile saved." /> : null}
        <Controller
          control={control}
          name="display_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Display name"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.display_name?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="username"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Username"
              autoCapitalize="none"
              autoCorrect={false}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.username?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="bio"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="About you"
              multiline
              value={value ?? ''}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.bio?.message}
              optional
            />
          )}
        />
        <Controller
          control={control}
          name="phone_e164"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="WhatsApp / phone number"
              placeholder="+92 300 1234567"
              keyboardType="phone-pad"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.phone_e164?.message}
              hint="Re-enter your full number including country code. It stays private until a connection is accepted."
            />
          )}
        />
        <Controller
          control={control}
          name="preferred_language"
          render={({ field: { onChange, value } }) => (
            <OptionPicker
              label="Preferred language"
              value={value || null}
              options={LANGUAGE_OPTIONS}
              onChange={onChange}
              error={errors.preferred_language?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="learning_mode"
          render={({ field: { onChange, value } }) => (
            <OptionPicker
              label="Learning mode"
              value={value}
              options={LEARNING_MODE_OPTIONS}
              onChange={onChange}
              error={errors.learning_mode?.message}
            />
          )}
        />
        {error ? <Notice variant="error" message={error} /> : null}
        <Button
          title="Save changes"
          onPress={handleSubmit(onSubmit)}
          loading={submitting}
          fullWidth
          size="lg"
        />
      </View>
    </Screen>
  );
}
