# Admin Console - API Contract & Data Models

## 📡 API Contract Overview

**Base URL:** `http://127.0.0.1:8000`

**Authentication:** All endpoints (except `/auth/login` and `/auth/refresh`) require:
```
Authorization: Bearer <JWT_TOKEN>
```

**Response Format:**
All endpoints return JSON with status code and data structure.

---

## 🔐 Authentication Endpoints

### 1. POST /auth/login
**Login with username and password**

**Request:**
```json
{
  "username": "string",
  "password": "string"
}
```

**Response (200 OK):**
```json
{
  "user_id": 1,
  "username": "admin_user",
  "role": "ADMIN",
  "is_active": true,
  "created_at": "2024-01-15T10:30:00",
  "message": "Authenticated",
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
}
```

**Error Response (401):**
```json
{
  "detail": "Invalid username or password"
}
```

---

### 2. POST /auth/refresh
**Refresh expired JWT token**

**Request:**
```
Header: Authorization: Bearer <expired_token>
```

**Response (200 OK):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "token_type": "Bearer"
}
```

---

## 📚 Lookup Endpoints (Protected)

### 3. GET /departments
**Get all academic departments**

**Query Parameters:** None

**Response (200 OK):**
```json
[
  {
    "dept_id": 1,
    "dept_name": "Computer Science"
  },
  {
    "dept_id": 2,
    "dept_name": "Information Technology"
  }
]
```

---

### 4. GET /departments/{dept_id}/programs
**Get programs for a specific department**

**Path Parameters:**
- `dept_id` (integer) - Department ID

**Response (200 OK):**
```json
[
  {
    "program_id": 1,
    "dept_id": 1,
    "program_name": "Bachelor of Computer Applications"
  },
  {
    "program_id": 2,
    "dept_id": 1,
    "program_name": "Master of Computer Applications"
  }
]
```

---

### 5. GET /programs
**Get all programs**

**Response (200 OK):**
```json
[
  {
    "program_id": 1,
    "dept_id": 1,
    "program_name": "BCA"
  },
  {
    "program_id": 2,
    "dept_id": 2,
    "program_name": "BTech"
  }
]
```

---

### 6. GET /programs/{program_id}/sections
**Get sections for a specific program**

**Path Parameters:**
- `program_id` (integer) - Program ID

**Response (200 OK):**
```json
[
  {
    "section_id": 1,
    "program_id": 1,
    "section_name": "A",
    "batch_year": 2021
  },
  {
    "section_id": 2,
    "program_id": 1,
    "section_name": "B",
    "batch_year": 2021
  }
]
```

---

### 7. GET /sections
**Get all sections**

**Response (200 OK):**
```json
[
  {
    "section_id": 1,
    "program_id": 1,
    "section_name": "A",
    "batch_year": 2021
  },
  {
    "section_id": 2,
    "program_id": 1,
    "section_name": "B",
    "batch_year": 2021
  }
]
```

---

### 8. GET /semesters
**Get all semesters (1-6 for 3-year programs)**

**Response (200 OK):**
```json
[
  {"sem_id": 1, "sem_name": "Semester 1"},
  {"sem_id": 2, "sem_name": "Semester 2"},
  {"sem_id": 3, "sem_name": "Semester 3"},
  {"sem_id": 4, "sem_name": "Semester 4"},
  {"sem_id": 5, "sem_name": "Semester 5"},
  {"sem_id": 6, "sem_name": "Semester 6"}
]
```

---

## 👨‍🎓 Student Management Endpoints (Admin Only)

### 9. GET /students
**List all students with optional search**

**Query Parameters:**
- `search` (optional) - Search by student name or roll number

**Example:** `GET /students?search=john`

**Response (200 OK):**
```json
[
  {
    "student_id": 1,
    "user_id": 5,
    "reg_no": "BCA2021001",
    "student_name": "John Doe",
    "program_id": 1,
    "section_id": 1,
    "current_sem_id": 4
  },
  {
    "student_id": 2,
    "user_id": 6,
    "reg_no": "BCA2021002",
    "student_name": "Jane Smith",
    "program_id": 1,
    "section_id": 2,
    "current_sem_id": 4
  }
]
```

---

### 10. GET /students/{student_id}
**Get a specific student**

**Path Parameters:**
- `student_id` (integer) - Student ID

**Response (200 OK):**
```json
{
  "student_id": 1,
  "user_id": 5,
  "reg_no": "BCA2021001",
  "student_name": "John Doe",
  "program_id": 1,
  "section_id": 1,
  "current_sem_id": 4
}
```

---

### 11. POST /students
**Create a new student (creates user + student record)**

**Request Body:**
```json
{
  "student_name": "John Doe",
  "reg_no": "BCA2021001",
  "batch_year": 2021,
  "program_id": 1,
  "section_id": 1,
  "current_sem_id": null
}
```

**Field Validation:**
- `student_name` (string, required) - Full name
- `reg_no` (string, required, unique) - Roll number
- `batch_year` (integer, required) - Academic start year
- `program_id` (integer, required) - Exists in Program table
- `section_id` (integer, required) - Exists in Section table
- `current_sem_id` (integer, optional) - Auto-calculated if null

**Response (200 OK):**
```json
{
  "success": true,
  "student_id": 1,
  "user_id": 5
}
```

**Auto-Created User Record:**
- `username` = reg_no (e.g., "BCA2021001")
- `password_hash` = bcrypt(reg_no)
- `role` = "STUDENT"
- `is_active` = true

**Error Response (400):**
```json
{
  "detail": "A user with this roll number already exists"
}
```

---

### 12. PUT /students/{student_id}
**Update student details**

**Path Parameters:**
- `student_id` (integer) - Student ID

**Request Body (all optional):**
```json
{
  "student_name": "Jane Doe",
  "program_id": 2,
  "section_id": 3,
  "current_sem_id": 5
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Student updated successfully"
}
```

---

### 13. DELETE /students/{student_id}
**Delete a student and associated user**

**Path Parameters:**
- `student_id` (integer) - Student ID

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Student deleted successfully"
}
```

