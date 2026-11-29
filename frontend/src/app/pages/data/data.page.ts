import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize, Subscription } from 'rxjs';
import { ApiService } from '../../services/api.service';
import { AuthService } from '../../contexts/auth.context';
import { FormField } from '../../models/data-page.model';
import { StatusBadgeComponent } from '../../components/shared/status-badge.component';
import {
  displayDataValue,
  formatColumnLabel,
  stringifyDataValue,
} from '../../utils/data-format.util';

@Component({
  standalone: true,
  selector: 'secureops-data-page',
  imports: [CommonModule, FormsModule, StatusBadgeComponent],
  templateUrl: './data.page.html',
})
export class DataPage {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ApiService);
  private readonly destroyRef = inject(DestroyRef);
  readonly auth = inject(AuthService);
  title = 'Données';
  description = '';
  endpoint = '';
  kind = '';
  fields: FormField[] = [];
  readonly isAdmin = this.auth.isAdmin;
  readonly rows = signal<Array<Record<string, unknown>>>([]);
  readonly columns = signal<string[]>([]);
  search = '';
  readonly loading = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly showForm = signal(false);
  editing = false;
  editedId = '';
  form: Record<string, string> = {};
  private request: Subscription | null = null;
  private requestEndpoint: string | null = null;

  constructor() {
    this.route.data.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((data) => {
      this.title = String(data['title'] || 'Données');
      this.description = String(data['description'] || '');
      this.endpoint = String(data['endpoint'] || '');
      this.kind = String(data['kind'] || '');
      this.fields = (data['fields'] || []) as FormField[];
      this.success.set('');
      this.load(true);
    });
  }

  get visibleRows(): Array<Record<string, unknown>> {
    const term = this.search.trim().toLowerCase();
    return this.rows().filter((row) =>
      !term || Object.values(row).some((value) =>
        String(value ?? '').toLowerCase().includes(term)));
  }

  load(force = false): void {
    const endpoint = this.endpoint;
    if (!force && this.loading() && this.requestEndpoint === endpoint) return;

    this.request?.unsubscribe();
    this.requestEndpoint = endpoint;
    this.loading.set(true);
    this.error.set('');
    this.request = this.api.get<unknown>(endpoint).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        if (this.requestEndpoint === endpoint) {
          this.request = null;
          this.requestEndpoint = null;
          this.loading.set(false);
        }
      }),
    ).subscribe({
      next: (response) => {
        const payload = response as { data?: unknown };
        const data = payload?.data;
        const rows = Array.isArray(data)
          ? data as Array<Record<string, unknown>>
          : data && typeof data === 'object'
            ? [data as Record<string, unknown>]
            : [];
        this.rows.set(rows);
        this.columns.set(rows.length
          ? Object.keys(rows[0]).filter((key) => key !== 'disk_details').slice(0, 8)
          : []);
      },
      error: (error: unknown) => {
        this.error.set(this.errorMessage(error, 'Impossible de charger les données.'));
      },
    });
  }

  openCreate(): void {
    this.editing = false;
    this.editedId = '';
    this.form = {};
    for (const field of this.fields) this.form[field.name] = field.options?.[0] || '';
    this.showForm.set(true);
  }

  edit(row: Record<string, unknown>): void {
    this.editing = true;
    this.editedId = this.value(row['id']);
    this.form = {};
    for (const field of this.fields) this.form[field.name] = this.value(row[field.name]);
    this.showForm.set(true);
  }

  save(): void {
    this.loading.set(true);
    this.error.set('');
    this.success.set('');
    const body = this.coerceForm();
    const operation = this.editing
      ? this.api.put(`${this.endpoint}/${this.editedId}`, body)
      : this.api.post(this.endpoint, body);
    operation.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.showForm.set(false);
        this.success.set(this.editing ? 'Modifications enregistrées.' : 'Élément créé.');
        this.load(true);
      },
      error: (error: unknown) => {
        this.error.set(this.errorMessage(error, 'Échec de l’enregistrement.'));
        this.loading.set(false);
      },
    });
  }

  incidentAction(row: Record<string, unknown>, action: 'acknowledge' | 'resolve'): void {
    this.api.patch(`/alerts/incidents/${this.value(row['id'])}/${action}`).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => {
        this.success.set(action === 'resolve' ? 'Incident résolu.' : 'Incident reconnu.');
        this.load(true);
      },
      error: (error: unknown) => this.error.set(this.errorMessage(error, 'Action impossible.')),
    });
  }

  toggle(row: Record<string, unknown>): void {
    this.api.patch(`/alerts/rules/${this.value(row['id'])}/toggle`).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => {
        this.success.set('Règle mise à jour.');
        this.load(true);
      },
      error: (error: unknown) => this.error.set(this.errorMessage(error, 'Action impossible.')),
    });
  }

  changeRole(row: Record<string, unknown>, event: Event): void {
    const role = (event.target as HTMLSelectElement).value;
    this.api.patch(`/users/${this.value(row['id'])}/role`, { role }).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => {
        this.success.set('Rôle mis à jour.');
        this.load(true);
      },
      error: (error: unknown) => this.error.set(this.errorMessage(error, 'Action impossible.')),
    });
  }

  changeMetricsRange(event: Event): void {
    const range = (event.target as HTMLSelectElement).value;
    this.endpoint = `/metrics?range=${encodeURIComponent(range)}`;
    this.load(true);
  }

  remove(row: Record<string, unknown>): void {
    const id = this.value(row['id']);
    const path = this.kind === 'rules'
      ? `/alerts/rules/${id}`
      : `${this.endpoint}/${id}`;
    if (!window.confirm(`Supprimer cet élément (${id}) ?`)) return;
    this.api.delete(path).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.success.set('Élément supprimé.');
        this.load(true);
      },
      error: (error: unknown) => this.error.set(this.errorMessage(error, 'Suppression impossible.')),
    });
  }

  label(key: string): string {
    return formatColumnLabel(key);
  }

  display(value: unknown): string {
    return displayDataValue(value);
  }

  value(value: unknown): string {
    return stringifyDataValue(value);
  }

  private errorMessage(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const message: unknown = error.error?.message;
      if (typeof message === 'string') return message;
      if (Array.isArray(message)) return message.join(', ');
      if (error.status === 0) return 'Impossible de joindre l’API. Vérifiez la connexion au serveur.';
    }
    return fallback;
  }

  private coerceForm(): Record<string, unknown> {
    const numericFields = new Set(['host_id', 'service_id', 'port', 'threshold', 'cooldown_seconds', 'check_interval_seconds']);
    const booleanFields = new Set(['is_active']);
    const body: Record<string, unknown> = {};
    for (const field of this.fields) {
      const value = this.form[field.name];
      if (booleanFields.has(field.name)) {
        body[field.name] = value === 'true';
      } else if (field.name === 'ip_address' && value === '') {
        body[field.name] = null;
      } else {
        body[field.name] = numericFields.has(field.name) && value !== ''
          ? Number(value)
          : value === '' && ['port', 'service_id', 'host_id'].includes(field.name)
            ? null
            : value;
      }
    }
    return body;
  }
}
