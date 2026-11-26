import { Component, computed, inject, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '../../services/auth.service';
import { ThemeMode, ThemeService } from '../../services/theme.service';

// Contents of the header's profile menu: name, role, theme switch, sign out.
// The app shell loads it with @defer only when the menu is first opened, so
// its Material button code isn't part of the app's first download.
@Component({
  selector: 'app-profile-menu',
  imports: [MatButtonModule, MatButtonToggleModule, MatIconModule],
  templateUrl: './profile-menu.component.html',
  styleUrl: './profile-menu.component.scss'
})
export class ProfileMenuComponent {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);

  /** Emitted after "Sign out" is clicked, so the shell can close the menu. */
  readonly signedOut = output<void>();

  readonly themeOptions: { value: ThemeMode; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' }
  ];

  readonly displayName = computed(
    () => this.auth.profile()?.full_name || this.auth.session()?.user?.email || ''
  );

  signOut(): void {
    this.signedOut.emit();
    // AuthService redirects to /login when the SIGNED_OUT event fires.
    this.auth.signOut();
  }
}
