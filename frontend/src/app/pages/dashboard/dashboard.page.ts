import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize, Subscription } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApiService } from '../../services/api.service';
import {
  DashboardData,
  DashboardResponse,
  HostRow,
  MetricValue,
  ServiceRow,
} from '../../models/dashboard.model';

type MetricKey = 'cpu_percent' | 'memory_percent' | 'disk_percent';

@Component({
  standalone: true,
  selector: 'secureops-dashboard',
  imports: [CommonModule, DatePipe, FormsModule, RouterLink],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
})
export class DashboardPage {
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);
  private request: Subscription | null = null;
  private requestKey: string | null = null;
  readonly data = signal<DashboardData | null>(null);
  range: '24h' | '7d' = '24h';
  hostId = '';
  hostSearch = '';
  serviceSearch = '';
  readonly loading = signal(false);
  readonly error = signal('');

  constructor() { this.load(); }

  get activeHosts(): number {
    return this.data()?.hosts.filter((host) => host.is_active).length ?? 0;
  }
  get availableHosts(): number {
    return this.data()?.hosts.filter((host) =>
      host.is_active && host.host_status === 'AVAILABLE').length ?? 0;
  }
  get unknownHosts(): number {
    return this.data()?.hosts.filter((host) =>
      host.is_active && ['UNKNOWN', 'STALE'].includes(host.host_status)).length ?? 0;
  }
  get availableServices(): number {
    return this.data()?.services.filter((service) => service.availability_status === 'AVAILABLE').length ?? 0;
  }
  get unknownServices(): number {
    return this.data()?.services.filter((service) =>
      ['UNKNOWN', 'STALE'].includes(service.availability_status)).length ?? 0;
  }
  get criticalIncidents(): number {
    return this.data()?.activeCriticalIncidentCount ?? 0;
  }
  get visibleHosts(): HostRow[] {
    const term = this.hostSearch.trim().toLowerCase();
    return (this.data()?.hosts ?? []).filter((host) =>
      !term || `${host.name} ${host.hostname}`.toLowerCase().includes(term));
  }
  get visibleServices(): ServiceRow[] {
    const term = this.serviceSearch.trim().toLowerCase();
    return (this.data()?.services ?? []).filter((service) =>
      !term || `${service.name} ${service.host_name}`.toLowerCase().includes(term));
  }
  get middleMetricIndex(): number {
    return Math.floor((this.data()?.metrics.length ?? 0) / 2);
  }

  load(): void {
    const hostQuery = this.hostId ? `&host_id=${encodeURIComponent(this.hostId)}` : '';
    const path = `/dashboard?range=${this.range}${hostQuery}`;
    if (this.loading() && this.requestKey === path) return;

    this.request?.unsubscribe();
    this.requestKey = path;
    this.loading.set(true);
    this.error.set('');
    this.request = this.api.get<DashboardResponse>(path).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        if (this.requestKey === path) {
          this.request = null;
          this.requestKey = null;
          this.loading.set(false);
        }
      }),
    ).subscribe({
      next: (response) => {
        if (!this.isDashboardData(response?.data)) {
          this.error.set('La réponse de l’API ne contient pas les données attendues.');
          return;
        }
        this.data.set(response.data);
      },
      error: (error: unknown) => this.error.set(this.errorMessage(error)),
    });
  }

  percent(value: MetricValue | null): string {
    return value === null ? '—' : `${Number(value).toFixed(1)}%`;
  }

  chartPoints(key: MetricKey): string {
    const metrics = this.data()?.metrics ?? [];
    if (!metrics.length) return '';
    const width = 1000;
    const height = 200;
    return metrics.map((point, index) => {
      const x = metrics.length === 1 ? width / 2 : (index / (metrics.length - 1)) * width;
      const value = Math.max(0, Math.min(100, Number(point[key]) || 0));
      const y = height - (value / 100) * height;
      return `${x},${y}`;
    }).join(' ');
  }

  statusLabel(value: string): string {
    const labels: Record<string, string> = {
      AVAILABLE: 'Disponible',
      UNAVAILABLE: 'Indisponible',
      UNKNOWN: 'Inconnu',
      STALE: 'Périmé',
      OPEN: 'Ouvert',
      ACKNOWLEDGED: 'Reconnu',
      RESOLVED: 'Résolu',
    };
    return labels[value] ?? value.replaceAll('_', ' ');
  }

  severityLabel(value: string): string {
    const labels: Record<string, string> = {
      CRITICAL: 'Critique',
      HIGH: 'Élevée',
      MEDIUM: 'Moyenne',
      LOW: 'Faible',
    };
    return labels[value] ?? value;
  }

  severityClass(severity: string): string {
    return severity.toLowerCase();
  }

  private isDashboardData(value: unknown): value is DashboardData {
    if (!value || typeof value !== 'object') return false;
    const dashboard = value as Partial<DashboardData>;
    return Array.isArray(dashboard.hosts) &&
      Array.isArray(dashboard.services) &&
      Array.isArray(dashboard.incidents) &&
      Array.isArray(dashboard.recentActivity) &&
      Array.isArray(dashboard.metrics) &&
      typeof dashboard.activeIncidentCount === 'number' &&
      typeof dashboard.activeCriticalIncidentCount === 'number';
  }

  private errorMessage(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      const message: unknown = error.error?.message;
      if (typeof message === 'string') return message;
      if (Array.isArray(message)) return message.join(', ');
      if (error.status === 0) return 'Impossible de joindre l’API. Vérifiez la connexion au serveur.';
    }
    return 'Impossible de charger le tableau de bord.';
  }
}
