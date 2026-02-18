# JWT Authentication - Quick Start Guide

## 📦 Installation

All files are already created in your project. No additional npm packages needed!

## 🚀 Quick Setup (5 minutes)

### Step 1: Update Bootstrap (main.ts)

Replace your `src/main.ts` with content from `src/main.example.ts`:

```typescript
import { bootstrapApplication } from '@angular/platform-browser';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { AppComponent } from './app/app.component';
import { jwtInterceptor } from './app/interceptors/jwt.interceptor';

bootstrapApplication(AppComponent, {
  providers: [
    provideHttpClient(
      withInterceptors([jwtInterceptor])
    )
  ]
});
```

### Step 2: Update App Component

Option A: Replace your `app.component.ts` with the updated version from `app.component.updated.ts`

Option B: Or manually add the AuthService integration to your existing component:

```typescript
import { AuthService } from './services/auth.service';

export class AppComponent {
  user$ = this.authService.user$;
  
  constructor(private authService: AuthService) {}

  async onSubmit(e: Event) {
    try {
      await this.authService.login(this.username, this.password);
    } catch (err) {
      this.error = err.message;
    }
  }

  logout() {
    this.authService.logout();
  }
}
```

### Step 3: Set Up Routes

Update your routes with guards (see `routes.example.ts`):

```typescript
import { authGuard, roleGuard } from './guards/auth.guard';

const routes: Routes = [
  { path: 'login', component: LoginComponent },
  { 
    path: 'dashboard', 
    component: DashboardComponent,
    canActivate: [authGuard]
  },
  {
    path: 'admin',
    canActivate: [roleGuard],
    data: { requiredRoles: ['admin'] },
    children: [...]
  }
];
```

## 📝 File Structure

```
src/app/
├── services/
│   ├── auth.service.ts          ✅ Core authentication
│   ├── api.service.ts           ✅ Authenticated API calls
│   └── auth-util.service.ts     ✅ Utility functions
├── guards/
│   └── auth.guard.ts            ✅ Route protection
├── interceptors/
│   └── jwt.interceptor.ts       ✅ Token attachment
├── examples/
│   └── example-auth.component.ts ✅ Full working example
├── app.component.ts             ✅ Updated with auth
├── main.ts                       ✅ Updated bootstrap
├── routes.ts                     ✅ Route configuration
├── JWT_AUTHENTICATION_GUIDE.md   ✅ Complete documentation
└── QUICK_START.md               ✅ This file
```

## 🔐 Usage Examples

### Example 1: Login & Check Auth
```typescript
import { AuthService } from './services/auth.service';

export class MyComponent {
  constructor(private auth: AuthService) {}

  async login() {
    try {
      const user = await this.auth.login('username', 'password');
      console.log('Logged in:', user.username);
    } catch (err) {
      console.error('Login failed');
    }
  }

  checkAuth() {
    if (this.auth.isAuthenticated()) {
      console.log('User is logged in');
    }
  }
}
```

### Example 2: Make Protected API Call
```typescript
import { ApiService } from './services/api.service';

export class MyComponent {
  constructor(private api: ApiService) {}

  async loadData() {
    // Simple authenticated GET
    const response = await this.api.get('/api/users', true);
    
    if (response.success) {
      console.log('Data:', response.data);
    } else {
      console.error('Error:', response.error);
    }
  }

  async createUser() {
    // POST with admin role check
    const response = await this.api.post(
      '/api/users',
      { name: 'John', email: 'john@example.com' },
      true,      // requireAuth
      ['admin']  // requiredRoles
    );

    if (!response.success && response.status === 403) {
      console.error('Admin role required');
    }
  }
}
```

### Example 3: Role-Based UI Rendering
```typescript
import { AuthService } from './services/auth.service';

export class MyComponent {
  isAdmin$ = this.auth.user$.pipe(
    map(user => user?.role === 'admin')
  );

  constructor(private auth: AuthService) {}

  canDelete() {
    return this.auth.hasRole('admin');
  }
}
```

