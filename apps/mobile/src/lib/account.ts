import { useMutation, useQueryClient } from '@tanstack/react-query';
import { describeError } from './debugLog';
import { getSupabase } from './supabase';

/**
 * Deletes the signed-in user's own account through the `delete-account`
 * Edge Function (service-role delete of the auth user; every SkillSwap
 * table cascades from it). After it succeeds the caller must sign out —
 * the session token is dead and the profile is gone.
 */
export async function deleteMyAccount(): Promise<void> {
  const { error } = await getSupabase().functions.invoke('delete-account', {
    method: 'POST',
  });
  if (error) throw new Error(error.message);
}

export function useDeleteAccount(onDone: () => Promise<void> | void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await deleteMyAccount();
    },
    onSuccess: async () => {
      // Clear every cached screen so no stale "me" data survives, then
      // hand control back to the auth flow.
      queryClient.clear();
      await onDone();
    },
  });
}

/** True when an error from deleteMyAccount is a real function failure. */
export function describeDeleteAccountError(err: unknown): string {
  const message = describeError(err);
  return message.includes('Failed to invoke')
    ? 'Could not reach the server. Check your connection and try again.'
    : message;
}
