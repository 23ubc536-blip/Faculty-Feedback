# JWT Authentication & Role-Based Authorization Guide

This guide explains how to use the complete JWT authentication system implemented in your Angular application.

## 📋 Services Overview

### 1. **AuthService** (`src/app/services/auth.service.ts`)
Handles all authentication logic including token management, role checking, and token validation.

#### Key Methods:

```typescript
// Login
await authService.login(username, password)

// Logout
authService.logout()

// Check if authenticated
authService.isAuthenticated()

// Get/Set token
authService.getToken()
authService.setToken(token)

// Get/Set user
authService.getUser()
authService.setUser(user)

// Role checking
authService.getUserRole()
authService.hasRole('admin')
authService.hasAnyRole(['admin', 'manager'])
authService.hasAllRoles(['admin'])

// Token info
authService.getTokenExpiresIn()
authService.isTokenValid()
authService.decodeToken(token)

// Observable subscriptions
authService.user$
authService.token$
```

### 2. **ApiService** (`src/app/services/api.service.ts`)
Provides a reusable method for making authenticated API calls with automatic role checking.

#### Main Method:

```typescript
callApi<T>(endpoint: string, options?: ApiRequestOptions): Promise<ApiResponse<T>>
```

#### Convenience Methods:

```typescript
get<T>(endpoint, requireAuth, requiredRoles)
post<T>(endpoint, body, requireAuth, requiredRoles)
put<T>(endpoint, body, requireAuth, requiredRoles)
patch<T>(endpoint, body, requireAuth, requiredRoles)
delete<T>(endpoint, requireAuth, requiredRoles)
```

#### Response Structure:

```typescript
{
  success: boolean
  data?: any
  error?: string
  status: number
}
```

---

## 🔐 Usage Examples

### Example 1: Simple Authenticated GET Request

```typescript
import { Component } from '@angular/core';
import { ApiService } from './services/api.service';

@Component({...})
export class MyComponent {
  constructor(private api: ApiService) {}

  async loadUsers() {
    const response = await this.api.get('/api/users', true);
    
    if (response.success) {
      console.log('Users:', response.data);
    } else {
      console.error('Error:', response.error);
    }
  }
}
```

### Example 2: POST Request with Role Check

```typescript
const response = await this.api.post(
  '/api/admin/users',
  { name: 'John', email: 'john@example.com' },
  true,  // requireAuth
  ['admin']  // requiredRoles
);

if (response.success) {
  console.log('User created:', response.data);
} else if (response.status === 403) {
  console.error('You do not have admin role');
} else {
  console.error('Error:', response.error);
}
```

### Example 3: Using callApi with Full Options

```typescript
const response = await this.api.callApi('/api/protected-resource', {
  method: 'PATCH',
  body: { status: 'active' },
  requireAuth: true,
  requiredRoles: ['admin', 'moderator'],  // User needs one of these roles
  headers: { 'X-Custom-Header': 'value' }
});

if (!response.success) {
  if (response.status === 401) {
    // Re-login required
  } else if (response.status === 403) {
    // Show permission denied message
  }
}
```

### Example 4: Role-Based Conditional Logic

```typescript
import { Component, OnInit } from '@angular/core';
import { AuthService } from './services/auth.service';

@Component({...})
export class AdminComponent implements OnInit {
  isAdmin = false;
  isManager = false;

  constructor(private authService: AuthService) {}

  ngOnInit() {
    // Check single role
    this.isAdmin = this.authService.hasRole('admin');
    
    // Check multiple roles
    this.isManager = this.authService.hasAnyRole(['manager', 'supervisor']);
  }

  async performAdminAction() {
    if (!this.authService.hasRole('admin')) {
      console.error('Admin access required');
      return;
    }
    
    // Proceed with admin action
  }
}
```

### Example 5: Handling Token Expiration

```typescript
@Component({...})
export class MyComponent implements OnInit {
  tokenExpiresIn = 0;

  constructor(private authService: AuthService) {}

  ngOnInit() {
    // Update token expiry every second
    setInterval(() => {
      this.tokenExpiresIn = this.authService.getTokenExpiresIn();
      
      if (this.tokenExpiresIn < 300) {
        // Token expires in less than 5 minutes
        console.warn('Token expiring soon!');
      }
      
      if (!this.authService.isTokenValid()) {
        // Token expired, user is logged out
        console.log('Token expired');
      }
    }, 1000);
  }
}
```

### Example 6: Observable Subscription Pattern

```typescript
import { Component, OnInit, OnDestroy } from '@angular/core';
import { AuthService } from './services/auth.service';
import { Subscription } from 'rxjs';

@Component({...})
export class HeaderComponent implements OnInit, OnDestroy {
  user$ = this.authService.user$;
  token$ = this.authService.token$;
  
  private subscriptions: Subscription[] = [];

  constructor(private authService: AuthService) {}

  ngOnInit() {
    this.subscriptions.push(
      this.user$.subscribe(user => {
        if (user) {
          console.log('User logged in:', user.username);
        }
      })
    );
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }
}
```

---

## 🛡️ Route Guards

### Using Class-Based Guards

