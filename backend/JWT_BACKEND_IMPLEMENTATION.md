# Backend JWT Authentication Implementation

## 📋 Changes Made

### 1. Updated Dependencies (`requirements.txt`)
Added:
- `PyJWT` - For JWT token generation and verification
- `python-dotenv` - Already there, ensures .env support

### 2. Updated Main Application (`main.py`)

#### New Imports
```python
import jwt
from datetime import timedelta
from fastapi import Depends
from fastapi.security import HTTPBearer, HTTPAuthCredentials
```

#### JWT Configuration
```python
JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "your-secret-key-change-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24
security = HTTPBearer()
```

#### Core JWT Functions
1. **`create_access_token(user_id, username, role)`**
   - Generates JWT token with user claims
   - Token expires in 24 hours
   - Includes: sub (user_id), username, role, iat (issued at), exp (expiration)

2. **`verify_token(credentials)`**
   - Dependency that validates JWT from Authorization header
   - Verifies token signature and expiration
   - Returns decoded payload
   - Returns 401 on invalid/expired tokens

3. **`require_role(*allowed_roles)`**
   - Creates role-checking dependency
   - Validates user has one of allowed roles
   - Returns 403 if user lacks required role

#### Updated Endpoints

**Login Endpoint** (`POST /auth/login`)
- Now returns JWT `access_token` in response
- Token valid for 24 hours
- Response includes: `access_token`, `token_type: "Bearer"`

---

## 🔐 Protected Endpoints

### 1. Token Refresh
```
POST /auth/refresh
Authorization: Bearer <token>
```
- Generates a new token with same claims
- Use when token is about to expire
- Returns: `{ "access_token": "...", "token_type": "Bearer" }`

### 2. User Profile (Authenticated)
```
GET /api/user/profile
Authorization: Bearer <token>
```
- Returns current user's profile
- Requires valid JWT token
- Returns: user_id, username, role, is_active, created_at

### 3. Protected Data (Authenticated)
```
GET /api/protected/data
Authorization: Bearer <token>
```
- Example protected endpoint
- Requires valid JWT token
- Returns user info and message

### 4. Admin Endpoints (Admin Role Required)

**Get All Users**
```
GET /api/admin/users
Authorization: Bearer <admin_token>
```
- List all users
- Admin role required
- Returns: List of all users with details

**Get Admin Stats**
```
GET /api/admin/stats
Authorization: Bearer <admin_token>
```
- System statistics
- Admin role required
- Returns: User counts, active/inactive, role distribution

### 5. Moderator Endpoints (Moderator or Admin)

**Moderator Dashboard**
```
GET /api/moderator/dashboard
Authorization: Bearer <moderator_token>
```
- Moderator-specific data
- Requires moderator or admin role
- Returns: Dashboard features and info

---

## 🔑 JWT Token Structure

The generated token contains these claims:
```json
{
  "sub": "123",                    // User ID (string)
  "username": "john",              // Username
  "role": "admin",                 // User role
  "iat": 1708000000,              // Issued at (timestamp)
  "exp": 1708086400               // Expires at (timestamp, 24 hours later)
}
```

---

## 📡 API Usage Examples

### Example 1: Login & Get Token
```bash
curl -X POST "http://127.0.0.1:8000/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"username":"john","password":"password123"}'
```

Response:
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

### Example 2: Access Protected Endpoint
```bash
curl -X GET "http://127.0.0.1:8000/api/user/profile" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
```

Response:
```json
{
  "user_id": 1,
  "username": "john",
  "role": "admin",
  "is_active": true,
  "created_at": "2024-01-15T10:30:00"
}
```

### Example 3: Access Admin Endpoint
```bash
curl -X GET "http://127.0.0.1:8000/api/admin/users" \
  -H "Authorization: Bearer <admin_token>"
```

Response:
```json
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

### Example 4: Refresh Token
```bash
curl -X POST "http://127.0.0.1:8000/auth/refresh" \
  -H "Authorization: Bearer <current_token>"
```

Response:
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer"
}
```

---

## ⚙️ Installation & Setup

### 1. Install Dependencies
```bash
cd backend
pip install -r requirements.txt
```

### 2. Set Environment Variables (Optional)
```bash
# .env file or command line
export JWT_SECRET_KEY="your-very-secure-secret-key-here"
```

### 3. Run the Server
```bash
python main.py
# or
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

### 4. Test Endpoints
Visit `http://localhost:8000/docs` for interactive Swagger documentation

---

## 🔒 Security Features

✅ **JWT Tokens** - Secure token-based authentication
✅ **Role-Based Access** - Admin, moderator, user roles
✅ **Token Expiration** - 24-hour token validity
✅ **Password Hashing** - bcrypt password verification
✅ **Bearer Scheme** - Standard HTTP authentication
✅ **CORS Enabled** - Works with frontend development servers
✅ **Error Handling** - Clear 401/403 error responses
✅ **Logging** - Audit logging for security events

---

## 🚨 Error Responses

### 401 Unauthorized (No Valid Token)
```json
{
  "detail": "Not authenticated"
}
```

### 401 Token Expired
```json
{
  "detail": "Token has expired"
}
```

### 401 Invalid Token
```json
{
  "detail": "Invalid token"
}
```

### 403 Forbidden (Insufficient Role)
```json
{
  "detail": "Access denied. Required role(s): admin"
}
```

---

## 🔄 Token Lifecycle

1. **Login** → Generate token (valid 24 hours)
2. **Request** → Include in Authorization header
3. **Verify** → Backend validates token signature & expiration
4. **Access** → If valid, process request; if not, return 401
5. **Refresh** → Call /auth/refresh with current token to get new one
6. **Expire** → Token automatically expires after 24 hours

---

## 📝 Adding Protected Endpoints

To create a protected endpoint requiring authentication only:
```python
@app.get("/api/my-endpoint")
def my_endpoint(token: dict = Depends(verify_token)):
    user_id = token.get("user_id")
    username = token.get("username")
    return {"message": f"Hello {username}"}
```

To create an endpoint requiring a specific role:
```python
@app.get("/api/admin-only")
def admin_endpoint(token: dict = Depends(require_role("admin"))):
    return {"message": "Admin area"}
```

To allow multiple roles:
```python
@app.get("/api/moderators")
def moderator_endpoint(token: dict = Depends(require_role("admin", "moderator"))):
    return {"message": "Moderator area"}
```

---

## 🧪 Testing with Frontend

The Angular frontend is now fully configured to work with these endpoints:
1. Login sends credentials → receives JWT token
2. JWT token is stored in localStorage
3. All API calls include Bearer token
4. Token expiry is monitored
5. Expired tokens trigger re-login
6. Role-based UI is rendered based on user role

---

## 📚 Full Endpoint Summary

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| POST | `/auth/login` | ❌ | — | Login & get token |
| POST | `/auth/refresh` | ✅ | — | Refresh token |
| GET | `/api/user/profile` | ✅ | — | Get user profile |
| GET | `/api/protected/data` | ✅ | — | Protected data |
| GET | `/api/admin/users` | ✅ | admin | List all users |
| GET | `/api/admin/stats` | ✅ | admin | System stats |
| GET | `/api/moderator/dashboard` | ✅ | moderator, admin | Dashboard |

---

## ⚡ Next Steps

1. Install updated requirements: `pip install -r requirements.txt`
2. Start the backend: `python main.py`
3. The frontend JWT setup will work seamlessly with these endpoints
4. Test by logging in and making API calls to protected endpoints
5. Customize roles and endpoints as needed for your application

---

All endpoints now support JWT authentication! 🎉
