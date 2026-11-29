import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../contexts/auth.context';

@Component({
  standalone: true,
  selector: 'secureops-workspace',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './app-shell.layout.html',
})
export class AppShellLayout {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly navigation = [
    { path: '/dashboard', label: 'Tableau de bord', icon: '◫' },
    { path: '/hosts', label: 'Hôtes', icon: '▣' },
    { path: '/services', label: 'Services', icon: '⌘' },
    { path: '/metrics', label: 'Métriques', icon: '⌁' },
    { path: '/alerts/rules', label: 'Règles d’alerte', icon: '◈' },
    { path: '/alerts/incidents', label: 'Incidents', icon: '⚑' },
    { path: '/alerts/events', label: 'Événements', icon: '◷' },
    { path: '/users', label: 'Utilisateurs', icon: '♙', admin: true },
    { path: '/audit', label: 'Journal d’audit', icon: '≡', admin: true },
    { path: '/profile', label: 'Mon compte', icon: '◎' },
  ];

  logout(): void {
    this.auth.logout().subscribe({
      next: () => void this.router.navigate(['/login']),
      error: () => void this.router.navigate(['/login']),
    });
  }
}
