import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from './services/auth.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent {
  readonly auth = inject(AuthService);

  // The sidebar is shown only when someone is logged in (not on /login).
  readonly signedIn = computed(() => !!this.auth.session() && !!this.auth.profile());

  signOut(): void {
    // AuthService redirects to /login when the SIGNED_OUT event fires.
    this.auth.signOut();
  }
}
