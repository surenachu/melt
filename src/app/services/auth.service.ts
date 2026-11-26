import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '@supabase/supabase-js';
import { SupabaseService } from './supabase.service';
import { Profile } from '../models/profile';

// Holds who is logged in and their role, as signals the UI can read.
// Supabase Auth stores the session in the browser (localStorage), so a
// page refresh keeps the user logged in.
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly supabase = inject(SupabaseService).client;
  private readonly router = inject(Router);

  readonly session = signal<Session | null>(null);
  readonly profile = signal<Profile | null>(null);
  readonly isOwner = computed(() => this.profile()?.role === 'owner');

  // Resolves once the saved session (if any) and profile have been loaded.
  // The route guard waits for this so it doesn't redirect too early.
  readonly ready: Promise<void>;

  constructor() {
    this.ready = this.restoreSession();

    // Fires on sign in, sign out and automatic token refresh.
    // Supabase warns not to call other supabase methods inside this
    // callback, so the profile is loaded in signIn() / restoreSession().
    this.supabase.auth.onAuthStateChange((event, session) => {
      this.session.set(session);
      if (event === 'SIGNED_OUT') {
        this.profile.set(null);
        this.router.navigate(['/login']);
      }
    });
  }

  /** Returns an error message to show, or null on success. */
  async signIn(email: string, password: string): Promise<string | null> {
    const { data, error } = await this.supabase.auth.signInWithPassword({ email, password });
    if (error) {
      return error.message === 'Invalid login credentials' ? 'Wrong email or password.' : error.message;
    }

    const found = await this.loadProfile(data.user.id);
    if (!found) {
      await this.supabase.auth.signOut();
      return 'Your account has no role yet. Ask the owner to set it up.';
    }
    return null;
  }

  async signOut(): Promise<void> {
    await this.supabase.auth.signOut();
  }

  private async restoreSession(): Promise<void> {
    const { data } = await this.supabase.auth.getSession();
    this.session.set(data.session);
    if (data.session) {
      await this.loadProfile(data.session.user.id);
    }
  }

  private async loadProfile(userId: string): Promise<boolean> {
    const { data, error } = await this.supabase
      .from('profiles')
      .select('id, full_name, role')
      .eq('id', userId)
      .maybeSingle();

    this.profile.set(error ? null : (data as Profile | null));
    return this.profile() !== null;
  }
}
