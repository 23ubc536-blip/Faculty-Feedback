# JWT Authentication Architecture Overview

## 🏗️ System Architecture

```
┌────────────────────────────────────────────────────────────────────┐
│                        ANGULAR APPLICATION                          │
├────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌──────────────────────────────────────────────────────────────┐  │
│  │                     USER COMPONENTS                           │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌──────────────────┐     │  │
│  │  │   Login     │  │  Dashboard  │  │  Admin Panel     │     │  │
│  │  │  Component  │  │  Component  │  │  Component       │     │  │
│  │  └──────┬──────┘  └──────┬──────┘  └────────┬─────────┘     │  │
│  └────────┼──────────────────┼────────────────┼───────────────┘  │
│           │                  │                │                   │
│           ├──────────────────┴────────────────┴─────┐             │
│           │                                        │             │
│  ┌────────▼──────────────────────────────────────┐ │             │
│  │     AuthService (Core)                        │ │             │
│  │  ├─ login()                                   │ │             │
│  │  ├─ logout()                                  │ │             │
│  │  ├─ isAuthenticated()                         │ │             │
│  │  ├─ hasRole()                                 │ │             │
│  │  ├─ getToken()                                │ │             │
│  │  ├─ user$ (Observable)                        │ │             │
│  │  └─ token$ (Observable)                       │ │             │
│  └────────┬──────────────────────────────────────┘ │             │
│           │                    ▲                   │             │
│  ┌────────▼──────────────────┐ │  ┌──────────────▼──────────┐  │
│  │  JwtInterceptor           │ │  │  ApiService             │  │
│  │  ├─ Attach Bearer Token   │ │  │  ├─ callApi()           │  │
│  │  ├─ Handle 401 errors     │ │  │  ├─ get()               │  │
│  │  └─ Auto Logout on fail   │ │  │  ├─ post()              │  │
│  └───────────────────────────┘ │  │  ├─ Role checking       │  │
│                                 │  │  └─ Error handling      │  │
│  ┌──────────────────────────────┼──▼──────────────────────┐  │
│  │  Route Guards                │                         │  │
│  │  ├─ authGuard()              │  ┌─────────────────┐    │  │
│  │  ├─ roleGuard()              │  │ AuthUtilService │    │  │
│  │  └─ CanActivate              │  ├─ Helpers        │    │  │
│  └──────────────────────────────┘  ├─ Audit logging  │    │  │
│                                     │ ├─ Session mgmt │    │  │
│                                     └─────────────────┘    │  │
│                                                            │  │
│  ┌────────────────────────────────────────────────────┐   │  │
│  │  HTTP Layer                                        │   │  │
│  │  ├─ All requests intercepted                      │   │  │
│  │  ├─ JWT token automatically attached              │   │  │
│  │  └─ Errors handled automatically                  │   │  │
│  └──────────────────┬─────────────────────────────────┘   │  │
└─────────────────────┼───────────────────────────────────────┘  │
                      │                                           │
                      │ HTTP Requests with Bearer Token           
                      │ Authorization: Bearer <JWT>              │
                      ▼                                           │
        ┌──────────────────────────────┐                         │
        │   BACKEND API                │                         │
        │   (Python/Flask)             │                         │
        │                              │                         │
        │  ├─ /auth/login              │                         │
        │  │  └─ Returns JWT token     │                         │
        │  ├─ /api/users               │                         │
        │  │  └─ Requires auth         │                         │
        │  ├─ /api/admin/*             │                         │
        │  │  └─ Requires admin role   │                         │
        │  └─ /api/protected/*         │                         │
        │     └─ Requires token       │                         │
        └──────────────────────────────┘                         │
                      ▲                                           │
                      │ HTTP Responses + JWT                      │
                      │ (Errors & Data)                           │
                      └───────────────────────────────────────────┘
```

## 🔄 Authentication Flow

