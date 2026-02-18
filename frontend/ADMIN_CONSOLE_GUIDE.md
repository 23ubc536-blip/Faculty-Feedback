# Admin Console - Quick Reference Guide

## 🎯 Overview
The Admin Console provides complete management capabilities for the College Faculty Feedback System. Admins can manage students, staff, and other administrators, along with viewing all system users.

---

## 🚀 Accessing the Admin Console

### 1. Login
- Navigate to the application
- Enter your admin username and password
- Click "Sign in"

### 2. Automatic Redirect
- If your role is **ADMIN** (case-insensitive), you'll be automatically redirected to the Admin Console
- The main navigation bar will change to show admin tabs

---

## 📑 Admin Console Tabs & Features

### Tab 1: **All Users**
**View all system users across all roles**

- **Display Information:**
  - User ID
  - Username
  - Role (ADMIN, STAFF, STUDENT)
  - Status (Active/Inactive)
  - Creation Date

- **Features:**
  - Search by username (real-time)
  - Pagination (10 rows per page)
  - Color-coded role badges
  - Filter by status

### Tab 2: **All Admins**
**View all administrator accounts**

- **Display Information:**
  - Admin ID
  - Username
  - Role (ADMIN)
  - Status
  - When created

- **Features:**
  - Search administrators by username
  - View admin creation dates
  - Check active/inactive status
  - Pagination support

### Tab 3: **All Staff**
**View all staff/faculty members**

- **Display Information:**
  - Staff ID
  - Staff Code
  - Full Name
  - Department
  - Associated User ID
  - Status

- **Features:**
  - Search staff by name or code
  - View department assignments
  - Pagination
  - Status indicators

### Tab 4: **Register Student**
**Create new student accounts and records**

**Required Fields:**
1. **Student Name** - Full name of the student
   - *Example: John Doe*

2. **Roll Number** - Unique student identification
   - *Example: BCA2021001*
   - *Note: This becomes the initial username*

3. **Batch Year** - Academic start year (2021-2024 format shows 3-year program)
   - *Example: 2021* (means 2021-2024 batch)
   - Dropdown shows last 6 years

4. **Program/Course** - Degree program
   - *Example: BCA, B.Tech, MCA*
   - Fetched dynamically from database

5. **Section** - Class section assignment
   - *Example: A, B, C*
   - Filtered by selected program and batch year
   - Disabled until program is selected

**Optional Fields:**
- **Current Semester** - Academic level (1-6 for 3-year programs)
  - Auto-calculated if not specified
  - Calculation: (Current Year - Batch Year) × 2

**What Happens on Submit:**
1. New user account created with:
   - Username = Roll Number
   - Password = (bcrypt hashed) Roll Number
   - Role = STUDENT
2. Student record created and linked to user
3. Success confirmation displayed with student ID

**Successful Registration Response:**
```
✓ Student Registered Successfully!
  John Doe has been registered with Roll Number: BCA2021001
  A user account has been created with the roll number as username and password.
```

---

### Tab 5: **Register Staff**
**Add new faculty and staff members**

**Required Fields:**
1. **Staff Code** - Unique identifier
   - *Example: STAFF001, FAC123*
   - Must be unique in system

2. **Staff Name** - Full name
   - *Example: Dr. Jane Smith*

3. **Department** - Academic department
   - *Example: Computer Science, Engineering*
   - Dropdown fetched from database

**What Happens on Submit:**
1. New user account created with:
   - Username = Staff Code
   - Password = Auto-generated secure password
   - Role = STAFF
2. Staff record created with department assignment
3. Success message displayed

**Important:** Share the auto-generated password securely with the staff member.

**Successful Registration Response:**
```
✓ Staff Registered Successfully!
  Dr. Jane Smith has been registered with Code: STAFF001
  A user account has been created with staff code as username.
```

---

### Tab 6: **Create Admin**
**Grant administrative privileges to new users**

**Required Fields:**
1. **Username** - Login identifier
   - Minimum 3 characters
   - Must be unique
   - *Example: admin_user, manager1*

2. **Password** - Account password
   - Minimum 6 characters
   - Password strength meter shows:
     - 🔴 **Weak** - Poor security
     - 🟠 **Fair** - Acceptable
     - 🟡 **Good** - Strong
     - 🟢 **Strong** - Excellent security

3. **Confirm Password** - Verify password entry
   - Must match the password field exactly

