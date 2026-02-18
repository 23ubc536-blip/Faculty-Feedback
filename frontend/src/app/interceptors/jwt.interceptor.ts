import { Injectable } from '@angular/core';
import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { AuthService } from '../services/auth.service';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

/**
 * Functional HTTP interceptor for adding JWT token to requests
 * This automatically attaches the Bearer token to all outgoing requests
 */
export const jwtInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);

  // Get the JWT token if user is authenticated
  const token = authService.getToken?.();

  if (token) {
    // Clone the request and add the authorization header
    req = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`,
      },
    });
  }

  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      // If we get a 401, the user is unauthorized
      // This could mean the token expired or is invalid
      if (error.status === 401) {
        // Clear the authentication data
        authService.logout();

        // Optionally: You can emit an event here to redirect to login
        // or trigger a notification to the user
      }

      return throwError(() => error);
    }),
  );
};

/**
 * Class-based HTTP interceptor (alternative to functional approach)
 * Can be used with older Angular versions or if you prefer class syntax
 */
@Injectable()
export class JwtInterceptor {
  constructor(private authService: AuthService) {}

  intercept(req: any, next: any) {
    // Get the JWT token if user is authenticated
    const token = this.authService.getToken();

    if (token) {
      // Clone the request and add the authorization header
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`,
        },
      });
    }

    return next.handle(req).pipe(
      catchError((error: any) => {
        // If we get a 401, the user is unauthorized
        if (error.status === 401) {
          // Clear the authentication data
          this.authService.logout();
        }

        return throwError(() => error);
      }),
    );
  }
}
