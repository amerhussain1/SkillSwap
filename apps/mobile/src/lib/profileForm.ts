import { phoneSchema, profileFieldsSchema } from '@skillswap/shared';
import { z } from 'zod';
import { normalizePhone } from './phone';

/**
 * The shared profile schema, except the phone field is normalized to E.164
 * first (spaces/dashes stripped) so "+92 300 1234567" validates. Used by
 * both onboarding and edit-profile forms.
 */
export const profileFormSchema = profileFieldsSchema.extend({
  phone_e164: z.preprocess(
    value => (typeof value === 'string' ? normalizePhone(value) : value),
    phoneSchema,
  ),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
