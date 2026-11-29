import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, finalize, map, of, shareReplay, tap } from 'rxjs';
import { AuthResponse, AuthUser } from '../models/auth.model';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  readonly user = signal<AuthUser | null>(null);
  private accessToken: string | null = null;
  private refreshRequest: Observable<boolean> | null = null;

  get token(): string | null {
    return this.accessToken;
  }

  get isAdmin(): boolean {
    return this.user()?.role === 'ADMIN';
  }

  login(username: string, password: string): Observable<AuthUser> {
    return this.http.post<AuthResponse>(
      '/api/v1/auth/login',
      { username, password },
      { withCredentials: true },
    ).pipe(
      tap((response) => this.setSession(response)),
      map((response) => response.data.user),
    );
  }

  refresh(): Observable<boolean> {
    if (this.refreshRequest) return this.refreshRequest;
    this.refreshRequest = this.http.post<AuthResponse>(
      '/api/v1/auth/refresh',
      {},
      { withCredentials: true },
    ).pipe(
      tap((response) => this.setSession(response)),
      map(() => true),
      finalize(() => { this.refreshRequest = null; }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshRequest;
  }

  ensureSession(): Observable<boolean> {
    if (this.accessToken) return of(true);
    return this.refresh();
  }

  logout(): Observable<void> {
    return this.http.post('/api/v1/auth/logout', {}, { withCredentials: true }).pipe(
      map(() => undefined),
      finalize(() => this.clearSession()),
    );
  }

  clearSession(): void {
    this.accessToken = null;
    this.user.set(null);
  }

  private setSession(response: AuthResponse): void {
    this.accessToken = response.data.accessToken;
    this.user.set(response.data.user);
  }
}
