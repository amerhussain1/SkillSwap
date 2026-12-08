import React, { useState } from 'react';
import { View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  COMMON_LANGUAGES,
  LEARNING_MODE_LABELS,
  LEARNING_MODES,
} from '@skillswap/shared';
import { profileFormSchema, type ProfileFormValues } from '../lib/profileForm';
import { useAuth } from '../features/auth/AuthContext';
import { getSupabase } from '../lib/supabase';
import { toUserMessage } from '../lib/errors';
import { normalizePhone } from '../lib/phone';
import { useSkillsCatalogue } from '../hooks/useSkills';
import { Screen } from '../components/Screen';
import { ScreenHeader } from '../components/ScreenHeader';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';
import { Notice } from '../components/Notice';
import { OptionPicker, type PickerOption } from '../components/OptionPicker';
import { SkillPicker, type SelectedSkill } from '../components/SkillPicker';
import { TextField } from '../components/TextField';
import { SectionHeader } from '../components/SectionHeader';
import { LoadingState } from '../components/States';
import { ErrorState } from '../components/States';
import { useTheme } from '../theme/ThemeProvider';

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

export function OnboardingScreen() {
  const { spacing } = useTheme();
  const { profile, profileError, refreshProfile, signOut } = useAuth();
  const catalogue = useSkillsCatalogue();
  const [teachSkills, setTeachSkills] = useState<SelectedSkill[]>([]);
  const [learnSkills, setLearnSkills] = useState<SelectedSkill[]>([]);
  const [skillsError, setSkillsError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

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
      phone_e164: '',
      preferred_language: profile?.preferred_language ?? '',
      learning_mode: profile?.learning_mode ?? 'either',
    },
  });

  const onSubmit = async (values: ProfileFormValues) => {
    setError(null);
    if (teachSkills.length === 0 || learnSkills.length === 0) {
      setSkillsError(
        'Add at least one skill you teach and one you want to learn.',
      );
      return;
    }
    setSkillsError(null);
    setSubmitting(true);
    try {
      const toPayload = (items: SelectedSkill[]) =>
        items.map(item => ({
          skill_id: item.skill_id,
          proficiency_level: item.proficiency_level,
          description: null,
        }));
      const { error: rpcError } = await getSupabase().rpc('save_onboarding', {
        p_display_name: values.display_name,
        p_username: values.username,
        p_bio: values.bio ?? null,
        p_phone_e164: normalizePhone(values.phone_e164),
        p_preferred_language: values.preferred_language,
        p_learning_mode: values.learning_mode,
        p_teach: toPayload(teachSkills),
        p_learn: toPayload(learnSkills),
      });
      if (rpcError) throw rpcError;
      await refreshProfile();
    } catch (err) {
      setError(toUserMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  };

  if (catalogue.isLoading) {
    return (
      <Screen>
        <LoadingState message="Loading the skill catalogue…" />
      </Screen>
    );
  }
  if (catalogue.isError) {
    return (
      <Screen>
        <ErrorState
          message={toUserMessage(catalogue.error)}
          onRetry={() => {
            catalogue.refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScreenHeader
        title="Set up your profile"
        subtitle="Tell others what you can teach and what you want to learn. You can change everything later."
        large
      />
      {profileError ? (
        <Notice
          variant="warning"
          message="We could not load your existing profile, so this form starts empty. Saving here still works."
        />
      ) : null}
      <View style={{ gap: spacing.md }}>
        <Controller
          control={control}
          name="display_name"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="Display name"
              placeholder="e.g. Ayesha Khan"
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
              placeholder="e.g. ayesha_khan"
              autoCapitalize="none"
              autoCorrect={false}
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              error={errors.username?.message}
              hint="3–30 characters, lowercase letters, numbers or underscore."
            />
          )}
        />
        <Controller
          control={control}
          name="bio"
          render={({ field: { onChange, onBlur, value } }) => (
            <TextField
              label="About you"
              placeholder="A sentence or two about what you enjoy teaching and learning."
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
              hint="Include your country code. It stays private until a connection is accepted."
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

        <SectionHeader
          title="Skills you teach"
          subtitle="Pick from the catalogue and set your level."
        />
        <SkillPicker
          label="Teach"
          catalogue={catalogue.data ?? []}
          selected={teachSkills}
          onChange={setTeachSkills}
        />

        <SectionHeader
          title="Skills you want to learn"
          subtitle="Pick from the catalogue and set your level."
        />
        <SkillPicker
          label="Learn"
          catalogue={catalogue.data ?? []}
          selected={learnSkills}
          onChange={setLearnSkills}
        />

        {skillsError ? <Notice variant="error" message={skillsError} /> : null}
        {error ? <Notice variant="error" message={error} /> : null}
        <Button
          title="Save and start swapping"
          onPress={handleSubmit(onSubmit)}
          loading={submitting}
          fullWidth
          size="lg"
        />
        <Button
          title="Sign out instead"
          variant="ghost"
          onPress={handleSignOut}
          loading={signingOut}
          fullWidth
        />
        <AppText variant="caption" tone="muted" center>
          Your number is stored privately and shown only to people you connect
          with.
        </AppText>
      </View>
    </Screen>
  );
}