**Note:** Also deletes associated UserDetails record

---

## 👨‍💼 Staff Management Endpoints (Admin Only)

### 14. GET /staff
**List all staff with optional search**

**Query Parameters:**
- `search` (optional) - Search by staff name or code

**Response (200 OK):**
```json
[
  {
    "staff_id": 1,
    "user_id": 3,
    "staff_code": "STAFF001",
    "staff_name": "Dr. Jane Smith",
    "dept_id": 1,
    "dept_name": "Computer Science"
  },
  {
    "staff_id": 2,
    "user_id": 4,
    "staff_code": "STAFF002",
    "staff_name": "Prof. John Brown",
    "dept_id": 2,
    "dept_name": "Information Technology"
  }
]
```

---

### 15. GET /staff/{staff_id}
**Get a specific staff member**

**Path Parameters:**
- `staff_id` (integer) - Staff ID

**Response (200 OK):**
```json
{
  "staff_id": 1,
  "user_id": 3,
  "staff_code": "STAFF001",
  "staff_name": "Dr. Jane Smith",
  "dept_id": 1,
  "dept_name": "Computer Science"
}
```

---

### 16. POST /staff
**Create a new staff record (creates user + staff record)**

**Request Body:**
```json
{
  "staff_code": "STAFF001",
  "staff_name": "Dr. Jane Smith",
  "dept_id": 1
}
```

**Field Validation:**
- `staff_code` (string, required, unique) - Identifier
- `staff_name` (string, required) - Full name
- `dept_id` (integer, required) - Exists in Department table

**Response (200 OK):**
```json
{
  "success": true,
  "staff_id": 1,
  "user_id": 3
}
```

**Auto-Created User Record:**
- `username` = staff_code
- `password_hash` = bcrypt(auto_generated_password)
- `role` = "STAFF"
- `is_active` = true

---

### 17. PUT /staff/{staff_id}
**Update staff details**

**Path Parameters:**
- `staff_id` (integer) - Staff ID

