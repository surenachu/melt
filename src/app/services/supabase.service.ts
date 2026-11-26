import { Injectable } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

// One shared Supabase client for the whole app.
// providedIn: 'root' makes Angular create this service once (a singleton),
// so every component reuses the same client and the same login session.
@Injectable({ providedIn: 'root' })
export class SupabaseService {
  // readonly: nothing else in the app can swap this client out.
  readonly client: SupabaseClient = createClient(
    environment.supabaseUrl,
    environment.supabaseKey
  );
}
