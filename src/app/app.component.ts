import { Component, ElementRef, Injector, afterNextRender, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from './services/auth.service';
import { ThemeService } from './services/theme.service';
import { ProfileMenuComponent } from './components/profile-menu/profile-menu.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatIconModule, MatTooltipModule, ProfileMenuComponent],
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
  // Created at startup so the saved theme is applied on every page, even
  // before the profile menu (which has the theme switch) is first opened.
  private readonly theme = inject(ThemeService);

  // Tabs in the icon tray. Add new screens here. Icon names come from
  // Material Icons (outlined): https://fonts.google.com/icons
  // ownerOnly tabs are hidden from staff (the route has ownerGuard too).
  private readonly allTabs = [
    { path: '/ingredients', label: 'Ingredients', icon: 'egg' },
    { path: '/pantry', label: 'Pantry', icon: 'kitchen' },
    { path: '/stock-in', label: 'Stock In', icon: 'local_shipping' },
    { path: '/waste-log', label: 'Waste Log', icon: 'delete_sweep' },
    { path: '/daily-sales', label: 'Daily Sales', icon: 'point_of_sale' },
    { path: '/food-cost', label: 'Food Cost', icon: 'pie_chart', ownerOnly: true },
    { path: '/upload', label: 'Upload', icon: 'upload_file', ownerOnly: true },
    { path: '/reports', label: 'Reports', icon: 'insights', ownerOnly: true }
  ];
  // Tab tooltips are for desktop only: a device with a real mouse (hover +
  // precise pointer). Phones and tablets fake a hover on tap, which made the
  // tooltip pop up over the tray. Checked once at start-up (cheap, no listener).
  readonly hasMouse = matchMedia('(hover: hover) and (pointer: fine)').matches;

  readonly tabs = computed(() => this.allTabs.filter(t => !t.ownerOnly || this.auth.isOwner()));

  // The tab bar and profile icon are shown only when someone is logged in.
  readonly signedIn = computed(() => !!this.auth.session() && !!this.auth.profile());

  readonly menuOpen = signal(false);
  private readonly profileMenu = viewChild<ElementRef<HTMLElement>>('profileMenu');
  private readonly tray = viewChild<ElementRef<HTMLElement>>('tray');
  private readonly injector = inject(Injector);

  constructor() {
    // Phones: the tab tray scrolls sideways. After every navigation (a
    // discrete event, not a scroll handler), bring the active tab into view.
    inject(Router)
      .events.pipe(
        filter(e => e instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(() => afterNextRender(() => this.revealActiveTab(), { injector: this.injector }));
  }

  /** Centre the active tab in the tray, if the tray is scrollable. Scrolls only the tray, never the page. */
  private revealActiveTab(): void {
    const tray = this.tray()?.nativeElement;
    const active = tray?.querySelector<HTMLElement>('a.active');
    if (!tray || !active || tray.scrollWidth <= tray.clientWidth) return; // everything fits
    const left = active.offsetLeft - (tray.clientWidth - active.offsetWidth) / 2;
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    tray.scrollTo({ left, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  toggleMenu(): void {
    this.menuOpen.update(open => !open);
  }

  onDocumentClick(event: MouseEvent): void {
    const menu = this.profileMenu()?.nativeElement;
    if (this.menuOpen() && menu && !menu.contains(event.target as Node)) {
      this.menuOpen.set(false);
    }
  }
}
