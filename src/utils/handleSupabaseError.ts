import type { PostgrestError } from '@supabase/supabase-js';

export const handleSupabaseError = (error: PostgrestError | Error | null | undefined, context: string) => {
  if (!error) return 'Unexpected error. Please try again later.';

  if (__DEV__) {
    console.error(`[Supabase Error] ${context}`, error); // eslint-disable-line no-console
  }

  if ('message' in error) {
    const message = error.message.toLowerCase();
    if (message.includes('network')) {
      return 'Network issue detected. Check your connection and retry.';
    }
    if (message.includes('permission') || message.includes('unauthorized')) {
      return 'You do not have permission to perform this action.';
    }
    if (message.includes('not found')) {
      return 'Requested data was not found.';
    }
  }

  return 'Something went wrong. Please try again later.';
};