```
┌─────────────────────────────────────────────────────────────────┐
│                    LOGIN PROCESS                                │
│                                                                 │
│ 1. User enters credentials in Login Component                  │
│    username: "john"                                             │
│    password: "secure123"                                        │
│                                                                 │
│ 2. Component calls authService.login()                         │
│    │                                                             │
│ 3. AuthService sends POST to backend                           │
│    POST /auth/login with {username, password}                  │
│    │                                                             │
│ 4. Backend validates and returns JWT token                     │
│    {                                                             │
│      "access_token": "eyJhbGciOiJIUzI1NiIs...",               │
│      "user_id": 123,                                            │
│      "username": "john",                                        │
│      "role": "admin"                                            │
│    }                                                             │
│    │                                                             │
│ 5. AuthService stores token in localStorage                    │
│    localStorage.setItem('auth_token', token)                   │
│    localStorage.setItem('user_info', userData)                 │
│    │                                                             │
│ 6. AuthService emits user$ observable                         │
│    Components subscribe and update UI                          │
│    │                                                             │
│ 7. jwtInterceptor automatically attaches token to all          │
│    subsequent HTTP requests                                     │
│    Authorization: Bearer eyJhbGciOiJIUzI1NiIs...              │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│               PROTECTED API CALL PROCESS                       │
│                                                                 │
│ 1. Component calls apiService.post('/api/users', data)        │
│    │                                                             │
│ 2. ApiService.callApi() checks:                                │
│    ├─ Is user authenticated? ✓                                 │
│    ├─ Does user have required role? ✓                          │
│    │                                                             │
│ 3. ApiService constructs request with JWT interceptor          │
│    Headers: {                                                   │
│      "Content-Type": "application/json",                        │
│      "Authorization": "Bearer <token>"                          │
│    }                                                             │
│    │                                                             │
│ 4. jwtInterceptor intercepts and ensures token is present      │
│    If 401 response: authService.logout() is called             │
│    │                                                             │
│ 5. Request sent to backend with authentication                  │
│    Backend validates token signature and claims                 │
│    │                                                             │
│ 6. Backend returns response (success or error)                  │
│    │                                                             │
│ 7. ApiService returns normalized response:                      │
│    {                                                             │
│      success: true,                                             │
│      data: {...},                                               │
│      status: 200                                                │
│    }                                                             │
│    │                                                             │
│ 8. Component handles response and updates UI                    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│            ROLE-BASED ACCESS CONTROL FLOW                      │
│                                                                 │
│ Scenario: User tries to access admin panel                    │
│                                                                 │
│ 1. User navigates to /admin route                              │
│    │                                                             │
│ 2. Router checks canActivate guards                             │
│    ├─ roleGuard is triggered                                   │
│    │                                                             │
│ 3. roleGuard checks:                                            │
│    ├─ Is user authenticated?                                   │
│    │  └─ NO → Redirect to /login                               │
│    ├─ Does route require specific roles?                       │
│    │  ├─ YES: requiredRoles = ['admin']                        │
│    │  └─ Check authService.hasRole('admin')                    │
│    │                                                             │
│ 4. Role check result:                                           │
│    ├─ User is admin → Allow navigation                         │
│    └─ User is not admin → Redirect to /unauthorized            │
│                                                                 │
│ 5. Component loads with role-filtered content:                │
│    *ngIf="authService.hasRole('admin)" → Show admin section   │
│    *ngIf="authService.hasRole('moderator'" → Show mod section │
│    *ngIf="authService.hasRole('user')" → Show user section    │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────┐
│            TOKEN EXPIRATION & REFRESH FLOW                    │
│                                                                 │
│ 1. Token stored with expiration time (exp claim)              │
│    Token: {                                                     │
│      "sub": "123",                                              │
│      "username": "john",                                        │
│      "exp": 1708000000  (Unix timestamp)                        │
│    }                                                             │
│    │                                                             │
│ 2. AuthService monitors token expiry:                          │
│    ├─ getTokenExpiresIn() - Returns seconds until expiry       │
│    ├─ isTokenValid() - Checks if not expired                   │
│    ├─ AuthUtilService checks every second                      │
│    │                                                             │
│ 3. If token expiring soon (< 5 minutes):                       │
│    ├─ UI displays warning to user                              │
│    ├─ Component can call refreshTokenIfNeeded()                │
│    │                                                             │
│ 4. Token refresh attempt:                                       │
│    ├─ POST /auth/refresh with current token                    │
│    ├─ If success: Store new token                              │
│    ├─ If fail 401: Auto logout                                 │
│    │                                                             │
│ 5. If token expired:                                            │
│    ├─ API returns 401 Unauthorized                             │
│    ├─ Interceptor detects 401                                  │
│    ├─ authService.logout() called                              │
│    ├─ User redirected to login                                 │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## 🔐 Data Flow Diagram

```
User Interface
    │
    ├─ Calls authService.login()
    │        │
    │        ├─ HTTP POST /auth/login
    │        │        │
    │        │        └─ Backend
    │        │
    │        ├─ Response: { access_token, user_id, role, ... }
    │        │
    │        ├─ Store token + user in localStorage
    │        │
    │        ├─ Emit user$ Observable
    │        │        │
    │        │        └─ Components subscribe and update
    │        │
    │        └─ Return UserInfo object
    │
    ├─ Renders user-specific UI
    │
    ├─ Calls apiService.get('/api/data')
    │        │
    │        ├─ Check authentication ✓
    │        │
    │        ├─ Check authorization (roles) ✓
    │        │
    │        ├─ Get token from localStorage
    │        │
    │        ├─ HTTP GET /api/data
    │        │        │
    │        │        ├─ jwtInterceptor adds:
    │        │        │  Authorization: Bearer <token>
    │        │        │
    │        │        └─ Backend validates token
    │        │
    │        ├─ Response with data
    │        │
    │        └─ Return { success, data, error, status }
    │
    └─ Handle response and update UI