**Request Body (all optional):**
```json
{
  "staff_name": "Prof. Jane Smith",
  "dept_id": 2
}
```

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Staff updated successfully"
}
```

---

### 18. DELETE /staff/{staff_id}
**Delete a staff member and associated user**

**Path Parameters:**
- `staff_id` (integer) - Staff ID

**Response (200 OK):**
```json
{
  "success": true,
  "message": "Staff deleted successfully"
}
```

---

## 👥 User Management Endpoints (Admin Only)

### 19. GET /api/admin/users
**List all users with optional search**

**Query Parameters:**
- `search` (optional) - Search by username

**Response (200 OK):**
```json
[
  {
    "user_id": 1,
    "username": "admin_user",
    "role": "ADMIN",
    "is_active": true,
    "created_at": "2024-01-10T08:00:00"
  },
  {
    "user_id": 2,
    "username": "staff_user",
    "role": "STAFF",
    "is_active": true,
    "created_at": "2024-01-12T09:30:00"
  }
]
```

---

### 20. GET /api/admin/admins
**List all admin users**

**Query Parameters:**
- `search` (optional) - Search by username

**Response (200 OK):**
```json
[
  {
    "user_id": 1,
    "username": "admin_user",
    "role": "ADMIN",
    "is_active": true,
    "created_at": "2024-01-10T08:00:00"
  }
]
```

---

### 21. GET /api/admin/staff (in users context)
**List all staff users**

**Response (200 OK):**
```json
[
  {
    "user_id": 3,
    "username": "STAFF001",
    "role": "STAFF",
    "is_active": true,
    "created_at": "2024-01-15T10:00:00"
  }
]
```

---

### 22. POST /users
**Create a new user (admin, staff, or student)**

**Request Body:**
```json
{
  "username": "new_admin",
  "password": "SecurePass123!",
  "role": "ADMIN"
}
```

**Field Validation:**
- `username` (string, required, unique, min 3 chars)
- `password` (string, required, min 6 chars)
- `role` (string, required) - One of: "ADMIN", "STAFF", "STUDENT"

**Response (200 OK):**
```json
{
  "success": true,
  "user_id": 20
}
```

**Error Response (400):**
```json
{
  "detail": "username already exists"
}
```

---

### 23. PUT /users/{user_id}
**Update user (toggle active status, change role)**

**Path Parameters:**
- `user_id` (integer) - User ID

**Request Body (all optional):**
```json
{
  "is_active": false,
  "role": "STAFF"
}
```

**Field Validation:**
- `is_active` (boolean, optional) - true/false
- `role` (string, optional) - One of: "ADMIN", "STAFF", "STUDENT"

**Response (200 OK):**
```json
{
  "success": true,
  "message": "User updated successfully"
}
```

---

### 24. DELETE /users/{user_id}
**Delete a user**

**Path Parameters:**
- `user_id` (integer) - User ID

**Response (200 OK):**
```json
{
  "success": true,
  "message": "User deleted successfully"
}
```

---

### 25. GET /api/admin/stats
**Get admin system statistics**

**Response (200 OK):**
```json
{
  "total_users": 150,
  "active_users": 145,
  "inactive_users": 5,
  "admin_count": 3,
  "user_count": 140,
  "moderator_count": 7
}
```

---

## 🔄 Data Models

### User Model
```typescript
{
  user_id: number;
  username: string;           // Unique
  password_hash: string;      // Bcrypt hashed
  role: "ADMIN" | "STAFF" | "STUDENT";
  is_active: boolean;
  created_at: ISO8601DateTime;
}
```

### Student Model
```typescript
{
  student_id: number;
  user_id: number;            // Foreign key to UserDetails
  reg_no: string;             // Unique, e.g., "BCA2021001"
  student_name: string;
  program_id: number;         // Foreign key to Program
  section_id: number;         // Foreign key to Section
  current_sem_id: number | null;  // Foreign key to Semester (1-6)
}
```

### Staff Model
```typescript
{
  staff_id: number;
  user_id: number;            // Foreign key to UserDetails
  staff_code: string;         // Unique, e.g., "STAFF001"
  staff_name: string;
  dept_id: number;            // Foreign key to Department
}
```

### Department Model
```typescript
{
  dept_id: number;
  dept_name: string;          // Unique, e.g., "Computer Science"
}
```

### Program Model
```typescript
{
  program_id: number;
  dept_id: number;            // Foreign key to Department
  program_name: string;       // e.g., "BCA", "B.Tech"
}
```

### Section Model
```typescript
{
  section_id: number;
  program_id: number;         // Foreign key to Program
  section_name: string;       // e.g., "A", "B", "C"
  batch_year: number;         // Academic start year
}
```

### Semester Model
```typescript
{
  sem_id: number;             // 1-6
  sem_name: string;           // e.g., "Semester 1", "Semester 2"
}
```

---

## ⚠️ HTTP Status Codes

| Code | Meaning | Example |
|------|---------|---------|
| 200 | Success | Student created successfully |
| 400 | Bad Request | Invalid input data |
| 401 | Unauthorized | Missing or invalid token |
| 403 | Forbidden | User lacks required role |
| 404 | Not Found | Student ID doesn't exist |
| 500 | Server Error | Database connection failed |

---

## 🔐 JWT Token Structure

**Header:**
```json
{
  "alg": "HS256",
  "typ": "JWT"
}
```

**Payload:**
```json
{
  "sub": "1",                 // user_id as string
  "username": "admin_user",
  "role": "ADMIN",
  "iat": 1705291400,          // Issued at (Unix timestamp)
  "exp": 1705377800           // Expiration (24 hours later)
}
```

**Token Expiration:** 24 hours from login

---

## 📝 Example API Calls (cURL)

### Login
```bash
curl -X POST http://127.0.0.1:8000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "username": "admin_user",
    "password": "password123"
  }'
```

### Create Student (with auth)
```bash
curl -X POST http://127.0.0.1:8000/students \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE" \
  -d '{
    "student_name": "John Doe",
    "reg_no": "BCA2021001",
    "batch_year": 2021,
    "program_id": 1,
    "section_id": 1
  }'
```

### List Students with Search
```bash
curl -X GET "http://127.0.0.1:8000/students?search=john" \
  -H "Authorization: Bearer YOUR_TOKEN_HERE"
```

---

## 🧪 Testing Checklist

- [ ] All lookup endpoints return correct data
- [ ] Student creation creates both user and student records
- [ ] Staff creation creates both user and staff records
- [ ] Admin creation grants admin role
- [ ] Search filters work correctly
- [ ] Update endpoints modify only specified fields
- [ ] Delete endpoints remove both related and main records
- [ ] Token expiration is handled correctly
- [ ] Invalid tokens return 401
- [ ] Non-admin users cannot access admin endpoints
- [ ] All error codes return correct HTTP status

---

**API Version:** 1.0
**Last Updated:** February 2026
**Authentication:** JWT Bearer Token
**Base URL:** `http://127.0.0.1:8000`