### Example 4: Protected Routes
```typescript
const routes: Routes = [
  {
    path: 'admin',
    component: AdminComponent,
    canActivate: [roleGuard],
    data: { requiredRoles: ['admin'] }
  }
];
```

## 🛠️ Common Tasks

### Check User Role
```typescript
// Single role
if (this.auth.hasRole('admin')) { }

// Multiple roles (any)
if (this.auth.hasAnyRole(['admin', 'moderator'])) { }

// Using utility service
if (this.authUtil.isAdmin()) { }
```

### Get Current User
```typescript
const user = this.auth.getUser();
const username = user?.username;
const role = user?.role;
```

### Monitor Token
```typescript
// Get remaining time
const expiresIn = this.auth.getTokenExpiresIn();

// Check if expired
if (!this.auth.isTokenValid()) {
  this.auth.logout();
}

// Subscribe to user changes
this.auth.user$.subscribe(user => {
  console.log('User changed:', user);
});
```

### Refresh Token
```typescript
const success = await this.authUtil.refreshTokenIfNeeded();
if (!success) {
  // Redirect to login
}
```

## 🚨 Error Handling

```typescript
const response = await this.api.callApi('/api/data', {
  requireAuth: true,
  requiredRoles: ['admin']
});

if (!response.success) {
  switch (response.status) {
    case 401:
      console.error('Unauthorized - please login');
      break;
    case 403:
      console.error('Access denied - insufficient permissions');
      break;
    case 404:
      console.error('Resource not found');
      break;
    default:
      console.error(response.error);
  }
}
```

## 📋 Token Structure

Tokens are JWT with this structure:
```json
{
  "sub": "123",           // User ID
  "username": "john",     // Username
  "role": "admin",        // User role
  "iat": 1234567890,      // Issued at
  "exp": 1234571490       // Expires at (epoch time)
}
```

## ⚙️ Configuration

### API Base URL
Edit `api.service.ts`:
```typescript
private readonly API_BASE_URL = 'http://127.0.0.1:8000';
```

### Token Storage Key
Edit `auth.service.ts`:
```typescript
private readonly TOKEN_KEY = 'auth_token';
private readonly USER_KEY = 'user_info';
```

### Token Expiry Buffer
Edit `auth.service.ts`:
```typescript
// Check if token is expired (with 1 minute buffer)
return expirationTime > currentTime + 60000;
```

## 🧪 Testing

### Test Login Flow
```typescript
// In your component
await this.auth.login('testuser', 'password');
expect(this.auth.isAuthenticated()).toBe(true);
```

### Test Role-Based Access
```typescript
expect(this.auth.hasRole('admin')).toBe(true);
expect(this.auth.hasAnyRole(['admin', 'user'])).toBe(true);
```

### Test API Calls
```typescript
const response = await this.api.get('/api/test', true);
expect(response.success).toBe(true);
```

## 🐛 Troubleshooting

### "Unauthorized" errors on every request
- Check if token is being added to headers
- Verify interceptor is configured correctly
- Check backend expects "Bearer" token format

### "Token expired" after login
- Verify backend returns valid JWT token
- Check system clock is synchronized
- Adjust token expiry buffer if needed

### Role checks not working
- Verify backend returns role in JWT payload
- Check role values match exactly (case-sensitive)
- Confirm token is properly decoded

### Logout not working
- Check localStorage is being cleared
- Verify observables are properly unsubscribed
- Clear browser cache if needed

## 📚 Learn More

See `JWT_AUTHENTICATION_GUIDE.md` for complete documentation.

## ✅ Validation Checklist

- [ ] All service files copied to correct locations
- [ ] `main.ts` updated with jwtInterceptor
- [ ] Routes configured with guards
- [ ] Login component uses AuthService
- [ ] API calls use ApiService
- [ ] Tests verify authentication flow
- [ ] HTTPS configured in production
- [ ] Backend returns valid JWT tokens
- [ ] Token includes user ID and role

## 🎉 You're Ready!

Your application now has:
- ✅ Robust JWT authentication
- ✅ Automatic token management
- ✅ Role-based access control
- ✅ Protected routes
- ✅ Reusable API service
- ✅ Token monitoring
- ✅ Session management

Start building! 🚀
