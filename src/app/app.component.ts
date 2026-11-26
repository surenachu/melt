import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from './services/auth.service';
import { ThemeMode, ThemeService } from './services/theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule, MatTooltipModule],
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

  // Tabs in the icon tray. Add new screens here. Icon names come from
  // Material Icons (outlined): https://fonts.google.com/icons
  // ownerOnly tabs are hidden from staff (the route has ownerGuard too).
  private readonly allTabs = [
    { path: '/ingredients', label: 'Ingredients', icon: 'egg' },
    { path: '/pantry', label: 'Pantry', icon: 'kitchen' },
    { path: '/stock-in', label: 'Stock In', icon: 'local_shipping' },
    { path: '/waste-log', label: 'Waste Log', icon: 'delete_sweep' },
    { path: '/stock-count', label: 'Stock Count', icon: 'fact_check' },
    { path: '/daily-sales', label: 'Daily Sales', icon: 'point_of_sale' },
    { path: '/food-cost', label: 'Food Cost', icon: 'pie_chart', ownerOnly: true }
  ];
  readonly tabs = computed(() => this.allTabs.filter(t => !t.ownerOnly || this.auth.isOwner()));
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
