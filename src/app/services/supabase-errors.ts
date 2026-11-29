import { PostgrestError } from '@supabase/supabase-js';

// Turn Postgres / Supabase error codes into messages a shop user understands.
// Shared by all data services.
export function toError(error: PostgrestError, duplicateMessage = 'This entry already exists.'): Error {
  if (error.code === '23505') return new Error(duplicateMessage);
  // 23503 = foreign key: the row is still used by other records.
  if (error.code === '23503') return new Error('This is still used by other records, so it cannot be removed.');
  if (error.code === '42501') return new Error('You do not have permission to do this.');
  // .single() with no row returned: usually RLS blocked the change.
  if (error.code === 'PGRST116') return new Error('Change not saved. You may not have permission.');
  // PGRST205 = table not found, PGRST202 = function not found: a migration hasn't been run yet.
  if (error.code === 'PGRST205' || error.code === 'PGRST202') {
    return new Error(
      'The database is missing tables for this screen. Run the latest migration (supabase/migrations) in the ' +
        'Supabase SQL Editor, then try again.'
    );
  }
  return new Error(error.message);
}