**Password Strength Factors:**
- Length (8+ chars, 12+ chars boost strength)
- Lowercase letters [a-z]
- Uppercase letters [A-Z]
- Numbers [0-9]
- Special characters [!@#$%^&*]

**Recommended Password:** `SecurePass123!`

**What Happens on Submit:**
1. New user account created with:
   - Role = ADMIN
   - Password = securely bcrypt hashed
   - Status = Active

2. Success confirmation displayed
3. New admin can immediately access admin console

**Successful Creation Response:**
```
✓ Admin User Created Successfully!
  admin_user has been granted admin privileges.
  This user can now access the admin console and manage the system.
```

---

## 🔑 Key Features

### Search & Filter
- **Real-time Search** - Results update as you type
- **Debounced Search** - Prevents excessive API calls
- **Case-Insensitive** - Find users regardless of case
- **Partial Matching** - Search for part of a name

### Form Validation
- **Real-time Validation** - Errors appear as you type
- **Required Fields** - Marked with red asterisk (*)
- **Field Hints** - Helpful tips below input fields
- **Clear Error Messages** - Specific guidance on what's wrong

### User Feedback
- **Toast Notifications** - Success/error messages top-right
- **Loading States** - "Creating..." message during submission
- **Success Confirmation** - Summary of created records
- **Error Details** - Specific error messages for debugging

### Professional UI
- **Responsive Design** - Works on mobile, tablet, desktop
- **Color-Coded Badges** - Quick visual status recognition
- **Smooth Animations** - Pleasant transitions
- **Dark Mode Ready** - Accessible styling

---

## 📋 Common Tasks & Workflows

### Workflow 1: Onboard New Student Batch
1. Click "Register Student" tab
2. Enter student details one by one
3. System creates user account automatically
4. Share login credentials via secure channel
5. Student can then access feedback system

### Workflow 2: Manage Faculty
1. Click "Register Staff" to add new faculty
2. Click "All Staff" to view existing faculty
3. Use search to find specific staff member
4. Check department assignments

### Workflow 3: Create Additional Admins
1. Click "Create Admin" tab
2. Choose strong username and password
3. Verify password strength meter shows "Strong"
4. Create account
5. Share credentials securely with new admin

### Workflow 4: Monitor User Accounts
1. Click "All Users" to see system overview
2. Search for specific user by username
3. Check creation date and active status
4. View role assignments

---

## ⚙️ System Behavior

### Auto-Calculated Values
- **Student Current Semester:**
  - Formula: `(Current Year - Batch Year) × 2`
  - Example: 2024 - 2021 = 3 years = Semester 6
  - Minimum: Semester 1
  - Maximum: Semester 6 (for 3-year programs)

### Default Credentials
| Type | Username | Password | Change? |
|------|----------|----------|---------|
| Student | Roll No | Roll No (hashed) | Should on first login |
| Staff | Staff Code | Auto-generated | Should on first login |
| Admin | Custom | Custom | At creator's discretion |

### Data Relationships
```
User
├── Student (if role = STUDENT)
│   ├── Program (course enrolled)
│   ├── Section (class assignment)
│   └── Semester (academic level)
├── Staff (if role = STAFF)
│   └── Department (assigned)
└── Admin (if role = ADMIN)
    └── Can manage all above
```

---

## 🔐 Security Notes

✅ **Always:**
- Use strong passwords (8+ chars with mixed case, numbers, special chars)
- Share new credentials via secure channels (encrypted email, in-person)
- Log out when leaving the admin console
- Verify user creation before sending credentials

⚠️ **Never:**
- Share admin credentials in plain text
- Use default passwords permanently
- Leave admin console unattended while logged in
- Store passwords in unsecured locations

---

## 🆘 Troubleshooting

### Problem: "Authorization failed" or "Forbidden"
**Solution:** 
- Check that your user account has ADMIN role
- Ask another admin to verify your role in database
- Log out and log back in

### Problem: Dropdown not showing options
**Solution:**
- Check that records exist in database (programs, departments, etc.)
- Verify FK relationships are correct
- Refresh the page and try again

### Problem: "User already exists" error
**Solution:**
- Username must be unique
- Choose a different username
- Check "All Users" tab to see existing usernames

### Problem: Student/Staff not appearing after creation
**Solution:**
- Wait a moment for page to refresh
- Click the respective tab to refresh list
- Check for error messages in top-right toast

### Problem: Invalid token or session expired
**Solution:**
- Your JWT token has expired
- Log out and log back in to get new token
- Token validity is 24 hours from login

---

## 📞 Getting Help

**For Issues with:**
- **User not seeing records** → Check user role is ADMIN
- **Form validation failing** → Review field hints for requirements
- **API errors** → Check network/backend status
- **Password strength** → Consider special characters
- **Creating users** → Ensure unique username/email

---

## 📊 Admin Statistics (Future)
*Coming Soon:*
- Total users by role
- Active vs inactive accounts
- Student enrollment trends
- Staff department distribution
- Account creation timeline

---

## 🔄 Related Documentation

- **Backend API Docs** → `/docs` endpoint (FastAPI Swagger)
- **Database Schema** → See SQL files in project
- **Authentication Guide** → JWT_BACKEND_IMPLEMENTATION.md
- **Architecture** → ARCHITECTURE.md

---

**Last Updated:** February 2026
**Version:** 1.0
**Status:** ✅ Production Ready
