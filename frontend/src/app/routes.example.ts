import { Routes } from '@angular/router';
import { authGuard, roleGuard } from './guards/auth.guard';

declare const require: any;

/**
 * Example routing configuration with JWT authentication and role-based guards
 * 
 * Usage:
 * export const routes: Routes = [
 *   ...authRoutes
 * ];
 * 
 * Then in main.ts:
 * import { routes } from './app/routes';
 * bootstrapApplication(AppComponent, {
 *   providers: [
 *     provideRouter(routes),
 *     provideHttpClient(withInterceptors([jwtInterceptor]))
 *   ]
 * });
 */

export const authRoutes: Routes = [
  // Public routes (no authentication required)
  {
    path: 'login',
    component: require('./login.component').LoginComponent,
  },
  {
    path: 'register',
    component: require('./register.component').RegisterComponent,
  },

  // Protected routes (authentication required)
  {
    path: 'dashboard',
    component: require('./dashboard.component').DashboardComponent,
    canActivate: [authGuard],
  },

  // Admin routes (authentication + admin role required)
  {
    path: 'admin',
    canActivate: [roleGuard],
    data: { requiredRoles: ['admin'] },
    children: [
      {
        path: 'users',
        component: require('./admin/users.component').AdminUsersComponent,
      },
      {
        path: 'settings',
        component: require('./admin/settings.component').AdminSettingsComponent,
      },
      {
        path: 'reports',
        component: require('./admin/reports.component').AdminReportsComponent,
      },
    ],
  },

  // Moderator routes
  {
    path: 'moderator',
    canActivate: [roleGuard],
    data: { requiredRoles: ['moderator'] },
    children: [
      {
        path: 'content',
        component: require('./moderator/content.component').ModeratorContentComponent,
      },
      {
        path: 'reports',
        component: require('./moderator/reports.component').ModeratorReportsComponent,
      },
    ],
  },

  // Routes accessible by multiple roles
  {
    path: 'analytics',
    canActivate: [roleGuard],
    data: { requiredRoles: ['admin', 'analyst', 'moderator'] },
    component: require('./analytics.component').AnalyticsComponent,
  },

  // User profile (authenticated users only)
  {
    path: 'profile',
    component: require('./profile.component').ProfileComponent,
    canActivate: [authGuard],
  },

  // Wildcard route
  {
    path: '**',
    redirectTo: '/login',
  },
];

/**
 * Alternative: Class-based guard configuration (for older Angular versions)
 * 
 * import { AuthGuard, RoleGuard } from './guards/auth.guard';
 * 
 * export const routes: Routes = [
 *   {
 *     path: 'dashboard',
 *     component: DashboardComponent,
 *     canActivate: [AuthGuard]
 *   },
 *   {
 *     path: 'admin',
 *     canActivate: [RoleGuard],
 *     data: { requiredRoles: ['admin'] },
 *     children: [...]
 *   }
 * ];
 */
