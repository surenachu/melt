import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';
import { ThemeMode, ThemeService } from './services/theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
  host: {
    // Close the profile menu when clicking anywhere else or pressing Esc.
    '(document:click)': 'onDocumentClick($event)',
    '(document:keydown.escape)': 'menuOpen.set(false)'
  }
})
export class AppComponent {
  readonly auth = inject(AuthService);
  readonly theme = inject(ThemeService);
  readonly themeOptions: { value: ThemeMode; label: string }[] = [
    { value: 'system', label: 'System' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' }
  ];

  // The sidebar and profile icon are shown only when someone is logged in.
  readonly signedIn = computed(() => !!this.auth.session() && !!this.auth.profile());
  readonly displayName = computed(
    () => this.auth.profile()?.full_name || this.auth.session()?.user?.email || ''
  );

  readonly menuOpen = signal(false);
  private readonly profileMenu = viewChild<ElementRef<HTMLElement>>('profileMenu');

  toggleMenu(): void {
    this.menuOpen.update(open => !open);
  }

  onDocumentClick(event: MouseEvent): void {
    const menu = this.profileMenu()?.nativeElement;
    if (this.menuOpen() && menu && !menu.contains(event.target as Node)) {
      this.menuOpen.set(false);
    }
  }

  signOut(): void {
    this.menuOpen.set(false);
    // AuthService redirects to /login when the SIGNED_OUT event fires.
    this.auth.signOut();
  }
}
