import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../contexts/auth.context';

export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthService);
  const withToken = auth.token
    ? request.clone({
      setHeaders: { Authorization: `Bearer ${auth.token}` },
      withCredentials: true,
    })
    : request.clone({ withCredentials: true });

  return next(withToken).pipe(catchError((error: unknown) => {
    const isAuthRequest = request.url.includes('/auth/login') ||
      request.url.includes('/auth/refresh') ||
      request.url.includes('/auth/logout');
    if (!(error instanceof HttpErrorResponse) || error.status !== 401 ||
        isAuthRequest || !auth.token) {
      return throwError(() => error);
    }
    return auth.refresh().pipe(
      switchMap(() => next(request.clone({
        setHeaders: { Authorization: `Bearer ${auth.token}` },
        withCredentials: true,
      }))),
      catchError((refreshError: unknown) => {
        auth.clearSession();
        return throwError(() => refreshError);
      }),
    );
  }));
};
