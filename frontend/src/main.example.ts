/**
 * Example main.ts with complete JWT authentication setup
 * 
 * This shows how to properly bootstrap your Angular application
 * with HTTP interceptors and authentication services.
 */

import { bootstrapApplication } from '@angular/platform-browser';
import {
  provideHttpClient,
  withInterceptors,
  withXsrfConfiguration,
} from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { APP_INITIALIZER } from '@angular/core';

import { AppComponent } from './app/app.component';
import { routes } from './app/routes';
import { jwtInterceptor } from './app/interceptors/jwt.interceptor';
import { AuthService } from './app/services/auth.service';

/**
 * Initialization function to validate token on app startup
 */
function initializeApp(authService: AuthService) {
  return () => {
    // Check if user is already logged in from localStorage
    if (authService.isAuthenticated()) {
      console.log('User session restored');
    }
  };
}

/**
 * Bootstrap the application with all required providers
 */
bootstrapApplication(AppComponent, {
  providers: [
    // HTTP client with JWT interceptor
    provideHttpClient(
      withInterceptors([jwtInterceptor]),
      // Optional: Configure CSRF protection
      withXsrfConfiguration({
        cookieName: 'csrftoken',
        headerName: 'X-CSRFToken',
      }),
    ),

    // Router configuration
    provideRouter(routes),

    // Authentication service initialization
    {
      provide: APP_INITIALIZER,
      useFactory: initializeApp,
      deps: [AuthService],
      multi: true,
    },
  ],
}).catch((err) => {
  console.error('Application bootstrap failed:', err);
});

/**
 * Alternative configuration for module-based Angular:
 *
 * import { NgModule } from '@angular/core';
 * import { BrowserModule } from '@angular/platform-browser';
 * import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
 * import { RouterModule } from '@angular/router';
 *
 * import { AppComponent } from './app/app.component';
 * import { JwtInterceptor } from './app/interceptors/jwt.interceptor';
 * import { routes } from './app/routes';
 *
 * @NgModule({
 *   declarations: [AppComponent],
 *   imports: [
 *     BrowserModule,
 *     HttpClientModule,
 *     RouterModule.forRoot(routes)
 *   ],
 *   providers: [
 *     {
 *       provide: HTTP_INTERCEPTORS,
 *       useClass: JwtInterceptor,
 *       multi: true
 *     }
 *   ],
 *   bootstrap: [AppComponent]
 * })
 * export class AppModule { }
 *
 * In main.ts:
 * import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
 * import { AppModule } from './app/app.module';
 *
 * platformBrowserDynamic()
 *   .bootstrapModule(AppModule)
 *   .catch(err => console.error(err));
 */