```typescript
import { AuthGuard, RoleGuard } from './guards/auth.guard';

const routes: Routes = [
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [AuthGuard]
  },
  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [RoleGuard],
    data: { requiredRoles: ['admin'] }
  }
];
```

### Using Functional Guards (Modern Angular)

```typescript
import { authGuard, roleGuard } from './guards/auth.guard';

const routes: Routes = [
  {
    path: 'dashboard',
    component: DashboardComponent,
    canActivate: [authGuard]
  },
  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [roleGuard],
    data: { requiredRoles: ['admin'] }
  },
  {
    path: 'reports',
    component: ReportsComponent,
    canActivate: [roleGuard],
    data: { requiredRoles: ['admin', 'analyst'] }
  }
];
```

---

## 📡 HTTP Interceptor Setup

The JWT interceptor automatically adds the Bearer token to all HTTP requests.

### For Modern Angular (v15+):

```typescript
// In your bootstrap or main.ts
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { jwtInterceptor } from './app/interceptors/jwt.interceptor';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, {
  providers: [
    provideHttpClient(
      withInterceptors([jwtInterceptor])
    )
  ]
});
```

### For Module-Based Angular:

```typescript
import { HttpClientModule, HTTP_INTERCEPTORS } from '@angular/common/http';
import { JwtInterceptor } from './app/interceptors/jwt.interceptor';

@NgModule({
  imports: [HttpClientModule],
  providers: [
    { provide: HTTP_INTERCEPTORS, useClass: JwtInterceptor, multi: true }
  ]
})
export class AppModule { }
```

---

## 🔄 Complete Workflow Example

```typescript
import { Component } from '@angular/core';
import { AuthService } from './services/auth.service';
import { ApiService } from './services/api.service';

@Component({...})
export class AppComponent {
  constructor(
    private authService: AuthService,
    private api: ApiService
  ) {}

  async loginAndFetchData() {
    // Step 1: Login
    try {
      const user = await this.authService.login('john', 'password123');
      console.log('Logged in:', user.username);
    } catch (error) {
      console.error('Login failed:', error);
      return;
    }

    // Step 2: Check authentication
    if (!this.authService.isAuthenticated()) {
      console.error('Not authenticated');
      return;
    }

    // Step 3: Check user role
    if (this.authService.hasRole('admin')) {
      console.log('User is admin');
    }

    // Step 4: Make authenticated API call
    const response = await this.api.get('/api/protected-data', true);
    
    if (response.success) {
      console.log('Data:', response.data);
    } else {
      console.error('API Error:', response.error);
    }

    // Step 5: Check token expiry
    const expiresIn = this.authService.getTokenExpiresIn();
    console.log('Token expires in', expiresIn, 'seconds');

    // Step 6: Logout
    this.authService.logout();
    console.log('Logged out');
  }
}
```

---

## 🎯 Best Practices

1. **Always check `requiredAuth` flag** when calling APIs that require authentication
2. **Include role checks** for sensitive operations using `requiredRoles` parameter
3. **Handle 401 errors** - token might be expired
4. **Handle 403 errors** - user doesn't have required role
5. **Use RxJS Observables** for reactive UI updates with `user$` and `token$`
6. **Clean up subscriptions** in `ngOnDestroy` to prevent memory leaks
7. **Monitor token expiry** and warn users before token expires
8. **Store JWT in localStorage** (already done in AuthService)
9. **Never expose JWT in logs** in production
10. **Always use HTTPS** when sending tokens in production

---

## 🔑 Token Structure

JWT tokens are decoded as:

```typescript
{
  sub: "user_id",           // User ID (subject)
  username: "john",         // Username
  role: "admin",            // User role
  iat: 1234567890,          // Issued at (timestamp)
  exp: 1234571490           // Expiration (timestamp)
}
```

---

## ⚠️ Error Handling

### Status Codes

- **401 Unauthorized**: Token is missing, invalid, or expired
- **403 Forbidden**: User authenticated but doesn't have required role
- **4xx Other**: Validation or business logic errors
- **5xx**: Server errors

### Handling Errors in Components

```typescript
async loadAdminData() {
  const response = await this.api.callApi('/api/admin/data', {
    method: 'GET',
    requiredRoles: ['admin']
  });

  if (!response.success) {
    switch (response.status) {
      case 401:
        console.error('Please login again');
        this.authService.logout();
        break;
      case 403:
        console.error('You do not have permission');
        break;
      default:
        console.error(response.error);
    }
  } else {
    console.log(response.data);
  }
}
```

---

## 📝 Migration Checklist

- [ ] Copy AuthService to `src/app/services/auth.service.ts`
- [ ] Copy ApiService to `src/app/services/api.service.ts`
- [ ] Copy Guards to `src/app/guards/auth.guard.ts`
- [ ] Copy Interceptor to `src/app/interceptors/jwt.interceptor.ts`
- [ ] Update `main.ts` to include HTTP interceptors
- [ ] Update route definitions with AuthGuard/RoleGuard
- [ ] Replace AppComponent with updated version
- [ ] Update any components making API calls to use ApiService
- [ ] Test login/logout flow
- [ ] Test role-based access
- [ ] Test token expiration handling

---

For more information, check the inline documentation in the service files.