```

## 📦 Service Dependencies

```
Components
    │
    ├─ AuthService
    │  ├─ Provides: user$, token$
    │  ├─ Methods: login, logout, hasRole, isAuthenticated
    │  └─ Dependencies: localStorage API
    │
    ├─ ApiService (depends on AuthService)
    │  ├─ Provides: callApi, get, post, put, delete
    │  ├─ Uses: AuthService for token & role check
    │  └─ Dependencies: fetch API
    │
    ├─ AuthUtilService (depends on AuthService, ApiService)
    │  ├─ Provides: isAdmin, refreshTokenIfNeeded, logAction
    │  ├─ Uses: AuthService for auth checks
    │  └─ Uses: ApiService for audit logging
    │
    ├─ Route Guards (depend on AuthService)
    │  ├─ authGuard: Checks authentication
    │  ├─ roleGuard: Checks roles
    │  └─ Uses: Router for navigation
    │
    └─ jwtInterceptor (depends on AuthService)
       ├─ Intercepts all HTTP requests
       ├─ Attaches authorization header
       └─ Handles 401 errors
```

## 🎯 Decision Tree

```
User wants to access a resource
    │
    ├─ Is it a route?
    │  ├─ YES → Check canActivate guards
    │  │       ├─ authGuard/roleGuard runs
    │  │       ├─ Is user authenticated?
    │  │       │  ├─ NO → Redirect to login
    │  │       │  └─ YES → Check role
    │  │       │          ├─ Has required role?
    │  │       │          │  ├─ YES → Allow navigation
    │  │       │          │  └─ NO → Redirect to /unauthorized
    │  │       └─ Component loads
    │  │
    │  └─ NO → Check if it's an API call
    │       ├─ YES → ApiService.callApi()
    │       │    ├─ Is authenticated?
    │       │    │  ├─ NO → Return 401 error
    │       │    │  └─ YES → Check role
    │       │    │         ├─ Has required role?
    │       │    │         │  ├─ NO → Return 403 error
    │       │    │         │  └─ YES → Make request
    │       │    │              ├─ Interceptor adds token
    │       │    │              └─ Backend handles
    │       │    └─ Return response
    │       │
    │       └─ NO → Direct service/data access
    │            └─ Check AuthService directly
```

---

## 🔑 Key Concepts

### 1. **Authentication** vs **Authorization**
- **Authentication**: Who are you? (login)
- **Authorization**: What can you do? (roles)

### 2. **JWT Token Claims**
- `sub`: Subject (user ID)
- `exp`: Expiration time
- `iat`: Issued at
- `role`: User role
- Custom claims as needed

### 3. **Token Storage**
- localStorage: Persists across sessions
- Subject to XSS attacks (use httpOnly in prod)
- Checked on app startup

### 4. **Interceptor Pattern**
- Centralized request/response handling
- Auto-attach token to all requests
- Auto-logout on 401 errors

### 5. **Role-Based Access Control**
- Roles like: admin, moderator, user
- Checked before API calls
- Checked before route navigation
- Checked in template rendering

---

This architecture provides:
✅ Secure authentication flow
✅ Automatic token management
✅ Role-based access control
✅ Centralized error handling
✅ Scalable and maintainable design
