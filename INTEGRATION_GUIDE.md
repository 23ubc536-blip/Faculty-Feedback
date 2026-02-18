# Frontend & Backend JWT Integration Guide

## 🔗 Complete System Overview

```
┌─────────────────────────────────────────────────────────────┐
│                 ANGULAR FRONTEND                             │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  Components call AuthService.login()                         │
│         │                                                     │
│         ├─→ POST /auth/login {username, password}           │
│         │                                                     │
│         ├─ Receive: {                                        │
│         │   "access_token": "jwt...",                       │
│         │   "user_id": 1,                                   │
│         │   "username": "john",                             │
│         │   "role": "admin"                                 │
│         │ }                                                  │
│         │                                                     │
│         ├─ Store token in localStorage                      │
│         ├─ Store user info in localStorage                  │
│         └─ Emit user$ observable                           │
│                                                               │
│  All API calls go through ApiService                        │
│         │                                                     │
│         ├─→ Check authentication ✓                          │
│         ├─→ Check roles ✓                                   │
│         ├─→ Add Bearer token to Authorization header        │
│         └─→ Make HTTP request                               │
│                                                               │
│  jwtInterceptor on every request                            │
│         │                                                     │
│         ├─→ Gets token from localStorage                    │
│         ├─→ Adds: Authorization: Bearer <token>             │
│         ├─→ Handles 401 → logout                            │
│         └─→ Handles 403 → show error                        │
│                                                               │
└─────────────────────────────────────────────────────────────┘
         │
         │ HTTP Requests with Bearer Token
         │
┌─────────────────────────────────────────────────────────────┐
│                FASTAPI BACKEND                               │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  POST /auth/login                                            │
│         ├─→ Validate username/password                      │
│         ├─→ Check user is active                            │
│         ├─→ Generate JWT token (create_access_token)        │
│         ├─→ Token contains: user_id, username, role         │
│         └─→ Return token + user info                        │
│                                                               │
│  Protected GET /api/user/profile                            │
│         ├─→ Check Authorization header present              │
│         ├─→ verify_token() validates JWT                    │
│         │      ├─→ Check signature ✓                        │
│         │      ├─→ Check expiration ✓                       │
│         │      └─→ Decode payload ✓                         │
│         ├─→ Return user profile if valid                    │
│         ├─→ Return 401 if token invalid/expired             │
│         └─→ Return 403 if user lacks role                   │
│                                                               │
│  Admin GET /api/admin/users                                 │
│         ├─→ verify_token() checks JWT validity              │
│         ├─→ require_role("admin") checks role               │
│         ├─→ If role is admin: return all users              │
│         ├─→ If role is not admin: return 403                │
│         └─→ If no token: return 401                         │
│                                                               │
│  Token Refresh POST /auth/refresh                           │
│         ├─→ Validate current token                          │
│         ├─→ Generate new token with extended expiry         │
│         └─→ Return new token                                │
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

## 🚀 Step-by-Step Integration

### Backend Setup (Already Done ✅)

1. **JWT Token Generation** ✅
   - `POST /auth/login` now returns JWT token
   - Token valid for 24 hours
   - Token contains user_id, username, role

2. **Protected Endpoints** ✅
   - All endpoints check Authorization header
   - Token is validated (signature & expiration)
   - 401 error if no/invalid token
   - 403 error if user lacks required role

3. **Role-Based Access** ✅
   - `/api/admin/*` endpoints require admin role
   - `/api/moderator/*` endpoints require moderator/admin
   - Check happens before processing request

### Frontend Setup (Already Done ✅)

1. **AuthService** ✅
   - `login(username, password)` calls backend
   - Receives JWT token from response
   - Stores token in localStorage
   - Emits user$ observable for reactive updates

2. **ApiService** ✅
   - `callApi()` checks authentication before request
   - Checks roles before request
   - Returns 401/403 errors appropriately

3. **HTTP Interceptor** ✅
   - Attaches Bearer token to all requests
   - Handles 401 → calls logout
   - Handles 403 → shows error

---

## 📝 Complete Auth Flow

### 1. User Logs In

**Frontend:**
```typescript
await this.authService.login('john', 'password123');
```

**Backend:**
```
POST /auth/login
{
  "username": "john",
  "password": "password123"
}
```

**Backend Response:**
```json
{
  "user_id": 1,
  "username": "john",
  "role": "admin",
  "is_active": true,
  "created_at": "2024-01-15T10:30:00",
  "message": "Authenticated",
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer"
}
```

**Frontend:**
- Stores token in localStorage
- Stores user info in localStorage
- Emits user$ observable
- Redirects to dashboard

### 2. User Accesses Protected Data

**Frontend:**
```typescript
const response = await this.api.get('/api/user/profile', true);
```

**Frontend → HTTP Interceptor:**
- Gets token from localStorage
- Adds header: `Authorization: Bearer <token>`

**Backend:**
- Receives request with Authorization header
- `verify_token()` validates JWT:
  - Checks signature with JWT_SECRET_KEY
  - Checks expiration time
  - Decodes payload
- Returns user profile or 401 error

**Frontend:**
- Receives response
- ApiService handles 401 → logout
- ApiService handles 403 → show error
- Returns data to component

### 3. User Accesses Admin Area

**Frontend:**
```typescript
const response = await this.api.callApi('/api/admin/users', {
  requiredRoles: ['admin']
});
```

**Frontend Checks:**
- Is user authenticated? → Check authService.isAuthenticated()
- Does user have admin role? → Check authService.hasRole('admin')
- If checks fail: Return 403 error immediately

**Backend:**
- Receives request with Bearer token
- `verify_token()` validates JWT
- `require_role("admin")` checks user role
- If user is admin: Return all users
- If not admin: Return 403 error
- If no token: Return 401 error

### 4. Token Expires

**Frontend (Monitoring):**
- Every second, AuthService checks token expiry
- `getTokenExpiresIn()` returns remaining seconds
- If < 5 minutes: Display warning to user

**User Options:**
- Click "Refresh Token" → `POST /auth/refresh`
- Or wait for token to fully expire
- On next request: 401 error → Auto logout

**Backend Refresh:**
```
POST /auth/refresh
Authorization: Bearer <expired_or_valid_token>
```

Returns new token with fresh 24-hour expiration

---

## 🔑 Key Endpoints for Frontend

### 1. Login
```
POST /auth/login
Content-Type: application/json

{
  "username": "john",
  "password": "password123"
}

Response:
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user_id": 1,
  "username": "john",
  "role": "admin",
  "is_active": true,
  "created_at": "2024-01-15T10:30:00",
  "message": "Authenticated",
  "token_type": "Bearer"
}
```

### 2. Refresh Token
```
POST /auth/refresh
Authorization: Bearer <token>

Response:
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer"
}
```

### 3. Get User Profile
```
GET /api/user/profile
Authorization: Bearer <token>

Response:
{
  "user_id": 1,
  "username": "john",
  "role": "admin",
  "is_active": true,
  "created_at": "2024-01-15T10:30:00"
}
```

### 4. Get All Users (Admin)
```
GET /api/admin/users
Authorization: Bearer <admin_token>

Response:
[
  {
    "user_id": 1,
    "username": "john",
    "role": "admin",
    "is_active": true,
    "created_at": "2024-01-15T10:30:00"
  },
  ...
]
```

### 5. Get Admin Stats
```
GET /api/admin/stats
Authorization: Bearer <admin_token>

Response:
{
  "total_users": 5,
  "active_users": 4,
  "inactive_users": 1,
  "admin_count": 1,
  "user_count": 3,
  "moderator_count": 1
}
```

---

## ✅ Testing Checklist

### Backend Testing

- [ ] Start backend: `python main.py`
- [ ] Visit http://localhost:8000/docs
- [ ] Test POST /auth/login with valid credentials
- [ ] Verify response includes access_token
- [ ] Copy token and test protected endpoint
- [ ] Test with invalid token → 401 error
- [ ] Test admin endpoint with user role → 403 error
- [ ] Test admin endpoint with admin token → success

### Frontend Testing

- [ ] Start frontend: `npm start`
- [ ] Login with valid credentials
- [ ] Check localStorage for token
- [ ] Verify user info is displayed
- [ ] Check browser console for token expiry warnings
- [ ] Navigate to admin page (if admin user)
- [ ] Test API calls with ApiService
- [ ] Test logout
- [ ] Check token is cleared from localStorage

### Integration Testing

- [ ] Frontend login → Backend validates → Token returned
- [ ] Frontend stores token → HttpInterceptor attaches it
- [ ] Frontend calls protected endpoint → Backend validates token
- [ ] Frontend displays role-based UI → Matches user's role
- [ ] Frontend handles 401 → Logs out user
- [ ] Frontend handles 403 → Shows error message
- [ ] Token refresh works → New token received
- [ ] Token expiration → Auto logout happens

---

## 🚀 Starting Both Services

### Terminal 1: Backend
```bash
cd backend
pip install -r requirements.txt  # If not done
python main.py
# Server runs at http://127.0.0.1:8000
```

### Terminal 2: Frontend
```bash
cd frontend
npm install  # If not done
npm start
# App runs at http://localhost:4200
```

### Test the Integration

1. Open http://localhost:4200 in browser
2. Login page appears
3. Enter any valid database username/password
4. Login succeeds → Token received and stored
5. Dashboard shows user info
6. Admin panel (if admin) shows real data from backend
7. All API calls include Bearer token automatically

---

## 🔒 Security Notes

- ✅ Passwords hashed with bcrypt (backend)
- ✅ JWT tokens signed with SECRET_KEY (backend)
- ✅ Tokens expire after 24 hours
- ✅ Token not sent in query params (always in header)
- ✅ HTTPS should be used in production
- ✅ JWT_SECRET_KEY should be strong in production
- ✅ Tokens stored in localStorage (vulnerable to XSS)
- ✅ httpOnly cookies recommended for production

---

## 📚 File References

### Backend
- `backend/main.py` - All endpoints with JWT support
- `backend/JWT_BACKEND_IMPLEMENTATION.md` - Backend documentation

### Frontend
- `frontend/src/app/services/auth.service.ts` - Auth logic
- `frontend/src/app/services/api.service.ts` - API calls
- `frontend/src/app/interceptors/jwt.interceptor.ts` - Token attachment
- `frontend/JWT_AUTHENTICATION_GUIDE.md` - Frontend documentation

---

## 🎉 You're All Set!

The complete JWT authentication system is now integrated:

✅ Frontend captures credentials
✅ Backend validates and generates JWT token
✅ Frontend stores and manages token
✅ Frontend includes token in all API requests
✅ Backend validates token on protected endpoints
✅ Role-based access control works end-to-end
✅ Token expiration is monitored
✅ Automatic logout on token expiry
✅ Token refresh endpoint available

**Start both services and test the complete flow!**
