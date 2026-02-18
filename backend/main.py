import os
import logging
from typing import Optional
from datetime import datetime, timedelta

import pyodbc
import jwt
from fastapi import FastAPI, HTTPException, Depends, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse
from pydantic import BaseModel
import bcrypt
import uvicorn
from dotenv import load_dotenv
load_dotenv()  # reads .env into environment

# Configure logging to always output to console and integrate with uvicorn
def configure_logging():
	root = logging.getLogger()
	# If no handlers are present, add a StreamHandler so logs appear on console
	if not root.handlers:
		handler = logging.StreamHandler()
		handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s %(name)s %(message)s"))
		root.addHandler(handler)
	# Set default level for the root logger
	root.setLevel(logging.INFO)

	# Ensure uvicorn's loggers are at INFO so our messages are visible
	logging.getLogger("uvicorn").setLevel(logging.INFO)
	logging.getLogger("uvicorn.error").setLevel(logging.INFO)
	logging.getLogger("uvicorn.access").setLevel(logging.INFO)


configure_logging()
logger = logging.getLogger(__name__)

# JWT Configuration
JWT_SECRET_KEY = os.environ.get("JWT_SECRET_KEY", "your-secret-key-change-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24  # Token expires in 24 hours

# Connection string should be provided via environment variable `DB_CONN_STR`.
# Defaulted to the exact connection string you provided (Windows Integrated Security):
# Data Source=Z14-55N\SQLEXPRESS;Integrated Security=True;Persist Security Info=False;Pooling=False;MultipleActiveResultSets=False;Encrypt=False;TrustServerCertificate=False;Application Name="SQL Server Management Studio";Command Timeout=0
DB_CONN_STR = os.environ.get(
	"DB_CONN_STR",
	'Data Source=Z14-55N\\SQLEXPRESS;Integrated Security=True;Persist Security Info=False;Pooling=False;MultipleActiveResultSets=False;Encrypt=False;TrustServerCertificate=False;Application Name="SQL Server Management Studio";Command Timeout=0',
)


def get_conn():
	return pyodbc.connect(DB_CONN_STR)


# ============================================================
# JWT Token Utilities
# ============================================================

def create_access_token(user_id: int, username: str, role: str) -> str:
	"""
	Generate a JWT access token with user information.
	
	Args:
		user_id: The user's ID
		username: The user's username
		role: The user's role (e.g., 'admin', 'user', 'moderator')
	
	Returns:
		Encoded JWT token string
	"""
	payload = {
		"sub": str(user_id),
		"username": username,
		"role": role,
		"iat": datetime.utcnow(),
		"exp": datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS),
	}
	return jwt.encode(payload, JWT_SECRET_KEY, algorithm=JWT_ALGORITHM)


def verify_token(authorization: str = Header(None)) -> dict:
	"""
	Verify JWT token from Authorization header.
	
	Args:
		authorization: Authorization header value (e.g., "Bearer <token>")
	
	Returns:
		Decoded token payload
	
	Raises:
		HTTPException: 401 if token is invalid or expired
	"""
	if not authorization:
		raise HTTPException(status_code=401, detail="Missing authorization header")
	
	try:
		# Extract token from "Bearer <token>" format
		parts = authorization.split()
		if len(parts) != 2 or parts[0].lower() != "bearer":
			raise HTTPException(status_code=401, detail="Invalid authorization header format")
		
		token = parts[1]
		payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
		user_id: str = payload.get("sub")
		username: str = payload.get("username")
		role: str = payload.get("role")
		
		if user_id is None or username is None:
			raise HTTPException(status_code=401, detail="Invalid token: missing claims")
		
		return {
			"user_id": int(user_id),
			"username": username,
			"role": role,
		}
	except jwt.ExpiredSignatureError:
		logger.warning("Token expired")
		raise HTTPException(status_code=401, detail="Token has expired")
	except jwt.InvalidTokenError:
		logger.warning("Invalid token provided")
		raise HTTPException(status_code=401, detail="Invalid token")


def require_role(*allowed_roles: str):
	"""
	Create a dependency that checks if the authenticated user has one of the allowed roles.
	
	Args:
		*allowed_roles: One or more required roles
	
	Returns:
		A dependency function that validates role
	
	Example:
		@app.get("/admin/users", dependencies=[Depends(require_role("admin"))])
		def get_users(token: dict = Depends(verify_token)):
			...
	"""
	def role_checker(token: dict = Depends(verify_token)) -> dict:
		user_role = token.get("role") or ''
		# compare roles case-insensitively
		user_role_l = user_role.lower()
		allowed_l = [r.lower() for r in allowed_roles]
		if user_role_l not in allowed_l:
			logger.warning(
				"Access denied for user %s with role %s. Required: %s",
				token.get("username"), user_role, allowed_roles,
			)
			raise HTTPException(
				status_code=403,
				detail=f"Access denied. Required role(s): {', '.join(allowed_roles)}",
			)
		return token
	
	return role_checker



class LoginRequest(BaseModel):
	username: str
	password: str


class ChangePasswordRequest(BaseModel):
	reg_no: str
	old_password: str
	new_password: str


class LoginResponse(BaseModel):
	user_id: int
	username: str
	role: str
	is_active: bool
	created_at: datetime
	message: str
	access_token: str  # JWT token
	token_type: str = "Bearer"


app = FastAPI(
	title="Auth API",
	description="Authentication API with a login endpoint. Use /auth/login to POST credentials.",
	docs_url="/docs",
	redoc_url="/redoc",
	openapi_url="/openapi.json",
)

# Allow CORS for local development (Angular dev server)
app.add_middleware(
	CORSMiddleware,
	allow_origins=[
		"http://localhost:4200",
		"http://127.0.0.1:4200",
		"http://localhost:3000",
		"http://127.0.0.1:3000",
	],
	allow_credentials=True,
	allow_methods=["*"],
	allow_headers=["*"],
)


@app.get("/", include_in_schema=False)
def root():
	return RedirectResponse(url="/docs")


@app.post("/auth/login", response_model=LoginResponse)
def login(req: LoginRequest):
	logger.info("Login attempt for username=%s", req.username)
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute(
			"SELECT user_id, username, password_hash, role, is_active, created_at FROM dbo.UserDetails WHERE username = ?",
			req.username,
		)
		row = cur.fetchone()
		if not row:
			logger.info("No user record found for username=%s", req.username)
			raise HTTPException(status_code=401, detail="Invalid username or password")

		user_id, username, password_hash, role, is_active, created_at = row

		if not is_active:
			logger.info("User %s is not active", username)
			raise HTTPException(status_code=403, detail="User is not active")

		if password_hash is None:
			logger.info("User %s has no password hash", username)
			raise HTTPException(status_code=401, detail="Invalid username or password")

		# Normalize stored hash into bytes (handles str, bytes, memoryview, etc.)
		# Normalize stored hash into bytes (handles str, bytes, memoryview, etc.)
		if isinstance(password_hash, memoryview):
			pw_hash_bytes = password_hash.tobytes()
		elif isinstance(password_hash, bytes):
			pw_hash_bytes = password_hash
		elif isinstance(password_hash, str):
			pw_hash_bytes = password_hash.encode("utf-8")
		else:
			pw_hash_bytes = str(password_hash).encode("utf-8")

		logger.info("Fetched user=%s id=%s hash_type=%s hash_len=%d", username, user_id, type(password_hash).__name__, len(pw_hash_bytes) if pw_hash_bytes is not None else 0)

		# bcrypt.checkpw raises ValueError when the stored hash/salt is malformed.
		# Convert that into a 401 so clients get a consistent response.
		try:
			valid = bcrypt.checkpw(req.password.encode("utf-8"), pw_hash_bytes)
		except ValueError:
			logger.exception("bcrypt ValueError while verifying password for user=%s", username)
			raise HTTPException(status_code=401, detail="Invalid username or password")

		logger.info("Password verification result for user=%s: %s", username, valid)

		if not valid:
			raise HTTPException(status_code=401, detail="Invalid username or password")

		# Generate JWT token
		access_token = create_access_token(
			user_id=int(user_id),
			username=username,
			role=role
		)

		return LoginResponse(
			user_id=int(user_id),
			username=username,
			role=role,
			is_active=bool(is_active),
			created_at=created_at,
			message="Authenticated",
			access_token=access_token,
		)
	finally:
		conn.close()


@app.post("/auth/change-password")
def change_password(req: ChangePasswordRequest):
	"""
	Change password by registration number.

	reg_no maps to UserDetails.username as per current schema usage.
	"""
	reg_no = (req.reg_no or "").strip()
	old_password = req.old_password or ""
	new_password = req.new_password or ""

	if not reg_no:
		raise HTTPException(status_code=400, detail="reg_no is required")
	if not old_password.strip():
		raise HTTPException(status_code=400, detail="old_password is required")
	if not new_password.strip():
		raise HTTPException(status_code=400, detail="new_password is required")
	if old_password == new_password:
		raise HTTPException(status_code=400, detail="new_password must be different from old_password")

	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute(
			"SELECT user_id, password_hash FROM dbo.UserDetails WHERE username = ?",
			reg_no,
		)
		row = cur.fetchone()
		if not row:
			raise HTTPException(status_code=404, detail="Invalid reg_no")

		_, password_hash = row
		if password_hash is None:
			raise HTTPException(status_code=401, detail="Invalid old password")

		if isinstance(password_hash, memoryview):
			pw_hash_bytes = password_hash.tobytes()
		elif isinstance(password_hash, bytes):
			pw_hash_bytes = password_hash
		elif isinstance(password_hash, str):
			pw_hash_bytes = password_hash.encode("utf-8")
		else:
			pw_hash_bytes = str(password_hash).encode("utf-8")

		try:
			is_old_password_valid = bcrypt.checkpw(old_password.encode("utf-8"), pw_hash_bytes)
		except ValueError:
			logger.exception("Malformed password hash for reg_no=%s", reg_no)
			raise HTTPException(status_code=401, detail="Invalid old password")

		if not is_old_password_valid:
			raise HTTPException(status_code=401, detail="Invalid old password")

		hashed = bcrypt.hashpw(new_password.encode("utf-8"), bcrypt.gensalt())
		pw_text = hashed.decode("utf-8")

		cur.execute(
			"UPDATE dbo.UserDetails SET password_hash = ? WHERE username = ?",
			pw_text,
			reg_no,
		)
		conn.commit()

		return {"success": True, "message": "Password updated successfully"}
	finally:
		conn.close()


# ============================================================
# Protected Endpoints - Require JWT Token
# ============================================================

class RefreshTokenRequest(BaseModel):
	"""Request model for token refresh"""
	pass


class TokenRefreshResponse(BaseModel):
	"""Response model for token refresh"""
	access_token: str
	token_type: str = "Bearer"


@app.post("/auth/refresh", response_model=TokenRefreshResponse)
def refresh_token(token: dict = Depends(verify_token)):
	"""
	Refresh the JWT token. Generates a new token with extended expiration.
	
	Requires:
		Authorization header with Bearer token
	
	Returns:
		New JWT token with fresh expiration time
	"""
	logger.info("Token refresh requested for user=%s", token.get("username"))
	
	# Generate a new token with the same claims
	new_token = create_access_token(
		user_id=token.get("user_id"),
		username=token.get("username"),
		role=token.get("role")
	)
	
	return TokenRefreshResponse(
		access_token=new_token,
		token_type="Bearer"
	)


class UserProfile(BaseModel):
	"""User profile response"""
	user_id: int
	username: str
	role: str
	is_active: bool
	created_at: datetime


@app.get("/api/user/profile", response_model=UserProfile)
def get_user_profile(token: dict = Depends(verify_token)):
	"""
	Get authenticated user's profile information.
	
	Requires:
		Authorization header with valid Bearer token
	
	Returns:
		User profile information
	"""
	logger.info("Profile requested by user=%s", token.get("username"))
	
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute(
			"SELECT user_id, username, role, is_active, created_at FROM dbo.UserDetails WHERE user_id = ?",
			token.get("user_id"),
		)
		row = cur.fetchone()
		
		if not row:
			raise HTTPException(status_code=404, detail="User not found")
		
		user_id, username, role, is_active, created_at = row
		
		return UserProfile(
			user_id=int(user_id),
			username=username,
			role=role,
			is_active=bool(is_active),
			created_at=created_at,
		)
	finally:
		conn.close()


@app.get("/api/protected/data")
def protected_data(token: dict = Depends(verify_token)):
	"""
	Example protected endpoint that requires authentication only.
	
	Requires:
		Authorization header with valid Bearer token
	
	Returns:
		Protected data (requires valid token)
	"""
	logger.info("Protected data accessed by user=%s (role=%s)", 
			   token.get("username"), token.get("role"))
	
	return {
		"message": "This is protected data",
		"user_id": token.get("user_id"),
		"username": token.get("username"),
		"timestamp": datetime.utcnow().isoformat(),
	}


# ============================================================
# Admin-Only Endpoints - Require Admin Role
# ============================================================

class UserListItem(BaseModel):
	"""User list item"""
	user_id: int
	username: str
	role: str
	is_active: bool
	created_at: datetime


class AdminStaffItem(BaseModel):
	"""Admin view for staff list combining UserDetails and Staff"""
	user_id: int
	username: str
	role: str
	is_active: bool
	created_at: datetime
	staff_id: int | None = None
	staff_code: str | None = None
	staff_name: str | None = None
	dept_id: int | None = None
	dept_name: str | None = None


@app.get("/api/admin/users", response_model=list[UserListItem])
def get_all_users(token: dict = Depends(require_role("admin")), search: str = ""):
	"""
	Get list of all users with optional search filter. **Admin only.**
	
	Requires:
		Authorization header with valid Bearer token
		User must have 'admin' role
	
	Query Parameters:
		search: Optional search string to filter users by username
	
	Returns:
		List of all users in the system (optionally filtered by search)
	"""
	logger.info("Admin users list requested by admin=%s (search=%s)", token.get("username"), search)
	
	conn = get_conn()
	try:
		cur = conn.cursor()
		if search:
			cur.execute(
				"SELECT user_id, username, role, is_active, created_at FROM dbo.UserDetails WHERE username LIKE ? ORDER BY username",
				f"%{search}%",
			)
		else:
			cur.execute(
				"SELECT user_id, username, role, is_active, created_at FROM dbo.UserDetails ORDER BY user_id"
			)
		rows = cur.fetchall()
		
		users = []
		for row in rows:
			user_id, username, role, is_active, created_at = row
			users.append(
				UserListItem(
					user_id=int(user_id),
					username=username,
					role=role,
					is_active=bool(is_active),
					created_at=created_at,
				)
			)
		
		return users
	finally:
		conn.close()


@app.get("/api/admin/admins", response_model=list[UserListItem])
def get_all_admins(token: dict = Depends(require_role("admin")), search: str = ""):
	"""
	Get list of all admin users with optional search filter. **Admin only.**
	
	Requires:
		Authorization header with valid Bearer token
		User must have 'admin' role
	
	Query Parameters:
		search: Optional search string to filter admins by username
	
	Returns:
		List of all admin users in the system (filtered by role='admin')
	"""
	logger.info("Admin list requested by admin=%s (search=%s)", token.get("username"), search)
	
	conn = get_conn()
	try:
		cur = conn.cursor()
		if search:
			cur.execute(
				"SELECT user_id, username, role, is_active, created_at FROM dbo.UserDetails WHERE role = 'ADMIN' AND username LIKE ? ORDER BY username",
				f"%{search}%",
			)
		else:
			cur.execute(
				"SELECT user_id, username, role, is_active, created_at FROM dbo.UserDetails WHERE role = 'ADMIN' ORDER BY user_id"
			)
		rows = cur.fetchall()
		
		admins = []
		for row in rows:
			user_id, username, role, is_active, created_at = row
			admins.append(
				UserListItem(
					user_id=int(user_id),
					username=username,
					role=role,
					is_active=bool(is_active),
					created_at=created_at,
				)
			)
		
		return admins
	finally:
		conn.close()


@app.get("/api/admin/staff", response_model=list[AdminStaffItem])
def get_all_staff(token: dict = Depends(require_role("admin")), search: str = ""):
	"""
	Get list of all staff users with optional search filter. **Admin only.**
	
	Requires:
		Authorization header with valid Bearer token
		User must have 'admin' role
	
	Query Parameters:
		search: Optional search string to filter staff by username
	
	Returns:
		List of all staff users in the system (filtered by role='staff')
	"""
	logger.info("Staff list requested by admin=%s (search=%s)", token.get("username"), search)

	conn = get_conn()
	try:
		cur = conn.cursor()
		# Join UserDetails -> Staff -> Department to provide staff_name and metadata
		if search:
			cur.execute(
				"""
				SELECT u.user_id, u.username, u.role, u.is_active, u.created_at,
					   s.staff_id, s.staff_code, s.staff_name, s.dept_id, d.dept_name
				FROM dbo.UserDetails u
				LEFT JOIN dbo.Staff s ON u.user_id = s.user_id
				LEFT JOIN dbo.Department d ON s.dept_id = d.dept_id
				WHERE u.role = 'STAFF' AND (u.username LIKE ? OR s.staff_name LIKE ? OR s.staff_code LIKE ?)
				ORDER BY COALESCE(s.staff_name, u.username)
				""",
				f"%{search}%", f"%{search}%", f"%{search}%",
			)
		else:
			cur.execute(
				"""
				SELECT u.user_id, u.username, u.role, u.is_active, u.created_at,
					   s.staff_id, s.staff_code, s.staff_name, s.dept_id, d.dept_name
				FROM dbo.UserDetails u
				LEFT JOIN dbo.Staff s ON u.user_id = s.user_id
				LEFT JOIN dbo.Department d ON s.dept_id = d.dept_id
				WHERE u.role = 'STAFF'
				ORDER BY COALESCE(s.staff_id, u.user_id)
				"""
			)

		rows = cur.fetchall()

		staff_list: list[AdminStaffItem] = []
		for row in rows:
			(user_id, username, role, is_active, created_at,
			 staff_id, staff_code, staff_name, dept_id, dept_name) = row

			staff_list.append(
				AdminStaffItem(
					user_id=int(user_id),
					username=username,
					role=role,
					is_active=bool(is_active),
					created_at=created_at,
					staff_id=int(staff_id) if staff_id is not None else None,
					staff_code=staff_code,
					staff_name=staff_name,
					dept_id=int(dept_id) if dept_id is not None else None,
					dept_name=dept_name,
				)
			)

		return staff_list
	finally:
		conn.close()


class AdminStats(BaseModel):
	"""Admin statistics"""
	total_users: int
	active_users: int
	inactive_users: int
	admin_count: int
	user_count: int
	moderator_count: int


@app.get("/api/admin/stats", response_model=AdminStats)
def get_admin_stats(token: dict = Depends(require_role("admin"))):
	"""
	Get system statistics. **Admin only.**
	
	Requires:
		Authorization header with valid Bearer token
		User must have 'admin' role
	
	Returns:
		System statistics including user counts and roles
	"""
	logger.info("Admin stats requested by admin=%s", token.get("username"))
	
	conn = get_conn()
	try:
		cur = conn.cursor()
		
		# Get total users
		cur.execute("SELECT COUNT(*) FROM dbo.UserDetails")
		total_users = cur.fetchone()[0] or 0
		
		# Get active/inactive counts
		cur.execute("SELECT COUNT(*) FROM dbo.UserDetails WHERE is_active = 1")
		active_users = cur.fetchone()[0] or 0
		
		cur.execute("SELECT COUNT(*) FROM dbo.UserDetails WHERE is_active = 0")
		inactive_users = cur.fetchone()[0] or 0
		
		# Get counts by role
		cur.execute("SELECT COUNT(*) FROM dbo.UserDetails WHERE role = 'admin'")
		admin_count = cur.fetchone()[0] or 0
		
		cur.execute("SELECT COUNT(*) FROM dbo.UserDetails WHERE role = 'user'")
		user_count = cur.fetchone()[0] or 0
		
		cur.execute("SELECT COUNT(*) FROM dbo.UserDetails WHERE role = 'moderator'")
		moderator_count = cur.fetchone()[0] or 0
		
		return AdminStats(
			total_users=total_users,
			active_users=active_users,
			inactive_users=inactive_users,
			admin_count=admin_count,
			user_count=user_count,
			moderator_count=moderator_count,
		)
	finally:
		conn.close()


# ------------------------------------------------------------
# Lookup endpoints used by admin UI
# ------------------------------------------------------------


class DepartmentItem(BaseModel):
	dept_id: int
	dept_name: str


@app.get("/departments", response_model=list[DepartmentItem])
def get_departments(token: dict = Depends(verify_token)):
	"""Return all departments (authenticated users)."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT dept_id, dept_name FROM dbo.Department ORDER BY dept_name")
		rows = cur.fetchall()
		return [DepartmentItem(dept_id=int(r[0]), dept_name=r[1]) for r in rows]
	finally:
		conn.close()


class CreateDepartmentRequest(BaseModel):
	dept_name: str


@app.post("/departments", response_model=DepartmentItem)
def create_department(req: CreateDepartmentRequest, token: dict = Depends(require_role("admin"))):
	"""Create a department (admin only)."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT dept_id FROM dbo.Department WHERE dept_name = ?", req.dept_name)
		if cur.fetchone():
			raise HTTPException(status_code=400, detail="Department already exists")
		cur.execute("INSERT INTO dbo.Department (dept_name) VALUES (?)", req.dept_name)
		conn.commit()
		cur.execute("SELECT TOP 1 dept_id FROM dbo.Department WHERE dept_name = ? ORDER BY dept_id DESC", req.dept_name)
		row = cur.fetchone()
		return DepartmentItem(dept_id=int(row[0]), dept_name=req.dept_name)
	finally:
		conn.close()


class UpdateDepartmentRequest(BaseModel):
	dept_name: Optional[str] = None


@app.put("/departments/{dept_id}")
def update_department(dept_id: int, req: UpdateDepartmentRequest, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT dept_id FROM dbo.Department WHERE dept_id = ?", dept_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Department not found")
		if req.dept_name is None:
			return {"success": True, "message": "No changes provided"}
		cur.execute("UPDATE dbo.Department SET dept_name = ? WHERE dept_id = ?", req.dept_name, dept_id)
		conn.commit()
		return {"success": True}
	finally:
		conn.close()


@app.delete("/departments/{dept_id}")
def delete_department(dept_id: int, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT dept_id FROM dbo.Department WHERE dept_id = ?", dept_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Department not found")
		cur.execute("DELETE FROM dbo.Department WHERE dept_id = ?", dept_id)
		conn.commit()
		return {"success": True}
	finally:
		conn.close()


class ProgramItem(BaseModel):
	program_id: int
	dept_id: int
	program_name: str


@app.get("/api/admin/programs", response_model=list[ProgramItem])
def get_programs(token: dict = Depends(require_role("admin"))):
	"""Return all programs. Admin only."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT program_id, dept_id, program_name FROM dbo.Program ORDER BY program_name")
		rows = cur.fetchall()
		return [ProgramItem(program_id=int(r[0]), dept_id=int(r[1]), program_name=r[2]) for r in rows]
	finally:
		conn.close()


class CreateProgramRequest(BaseModel):
	dept_id: int
	program_name: str


@app.post("/api/admin/programs", response_model=ProgramItem)
def create_program(req: CreateProgramRequest, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT program_id FROM dbo.Program WHERE dept_id = ? AND program_name = ?", req.dept_id, req.program_name)
		if cur.fetchone():
			raise HTTPException(status_code=400, detail="Program already exists for this department")
		cur.execute("INSERT INTO dbo.Program (dept_id, program_name) VALUES (?, ?)", req.dept_id, req.program_name)
		conn.commit()
		cur.execute("SELECT TOP 1 program_id FROM dbo.Program WHERE dept_id = ? AND program_name = ? ORDER BY program_id DESC", req.dept_id, req.program_name)
		row = cur.fetchone()
		return ProgramItem(program_id=int(row[0]), dept_id=req.dept_id, program_name=req.program_name)
	finally:
		conn.close()


class UpdateProgramRequest(BaseModel):
	program_name: Optional[str] = None
	dept_id: Optional[int] = None


@app.put("/api/admin/programs/{program_id}")
def update_program(program_id: int, req: UpdateProgramRequest, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT program_id FROM dbo.Program WHERE program_id = ?", program_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Program not found")
		updates = []
		params = []
		if req.program_name is not None:
			updates.append("program_name = ?")
			params.append(req.program_name)
		if req.dept_id is not None:
			updates.append("dept_id = ?")
			params.append(req.dept_id)
		if not updates:
			return {"success": True, "message": "No changes provided"}
		params.append(program_id)
		cur.execute(f"UPDATE dbo.Program SET {', '.join(updates)} WHERE program_id = ?", params)
		conn.commit()
		return {"success": True}
	finally:
		conn.close()


@app.delete("/api/admin/programs/{program_id}")
def delete_program(program_id: int, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT program_id FROM dbo.Program WHERE program_id = ?", program_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Program not found")
		cur.execute("DELETE FROM dbo.Program WHERE program_id = ?", program_id)
		conn.commit()
		return {"success": True}
	finally:
		conn.close()


class SectionItem(BaseModel):
	section_id: int
	program_id: int
	section_name: str
	batch_year: str | int


@app.get("/sections", response_model=list[SectionItem])
def get_sections(token: dict = Depends(verify_token)):
	"""Return sections."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT section_id, program_id, section_name, batch_year FROM dbo.Section ORDER BY program_id, batch_year, section_name")
		rows = cur.fetchall()
		return [
			SectionItem(section_id=int(r[0]), program_id=int(r[1]), section_name=r[2], batch_year=r[3])
			for r in rows
		]
	finally:
		conn.close()


class SubjectItem(BaseModel):
	subject_id: int
	program_id: int
	subject_code: str
	subject_name: str
	program_name: Optional[str] = None


class CreateSubjectRequest(BaseModel):
	program_id: int
	subject_code: str
	subject_name: str


class UpdateSubjectRequest(BaseModel):
	program_id: Optional[int] = None
	subject_code: Optional[str] = None
	subject_name: Optional[str] = None


@app.get("/subjects", response_model=list[SubjectItem])
def list_subjects(token: dict = Depends(require_role("admin")), search: str = ""):
	"""Return all subjects (admin only)."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		if search:
			cur.execute(
				"""
				SELECT s.subject_id, s.program_id, s.subject_code, s.subject_name,
					   p.program_name
				FROM dbo.Subject s
				LEFT JOIN dbo.Program p ON s.program_id = p.program_id
				WHERE s.subject_name LIKE ? OR s.subject_code LIKE ?
				ORDER BY s.subject_name
				""",
				f"%{search}%", f"%{search}%",
			)
		else:
			cur.execute(
				"""
				SELECT s.subject_id, s.program_id, s.subject_code, s.subject_name,
					   p.program_name
				FROM dbo.Subject s
				LEFT JOIN dbo.Program p ON s.program_id = p.program_id
				ORDER BY s.subject_id
				"""
			)

		rows = cur.fetchall()
		out: list[SubjectItem] = []
		for r in rows:
			out.append(
				SubjectItem(
					subject_id=int(r[0]),
					program_id=int(r[1]),
					subject_code=r[2],
					subject_name=r[3],
					program_name=r[4],
				)
			)
		return out
	finally:
		conn.close()


@app.post("/subjects")
def create_subject(req: CreateSubjectRequest, token: dict = Depends(require_role("admin"))):
	"""Create a subject (admin only)."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		# check uniqueness (program_id, sem_id, subject_code)
		cur.execute(
			"SELECT subject_id FROM dbo.Subject WHERE program_id = ? AND subject_code = ?",
			req.program_id,
			req.subject_code,
		)
		if cur.fetchone():
			raise HTTPException(status_code=400, detail="Subject with this code already exists for the program")

		cur.execute(
			"INSERT INTO dbo.Subject (program_id, subject_code, subject_name) VALUES (?, ?, ?)",
			req.program_id,
			req.subject_code,
			req.subject_name,
		)
		conn.commit()
		cur.execute("SELECT TOP 1 subject_id FROM dbo.Subject WHERE program_id = ? AND subject_code = ? ORDER BY subject_id DESC", req.program_id, req.subject_code)
		row = cur.fetchone()
		return {"success": True, "subject_id": int(row[0]) if row else None}
	finally:
		conn.close()


@app.put("/subjects/{subject_id}")
def update_subject(subject_id: int, req: UpdateSubjectRequest, token: dict = Depends(require_role("admin"))):
	"""Update subject (admin only)."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT subject_id FROM dbo.Subject WHERE subject_id = ?", subject_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Subject not found")

		updates = []
		params = []
		if req.program_id is not None:
			updates.append("program_id = ?")
			params.append(req.program_id)
		if req.subject_code is not None:
			updates.append("subject_code = ?")
			params.append(req.subject_code)
		if req.subject_name is not None:
			updates.append("subject_name = ?")
			params.append(req.subject_name)

		if not updates:
			return {"success": True, "message": "No changes provided"}

		params.append(subject_id)
		query = f"UPDATE dbo.Subject SET {', '.join(updates)} WHERE subject_id = ?"
		cur.execute(query, params)
		conn.commit()
		return {"success": True}
	finally:
		conn.close()


@app.delete("/subjects/{subject_id}")
def delete_subject(subject_id: int, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT subject_id FROM dbo.Subject WHERE subject_id = ?", subject_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Subject not found")
		cur.execute("DELETE FROM dbo.Subject WHERE subject_id = ?", subject_id)
		conn.commit()
		return {"success": True}
	finally:
		conn.close()


@app.get("/programs/{program_id}/subjects", response_model=list[SubjectItem])
def get_subjects_by_program(program_id: int, token: dict = Depends(verify_token)):
	"""Return subjects for a specific program."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute(
			"SELECT subject_id, program_id, subject_code, subject_name FROM dbo.Subject WHERE program_id = ? ORDER BY subject_name",
			program_id,
		)
		rows = cur.fetchall()
		return [
			SubjectItem(subject_id=int(r[0]), program_id=int(r[1]), subject_code=r[2], subject_name=r[3])
			for r in rows
		]
	finally:
		conn.close()


class CreateSectionRequest(BaseModel):
	program_id: int
	section_name: str
	batch_year: str | int


@app.post("/sections", response_model=SectionItem)
def create_section(req: CreateSectionRequest, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		cur = conn.cursor()
		# normalize batch_year to a range string like '2023-2026'
		batch_val = normalize_batch_year(req.batch_year)
		cur.execute("SELECT section_id FROM dbo.Section WHERE program_id = ? AND batch_year = ? AND section_name = ?", req.program_id, batch_val, req.section_name)
		if cur.fetchone():
			raise HTTPException(status_code=400, detail="Section already exists for this program and batch")
		cur.execute("INSERT INTO dbo.Section (program_id, section_name, batch_year) VALUES (?, ?, ?)", req.program_id, req.section_name, batch_val)
		conn.commit()
		cur.execute("SELECT TOP 1 section_id FROM dbo.Section WHERE program_id = ? AND batch_year = ? AND section_name = ? ORDER BY section_id DESC", req.program_id, batch_val, req.section_name)
		row = cur.fetchone()
		return SectionItem(section_id=int(row[0]), program_id=req.program_id, section_name=req.section_name, batch_year=batch_val)
	finally:
		conn.close()


class UpdateSectionRequest(BaseModel):
	section_name: Optional[str] = None
	batch_year: Optional[str | int] = None
	program_id: Optional[int] = None


@app.put("/sections/{section_id}")
def update_section(section_id: int, req: UpdateSectionRequest, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT section_id FROM dbo.Section WHERE section_id = ?", section_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Section not found")
		updates = []
		params = []
		if req.section_name is not None:
			updates.append("section_name = ?")
			params.append(req.section_name)
		if req.batch_year is not None:
			updates.append("batch_year = ?")
			params.append(normalize_batch_year(req.batch_year))
		if req.program_id is not None:
			updates.append("program_id = ?")
			params.append(req.program_id)
		if not updates:
			return {"success": True, "message": "No changes provided"}
		params.append(section_id)
		cur.execute(f"UPDATE dbo.Section SET {', '.join(updates)} WHERE section_id = ?", params)
		conn.commit()
		return {"success": True}
	finally:
		conn.close()


@app.delete("/sections/{section_id}")
def delete_section(section_id: int, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT section_id FROM dbo.Section WHERE section_id = ?", section_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Section not found")
		cur.execute("DELETE FROM dbo.Section WHERE section_id = ?", section_id)
		conn.commit()
		return {"success": True}
	finally:
		conn.close()


@app.get("/departments/{dept_id}/programs", response_model=list[ProgramItem])
def get_programs_by_department(dept_id: int, token: dict = Depends(verify_token)):
	"""Return programs for a specific department."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT program_id, dept_id, program_name FROM dbo.Program WHERE dept_id = ? ORDER BY program_name", dept_id)
		rows = cur.fetchall()
		return [ProgramItem(program_id=int(r[0]), dept_id=int(r[1]), program_name=r[2]) for r in rows]
	finally:
		conn.close()


@app.get("/programs/{program_id}/sections", response_model=list[SectionItem])
def get_sections_by_program(program_id: int, token: dict = Depends(verify_token)):
	"""Return sections for a specific program."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute(
			"SELECT section_id, program_id, section_name, batch_year FROM dbo.Section WHERE program_id = ? ORDER BY batch_year, section_name",
			program_id
		)
		rows = cur.fetchall()
		return [
			SectionItem(section_id=int(r[0]), program_id=int(r[1]), section_name=r[2], batch_year=r[3])
			for r in rows
		]
	finally:
		conn.close()



# ------------------------------------------------------------
# Create resources (admin-only)
# ------------------------------------------------------------


class CreateStudentRequest(BaseModel):
	student_name: str
	reg_no: str
	program_id: int
	section_id: int
	batch_year: str | int  # accepts int (e.g. 2024) or range string (e.g. "2023-2026")
	current_sem_id: Optional[int] = None


def calculate_current_semester(batch_year) -> int:
	"""
	Calculate current semester from a batch_year which may be int or a string like "2023-2026".
	Returns semester number (min 1, capped at 6).
	"""
	current_year = datetime.now().year
	start_year = None
	try:
		if isinstance(batch_year, int):
			start_year = int(batch_year)
		elif isinstance(batch_year, str):
			# parse leading 4-digit year if provided like "2023-2026"
			parts = batch_year.split("-")
			start_year = int(parts[0])
	except Exception:
		start_year = None

	if start_year is None:
		return 1

	years_since_batch = current_year - start_year
	current_sem = min(years_since_batch * 2, 6)
	return max(1, current_sem)


def normalize_batch_year(batch_year) -> str | None:
	"""Normalize batch_year input to a range string like '2024-2027'.

	Accepts int or str. Returns None if input is None.
	"""
	if batch_year is None:
		return None
	try:
		if isinstance(batch_year, int):
			start = int(batch_year)
			return f"{start}-{start+3}"
		if isinstance(batch_year, str):
			b = batch_year.strip()
			# if already a range like '2023-2026'
			if len(b) == 9 and b[4] == '-' and b[:4].isdigit() and b[5:].isdigit():
				return b
			# if single year like '2024'
			if len(b) == 4 and b.isdigit():
				start = int(b)
				return f"{start}-{start+3}"
			# fallback: try to split and parse first part
			parts = b.split('-')
			if parts and parts[0].isdigit():
				start = int(parts[0])
				return f"{start}-{start+3}"
			return b
	except Exception:
		return str(batch_year)


class CreateStaffRequest(BaseModel):
	staff_code: str
	staff_name: str
	dept_id: int


class CreateUserRequest(BaseModel):
	username: str
	password: str
	role: str = "ADMIN"


@app.post("/students")
def create_student(req: CreateStudentRequest, token: dict = Depends(require_role("admin"))):
	"""Create a new student (admin only)."""
	conn = get_conn()
	try:
		cur = conn.cursor()

		# Normalize batch_year and calculate current_sem_id if not provided
		batch_str = normalize_batch_year(req.batch_year)
		current_sem_id = req.current_sem_id
		if current_sem_id is None:
			# calculate using normalized batch string (or original value)
			current_sem_id = calculate_current_semester(req.batch_year)

		# First, create a user record for this student using reg_no as username
		# Default password is the rollno (bcrypt-hashed)
		# Ensure username (reg_no) does not already exist
		cur.execute("SELECT user_id FROM dbo.UserDetails WHERE username = ?", req.reg_no)
		if cur.fetchone():
			raise HTTPException(status_code=400, detail="A user with this roll number already exists")

		hashed = bcrypt.hashpw(req.reg_no.encode("utf-8"), bcrypt.gensalt())
		pw_text = hashed.decode("utf-8")

		# Insert user
		cur.execute(
			"INSERT INTO dbo.UserDetails (username, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, ?)",
			req.reg_no,
			pw_text,
			"STUDENT",
			1,
			datetime.utcnow(),
		)
		conn.commit()

		# Retrieve created user_id
		cur.execute("SELECT TOP 1 user_id FROM dbo.UserDetails WHERE username = ? ORDER BY user_id DESC", req.reg_no)
		row = cur.fetchone()
		if not row:
			raise HTTPException(status_code=500, detail="Failed to create user record for student")
		user_id = int(row[0])

		# Now insert student record linking to the created user_id and save normalized batch_year (string)
		cur.execute(
			"INSERT INTO dbo.Student (user_id, reg_no, student_name, program_id, section_id, batch_year, current_sem_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
			user_id,
			req.reg_no,
			req.student_name,
			req.program_id,
			req.section_id,
			batch_str,
			current_sem_id,
		)
		conn.commit()

		# Fetch created student_id
		cur.execute("SELECT TOP 1 student_id FROM dbo.Student WHERE reg_no = ? ORDER BY student_id DESC", req.reg_no)
		row = cur.fetchone()
		student_id = int(row[0]) if row else None

		return {"success": True, "student_id": student_id, "user_id": user_id}
	except HTTPException:
		# re-raise client errors
		raise
	except Exception:
		# Roll back if possible and provide a generic error
		try:
			conn.rollback()
		except Exception:
			pass
		logger.exception("Failed to create student and user")
		raise HTTPException(status_code=500, detail="Failed to create student")
	finally:
		conn.close()


@app.post("/staff")
def create_staff(req: CreateStaffRequest, token: dict = Depends(require_role("admin"))):
	"""Create a new staff record (admin only)."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		
		# Generate a temporary password for the staff
		pw_text = os.urandom(12)
		pw_hash = bcrypt.hashpw(pw_text, bcrypt.gensalt())
		
		# First, create a user record in UserDetails table
		cur.execute(
			"INSERT INTO dbo.UserDetails (username, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, ?)",
			req.staff_code,
			pw_hash,
			"STAFF",
			1,
			datetime.utcnow(),
		)
		conn.commit()
		
		# Retrieve created user_id
		cur.execute("SELECT TOP 1 user_id FROM dbo.UserDetails WHERE username = ? ORDER BY user_id DESC", req.staff_code)
		row = cur.fetchone()
		if not row:
			raise HTTPException(status_code=500, detail="Failed to create user record for staff")
		user_id = int(row[0])
		
		# Now insert staff record linking to the created user_id
		cur.execute(
			"INSERT INTO dbo.Staff (user_id, staff_code, staff_name, dept_id) VALUES (?, ?, ?, ?)",
			user_id,
			req.staff_code,
			req.staff_name,
			req.dept_id,
		)
		conn.commit()
		
		# Fetch created staff_id
		cur.execute("SELECT TOP 1 staff_id FROM dbo.Staff WHERE staff_code = ? ORDER BY staff_id DESC", req.staff_code)
		row = cur.fetchone()
		staff_id = int(row[0]) if row else None
		
		return {"success": True, "staff_id": staff_id, "user_id": user_id}
	except HTTPException:
		# re-raise client errors
		raise
	except Exception:
		# Roll back if possible and provide a generic error
		try:
			conn.rollback()
		except Exception:
			pass
		logger.exception("Failed to create staff and user")
		raise HTTPException(status_code=500, detail="Failed to create staff")
	finally:
		conn.close()


@app.post("/users")
def create_user(req: CreateUserRequest, token: dict = Depends(require_role("admin"))):
	"""Create a new user (admin only).

	Stores bcrypt password hash and returns created user id.
	"""
	# Basic validation
	if not req.username or not req.password:
		raise HTTPException(status_code=400, detail="username and password required")

	conn = get_conn()
	try:
		cur = conn.cursor()
		# check existing
		cur.execute("SELECT user_id FROM dbo.UserDetails WHERE username = ?", req.username)
		if cur.fetchone():
			raise HTTPException(status_code=400, detail="username already exists")

		hashed = bcrypt.hashpw(req.password.encode("utf-8"), bcrypt.gensalt())
		pw_text = hashed.decode("utf-8")

		cur.execute(
			"INSERT INTO dbo.UserDetails (username, password_hash, role, is_active, created_at) VALUES (?, ?, ?, ?, ?)",
			req.username,
			pw_text,
			req.role.upper(),
			1,
			datetime.utcnow(),
		)
		conn.commit()
		cur.execute("SELECT TOP 1 user_id FROM dbo.UserDetails WHERE username = ? ORDER BY user_id DESC", req.username)
		row = cur.fetchone()
		return {"success": True, "user_id": int(row[0]) if row else None}
	finally:
		conn.close()


# ============================================================
# Moderator-Only Endpoints
# ============================================================

@app.get("/semesters", response_model=list[dict])
def get_semesters(token: dict = Depends(verify_token)):
	"""Return all semesters (authenticated users)."""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT sem_id, sem_name FROM dbo.Semester ORDER BY sem_id")
		rows = cur.fetchall()
		return [{"sem_id": int(r[0]), "sem_name": r[1]} for r in rows]
	finally:
		conn.close()


	# ------------------------------------------------------------
# Teaching Assignment Endpoints
# ------------------------------------------------------------

class TeachingAssignmentItem(BaseModel):
	assign_id: int
	program_id: int
	program_name: Optional[str] = None
	sem_id: int
	sem_name: Optional[str] = None
	section_id: int
	section_name: Optional[str] = None
	subject_id: int
	subject_name: Optional[str] = None
	staff_id: int
	staff_name: Optional[str] = None
	batch_year: Optional[str | int] = None
	is_active: bool


class CreateTeachingAssignmentRequest(BaseModel):
	program_id: int
	sem_id: int
	section_id: Optional[int] = None
	subject_id: int
	staff_id: int
	batch_year: Optional[str | int] = None
	is_active: Optional[bool] = True


class UpdateTeachingAssignmentRequest(BaseModel):
	program_id: Optional[int] = None
	sem_id: Optional[int] = None
	section_id: Optional[int] = None
	subject_id: Optional[int] = None
	staff_id: Optional[int] = None
	batch_year: Optional[str | int] = None
	is_active: Optional[bool] = None


@app.get("/teaching-assignments", response_model=list[TeachingAssignmentItem])
def list_teaching_assignments(token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		logger.info("list_teaching_assignments called by user=%s", token.get("username"))
		cur = conn.cursor()
		query = (
			"""
			SELECT a.assign_id, a.program_id, p.program_name,
				   a.sem_id, sem.sem_name,
				   a.section_id, sec.section_name,
				   a.subject_id, subj.subject_name,
				   a.staff_id, st.staff_name,
				   a.batch_year,
				   a.is_active
			FROM dbo.Teaching_Assignment a
			LEFT JOIN dbo.Program p ON a.program_id = p.program_id
			LEFT JOIN dbo.Semester sem ON a.sem_id = sem.sem_id
			LEFT JOIN dbo.Section sec ON a.section_id = sec.section_id
			LEFT JOIN dbo.Subject subj ON a.subject_id = subj.subject_id
			LEFT JOIN dbo.Staff st ON a.staff_id = st.staff_id
			ORDER BY a.assign_id
			"""
		)
		logger.debug("Executing SQL for list_teaching_assignments")
		cur.execute(query)
		rows = cur.fetchall()
		out: list[TeachingAssignmentItem] = []
		for r in rows:
			out.append(
				TeachingAssignmentItem(
					assign_id=int(r[0]),
					program_id=int(r[1]) if r[1] is not None else None,
					program_name=r[2],
					sem_id=int(r[3]) if r[3] is not None else None,
					sem_name=r[4],
					section_id=int(r[5]) if r[5] is not None else None,
					section_name=r[6],
					subject_id=int(r[7]) if r[7] is not None else None,
					subject_name=r[8],
					staff_id=int(r[9]) if r[9] is not None else None,
					staff_name=r[10],
					batch_year=r[11],
					is_active=bool(r[12]),
				)
			)
		logger.info("list_teaching_assignments returning %d items", len(out))
		return out
	except HTTPException:
		# re-raise known HTTP errors
		raise
	except Exception:
		logger.exception("Unexpected error in list_teaching_assignments")
		raise HTTPException(status_code=500, detail="Failed to list teaching assignments")
	finally:
		conn.close()


@app.post("/teaching-assignments")
def create_teaching_assignment(req: CreateTeachingAssignmentRequest, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		logger.info("create_teaching_assignment called by user=%s payload=%s", token.get("username"), req.dict())
		cur = conn.cursor()
		# If section_id not provided, pick the first section for the program (so UI can omit section)
		section_id = req.section_id
		if section_id is None:
			cur.execute("SELECT TOP 1 section_id FROM dbo.Section WHERE program_id = ? ORDER BY section_id", req.program_id)
			row = cur.fetchone()
			if not row:
				logger.warning("No section found for program_id=%s", req.program_id)
				raise HTTPException(status_code=400, detail="No section found for selected program; please create a section first or provide section_id")
			section_id = int(row[0])

		# enforce unique constraint similar to DB
		logger.debug("Checking existing assignment for program=%s sem=%s section=%s subject=%s staff=%s", req.program_id, req.sem_id, section_id, req.subject_id, req.staff_id)
		cur.execute(
			"SELECT assign_id FROM dbo.Teaching_Assignment WHERE program_id = ? AND sem_id = ? AND section_id = ? AND subject_id = ? AND staff_id = ?",
			req.program_id, req.sem_id, section_id, req.subject_id, req.staff_id,
		)
		if cur.fetchone():
			logger.info("Duplicate assignment prevented for program=%s sem=%s section=%s subject=%s staff=%s", req.program_id, req.sem_id, section_id, req.subject_id, req.staff_id)
			raise HTTPException(status_code=400, detail="Teaching assignment already exists")

		# normalize batch_year before storing (accepts int or range string)
		batch_val = normalize_batch_year(req.batch_year)

		cur.execute(
			"INSERT INTO dbo.Teaching_Assignment (program_id, sem_id, section_id, subject_id, staff_id, batch_year, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)",
			req.program_id, req.sem_id, section_id, req.subject_id, req.staff_id, batch_val, 1 if req.is_active else 0,
		)
		conn.commit()
		cur.execute("SELECT TOP 1 assign_id FROM dbo.Teaching_Assignment WHERE program_id = ? AND sem_id = ? AND section_id = ? AND subject_id = ? AND staff_id = ? ORDER BY assign_id DESC",
					req.program_id, req.sem_id, section_id, req.subject_id, req.staff_id)
		row = cur.fetchone()
		assign_id = int(row[0]) if row else None
		logger.info("Created teaching assignment assign_id=%s by user=%s", assign_id, token.get("username"))
		return {"success": True, "assign_id": assign_id}
	except HTTPException:
		raise
	except Exception:
		logger.exception("Unexpected error in create_teaching_assignment")
		raise HTTPException(status_code=500, detail="Failed to create teaching assignment")
	finally:
		conn.close()


@app.put("/teaching-assignments/{assign_id}")
def update_teaching_assignment(assign_id: int, req: UpdateTeachingAssignmentRequest, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		logger.info("update_teaching_assignment called by user=%s assign_id=%s payload=%s", token.get("username"), assign_id, req.dict())
		cur = conn.cursor()
		cur.execute("SELECT assign_id FROM dbo.Teaching_Assignment WHERE assign_id = ?", assign_id)
		if not cur.fetchone():
			logger.warning("Assignment not found assign_id=%s", assign_id)
			raise HTTPException(status_code=404, detail="Teaching assignment not found")

		updates = []
		params = []
		if req.program_id is not None:
			updates.append("program_id = ?")
			params.append(req.program_id)
		if req.sem_id is not None:
			updates.append("sem_id = ?")
			params.append(req.sem_id)
		if req.section_id is not None:
			updates.append("section_id = ?")
			params.append(req.section_id)
		if req.subject_id is not None:
			updates.append("subject_id = ?")
			params.append(req.subject_id)
		if req.staff_id is not None:
			updates.append("staff_id = ?")
			params.append(req.staff_id)
		if req.batch_year is not None:
			updates.append("batch_year = ?")
			params.append(normalize_batch_year(req.batch_year))
		if req.is_active is not None:
			updates.append("is_active = ?")
			params.append(1 if req.is_active else 0)

		if not updates:
			logger.info("No updates provided for assign_id=%s", assign_id)
			return {"success": True, "message": "No changes provided"}

		params.append(assign_id)
		query = f"UPDATE dbo.Teaching_Assignment SET {', '.join(updates)} WHERE assign_id = ?"
		logger.debug("Executing update: %s params=%s", query, params)
		cur.execute(query, params)
		conn.commit()
		logger.info("Updated teaching assignment assign_id=%s", assign_id)
		return {"success": True}
	except HTTPException:
		raise
	except Exception:
		logger.exception("Unexpected error in update_teaching_assignment assign_id=%s", assign_id)
		raise HTTPException(status_code=500, detail="Failed to update teaching assignment")
	finally:
		conn.close()


@app.delete("/teaching-assignments/{assign_id}")
def delete_teaching_assignment(assign_id: int, token: dict = Depends(require_role("admin"))):
	conn = get_conn()
	try:
		logger.info("delete_teaching_assignment called by user=%s assign_id=%s", token.get("username"), assign_id)
		cur = conn.cursor()
		cur.execute("SELECT assign_id FROM dbo.Teaching_Assignment WHERE assign_id = ?", assign_id)
		if not cur.fetchone():
			logger.warning("Attempt to delete non-existent assign_id=%s", assign_id)
			raise HTTPException(status_code=404, detail="Teaching assignment not found")
		cur.execute("DELETE FROM dbo.Teaching_Assignment WHERE assign_id = ?", assign_id)
		conn.commit()
		logger.info("Deleted teaching assignment assign_id=%s", assign_id)
		return {"success": True}
	except HTTPException:
		raise
	except Exception:
		logger.exception("Unexpected error in delete_teaching_assignment assign_id=%s", assign_id)
		raise HTTPException(status_code=500, detail="Failed to delete teaching assignment")
	finally:
		conn.close()


# ============================================================
# Student CRUD Endpoints (admin-only)
# ============================================================

class StudentResponse(BaseModel):
	student_id: int
	user_id: int
	reg_no: str
	student_name: str
	program_id: int
	program_name: Optional[str] = None
	section_id: int
	section_name: Optional[str] = None
	batch_year: Optional[str] = None
	current_sem_id: Optional[int]


@app.get("/students", response_model=list[StudentResponse])
def list_students(token: dict = Depends(require_role("admin")), search: str = ""):
	"""Get all students with optional search filter. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		# join Program and Section to include names and student/section batch_year
		if search:
			cur.execute(
				"""
				SELECT s.student_id, s.user_id, s.reg_no, s.student_name,
					   s.program_id, p.program_name, s.section_id, sec.section_name, s.batch_year, sec.batch_year AS section_batch_year, s.current_sem_id
				FROM dbo.Student s
				LEFT JOIN dbo.Program p ON s.program_id = p.program_id
				LEFT JOIN dbo.Section sec ON s.section_id = sec.section_id
				WHERE s.student_name LIKE ? OR s.reg_no LIKE ?
				ORDER BY s.student_name
				""",
				f"%{search}%", f"%{search}%",
			)
		else:
			cur.execute(
				"""
				SELECT s.student_id, s.user_id, s.reg_no, s.student_name,
					   s.program_id, p.program_name, s.section_id, sec.section_name, s.batch_year, sec.batch_year AS section_batch_year, s.current_sem_id
				FROM dbo.Student s
				LEFT JOIN dbo.Program p ON s.program_id = p.program_id
				LEFT JOIN dbo.Section sec ON s.section_id = sec.section_id
				ORDER BY s.student_id
				"""
			)

		rows = cur.fetchall()

		students = []
		for row in rows:
			# row indices: 0..10 where row[8]=s.batch_year (str), row[9]=section_batch_year (int), row[10]=current_sem_id
			s_batch = row[8]
			sec_batch = row[9]
			if s_batch is not None:
				batch_str = s_batch
			elif sec_batch is not None:
				try:
					sec_start = int(sec_batch)
					batch_str = f"{sec_start}-{sec_start+3}"
				except Exception:
					batch_str = str(sec_batch)
			else:
				batch_str = None

			students.append(
				StudentResponse(
					student_id=int(row[0]),
					user_id=int(row[1]),
					reg_no=row[2],
					student_name=row[3],
					program_id=int(row[4]) if row[4] is not None else None,
					program_name=row[5],
					section_id=int(row[6]) if row[6] is not None else None,
					section_name=row[7],
					batch_year=batch_str,
					current_sem_id=int(row[10]) if row[10] else None,
				)
			)
		return students
	finally:
		conn.close()


@app.get("/students/{student_id}", response_model=StudentResponse)
def get_student(student_id: int, token: dict = Depends(require_role("admin"))):
	"""Get a specific student. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute(
			"""
			SELECT s.student_id, s.user_id, s.reg_no, s.student_name,
				   s.program_id, p.program_name, s.section_id, sec.section_name, s.batch_year, sec.batch_year AS section_batch_year, s.current_sem_id
			FROM dbo.Student s
			LEFT JOIN dbo.Program p ON s.program_id = p.program_id
			LEFT JOIN dbo.Section sec ON s.section_id = sec.section_id
			WHERE s.student_id = ?
			""",
			student_id,
		)
		row = cur.fetchone()
		if not row:
			raise HTTPException(status_code=404, detail="Student not found")

		s_batch = row[8]
		sec_batch = row[9]
		if s_batch is not None:
			batch_str = s_batch
		elif sec_batch is not None:
			try:
				sec_start = int(sec_batch)
				batch_str = f"{sec_start}-{sec_start+3}"
			except Exception:
				batch_str = str(sec_batch)
		else:
			batch_str = None

		return StudentResponse(
			student_id=int(row[0]),
			user_id=int(row[1]),
			reg_no=row[2],
			student_name=row[3],
			program_id=int(row[4]) if row[4] is not None else None,
			program_name=row[5],
			section_id=int(row[6]) if row[6] is not None else None,
			section_name=row[7],
			batch_year=batch_str,
			current_sem_id=int(row[10]) if row[10] else None,
		)
	finally:
		conn.close()


@app.get("/batch-years")
def get_batch_years(token: dict = Depends(require_role("admin"))):
	"""Get all distinct batch years from students. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute(
			"""
			SELECT DISTINCT batch_year FROM dbo.Student
			WHERE batch_year IS NOT NULL
			ORDER BY batch_year DESC
			"""
		)
		rows = cur.fetchall()
		batch_years = [row[0] for row in rows]
		return {"success": True, "data": batch_years}
	finally:
		conn.close()


class UpdateStudentRequest(BaseModel):
	student_name: Optional[str] = None
	program_id: Optional[int] = None
	section_id: Optional[int] = None
	current_sem_id: Optional[int] = None
	batch_year: Optional[str | int] = None


@app.put("/students/{student_id}", response_model=dict)
def update_student(student_id: int, req: UpdateStudentRequest, token: dict = Depends(require_role("admin"))):
	"""Update a student record. **Admin only.**"""
	conn = get_conn()
	try:
		# Verify student exists
		cur = conn.cursor()
		cur.execute("SELECT student_id FROM dbo.Student WHERE student_id = ?", student_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Student not found")
		
		# Build update query
		updates = []
		params = []
		
		if req.student_name is not None:
			updates.append("student_name = ?")
			params.append(req.student_name)
		if req.program_id is not None:
			updates.append("program_id = ?")
			params.append(req.program_id)
		if req.section_id is not None:
			updates.append("section_id = ?")
			params.append(req.section_id)
		if req.current_sem_id is not None:
			updates.append("current_sem_id = ?")
			params.append(req.current_sem_id)
		if req.batch_year is not None:
			# normalize incoming batch_year (int or 'YYYY' or 'YYYY-YYYY')
			normalized = normalize_batch_year(req.batch_year)
			updates.append("batch_year = ?")
			params.append(normalized)
			# If current_sem_id not explicitly provided, recalc from batch_year
			if req.current_sem_id is None:
				try:
					calc_sem = calculate_current_semester(normalized)
					updates.append("current_sem_id = ?")
					params.append(calc_sem)
				except Exception:
					pass
		
		if not updates:
			return {"success": True, "message": "No updates provided"}
		
		params.append(student_id)
		query = f"UPDATE dbo.Student SET {', '.join(updates)} WHERE student_id = ?"
		cur.execute(query, params)
		conn.commit()
		
		return {"success": True, "message": "Student updated successfully"}
	finally:
		conn.close()


@app.delete("/students/{student_id}")
def delete_student(student_id: int, token: dict = Depends(require_role("admin"))):
	"""Delete a student and associated user. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		
		# Get user_id before deleting
		cur.execute("SELECT user_id FROM dbo.Student WHERE student_id = ?", student_id)
		row = cur.fetchone()
		if not row:
			raise HTTPException(status_code=404, detail="Student not found")
		
		user_id = int(row[0])
		
		# Delete student record (cascade will handle Feedback_Submission)
		cur.execute("DELETE FROM dbo.Student WHERE student_id = ?", student_id)
		
		# Delete user record
		cur.execute("DELETE FROM dbo.UserDetails WHERE user_id = ?", user_id)
		
		conn.commit()
		return {"success": True, "message": "Student deleted successfully"}
	except Exception as e:
		try:
			conn.rollback()
		except:
			pass
		raise HTTPException(status_code=500, detail=str(e))
	finally:
		conn.close()


# ============================================================
# Staff CRUD Endpoints (admin-only)
# ============================================================

class StaffDetailResponse(BaseModel):
	staff_id: int
	user_id: int
	staff_code: str
	staff_name: str
	dept_id: int
	dept_name: Optional[str] = None


@app.get("/staff", response_model=list[StaffDetailResponse])
def list_staff(token: dict = Depends(require_role("admin")), search: str = ""):
	"""Get all staff with optional search filter. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		if search:
			cur.execute(
				"""SELECT s.staff_id, s.user_id, s.staff_code, s.staff_name, s.dept_id, d.dept_name
				   FROM dbo.Staff s
				   LEFT JOIN dbo.Department d ON s.dept_id = d.dept_id
				   WHERE s.staff_name LIKE ? OR s.staff_code LIKE ?
				   ORDER BY s.staff_name""",
				f"%{search}%", f"%{search}%",
			)
		else:
			cur.execute(
				"""SELECT s.staff_id, s.user_id, s.staff_code, s.staff_name, s.dept_id, d.dept_name
				   FROM dbo.Staff s
				   LEFT JOIN dbo.Department d ON s.dept_id = d.dept_id
				   ORDER BY s.staff_id"""
			)
		rows = cur.fetchall()
		
		staff_list = []
		for row in rows:
			staff_list.append(
				StaffDetailResponse(
					staff_id=int(row[0]),
					user_id=int(row[1]),
					staff_code=row[2],
					staff_name=row[3],
					dept_id=int(row[4]),
					dept_name=row[5],
				)
			)
		return staff_list
	finally:
		conn.close()


@app.get("/staff/{staff_id}", response_model=StaffDetailResponse)
def get_staff(staff_id: int, token: dict = Depends(require_role("admin"))):
	"""Get a specific staff member. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute(
			"""SELECT s.staff_id, s.user_id, s.staff_code, s.staff_name, s.dept_id, d.dept_name
			   FROM dbo.Staff s
			   LEFT JOIN dbo.Department d ON s.dept_id = d.dept_id
			   WHERE s.staff_id = ?""",
			staff_id,
		)
		row = cur.fetchone()
		if not row:
			raise HTTPException(status_code=404, detail="Staff not found")
		
		return StaffDetailResponse(
			staff_id=int(row[0]),
			user_id=int(row[1]),
			staff_code=row[2],
			staff_name=row[3],
			dept_id=int(row[4]),
			dept_name=row[5],
		)
	finally:
		conn.close()


class UpdateStaffRequest(BaseModel):
	staff_name: Optional[str] = None
	dept_id: Optional[int] = None


@app.put("/staff/{staff_id}", response_model=dict)
def update_staff(staff_id: int, req: UpdateStaffRequest, token: dict = Depends(require_role("admin"))):
	"""Update a staff record. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		
		# Verify staff exists
		cur.execute("SELECT staff_id FROM dbo.Staff WHERE staff_id = ?", staff_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Staff not found")
		
		# Build update query
		updates = []
		params = []
		
		if req.staff_name is not None:
			updates.append("staff_name = ?")
			params.append(req.staff_name)
		if req.dept_id is not None:
			updates.append("dept_id = ?")
			params.append(req.dept_id)
		
		if not updates:
			return {"success": True, "message": "No updates provided"}
		
		params.append(staff_id)
		query = f"UPDATE dbo.Staff SET {', '.join(updates)} WHERE staff_id = ?"
		cur.execute(query, params)
		conn.commit()
		
		return {"success": True, "message": "Staff updated successfully"}
	finally:
		conn.close()


@app.delete("/staff/{staff_id}")
def delete_staff(staff_id: int, token: dict = Depends(require_role("admin"))):
	"""Delete a staff member and associated user. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		
		# Get user_id before deleting
		cur.execute("SELECT user_id FROM dbo.Staff WHERE staff_id = ?", staff_id)
		row = cur.fetchone()
		if not row:
			raise HTTPException(status_code=404, detail="Staff not found")
		
		user_id = int(row[0])
		
		# Delete staff record
		cur.execute("DELETE FROM dbo.Staff WHERE staff_id = ?", staff_id)
		
		# Delete user record
		cur.execute("DELETE FROM dbo.UserDetails WHERE user_id = ?", user_id)
		
		conn.commit()
		return {"success": True, "message": "Staff deleted successfully"}
	except Exception as e:
		try:
			conn.rollback()
		except:
			pass
		raise HTTPException(status_code=500, detail=str(e))
	finally:
		conn.close()


# ============================================================
# User Management CRUD Endpoints (admin-only)
# ============================================================

class UpdateUserRequest(BaseModel):
	is_active: Optional[bool] = None
	role: Optional[str] = None


@app.put("/users/{user_id}", response_model=dict)
def update_user(user_id: int, req: UpdateUserRequest, token: dict = Depends(require_role("admin"))):
	"""Update a user record (toggle active status, change role). **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		
		# Verify user exists
		cur.execute("SELECT user_id FROM dbo.UserDetails WHERE user_id = ?", user_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="User not found")
		
		# Build update query
		updates = []
		params = []
		
		if req.is_active is not None:
			updates.append("is_active = ?")
			params.append(1 if req.is_active else 0)
		if req.role is not None:
			role = req.role.upper()
			if role not in ['ADMIN', 'STAFF', 'STUDENT']:
				raise HTTPException(status_code=400, detail="Invalid role. Must be ADMIN, STAFF, or STUDENT.")
			updates.append("role = ?")
			params.append(role)
		
		if not updates:
			return {"success": True, "message": "No updates provided"}
		
		params.append(user_id)
		query = f"UPDATE dbo.UserDetails SET {', '.join(updates)} WHERE user_id = ?"
		cur.execute(query, params)
		conn.commit()
		
		return {"success": True, "message": "User updated successfully"}
	finally:
		conn.close()


@app.delete("/users/{user_id}")
def delete_user(user_id: int, token: dict = Depends(require_role("admin"))):
	"""Delete a user record. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		
		# Verify user exists
		cur.execute("SELECT user_id FROM dbo.UserDetails WHERE user_id = ?", user_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="User not found")
		
		# Delete user record (foreign key constraints should prevent orphaned data)
		cur.execute("DELETE FROM dbo.UserDetails WHERE user_id = ?", user_id)
		conn.commit()
		return {"success": True, "message": "User deleted successfully"}
	except Exception as e:
		try:
			conn.rollback()
		except:
			pass
		raise HTTPException(status_code=500, detail=str(e))
	finally:
		conn.close()


# ============================================================
# Feedback Question CRUD Endpoints (admin-only)
# ============================================================

class FeedbackQuestionItem(BaseModel):
	question_id: int
	question_text: str
	display_order: int
	is_active: bool


class CreateFeedbackQuestionRequest(BaseModel):
	question_text: str
	display_order: int
	is_active: bool = True


class UpdateFeedbackQuestionRequest(BaseModel):
	question_text: Optional[str] = None
	display_order: Optional[int] = None
	is_active: Optional[bool] = None


@app.get("/api/admin/feedback-questions", response_model=list[FeedbackQuestionItem])
def get_feedback_questions(token: dict = Depends(require_role("admin")), search: str = ""):
	"""Get list of all feedback questions. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		if search:
			cur.execute(
				"SELECT question_id, question_text, display_order, is_active FROM dbo.Feedback_Question WHERE question_text LIKE ? ORDER BY display_order",
				f"%{search}%",
			)
		else:
			cur.execute(
				"SELECT question_id, question_text, display_order, is_active FROM dbo.Feedback_Question ORDER BY display_order"
			)
		rows = cur.fetchall()
		
		questions = []
		for row in rows:
			question_id, question_text, display_order, is_active = row
			questions.append(
				FeedbackQuestionItem(
					question_id=int(question_id),
					question_text=question_text,
					display_order=int(display_order),
					is_active=bool(is_active),
				)
			)
		
		return questions
	finally:
		conn.close()


@app.post("/api/admin/feedback-questions", response_model=dict)
def create_feedback_question(req: CreateFeedbackQuestionRequest, token: dict = Depends(require_role("admin"))):
	"""Create a feedback question. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		# Check if display_order is unique
		cur.execute(
			"SELECT question_id FROM dbo.Feedback_Question WHERE display_order = ?",
			req.display_order,
		)
		if cur.fetchone():
			raise HTTPException(status_code=400, detail="Display order must be unique")

		cur.execute(
			"INSERT INTO dbo.Feedback_Question (question_text, display_order, is_active) VALUES (?, ?, ?)",
			req.question_text,
			req.display_order,
			req.is_active,
		)
		conn.commit()
		cur.execute("SELECT TOP 1 question_id FROM dbo.Feedback_Question WHERE display_order = ? ORDER BY question_id DESC", req.display_order)
		row = cur.fetchone()
		return {"success": True, "question_id": int(row[0]) if row else None}
	finally:
		conn.close()


@app.put("/api/admin/feedback-questions/{question_id}", response_model=dict)
def update_feedback_question(question_id: int, req: UpdateFeedbackQuestionRequest, token: dict = Depends(require_role("admin"))):
	"""Update a feedback question. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT question_id FROM dbo.Feedback_Question WHERE question_id = ?", question_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Question not found")

		# Check display_order uniqueness if being updated
		if req.display_order is not None:
			cur.execute(
				"SELECT question_id FROM dbo.Feedback_Question WHERE display_order = ? AND question_id != ?",
				req.display_order, question_id,
			)
			if cur.fetchone():
				raise HTTPException(status_code=400, detail="Display order must be unique")

		updates = []
		params = []
		if req.question_text is not None:
			updates.append("question_text = ?")
			params.append(req.question_text)
		if req.display_order is not None:
			updates.append("display_order = ?")
			params.append(req.display_order)
		if req.is_active is not None:
			updates.append("is_active = ?")
			params.append(req.is_active)

		if not updates:
			return {"success": True, "message": "No changes provided"}

		params.append(question_id)
		query = f"UPDATE dbo.Feedback_Question SET {', '.join(updates)} WHERE question_id = ?"
		cur.execute(query, params)
		conn.commit()
		return {"success": True}
	finally:
		conn.close()


@app.delete("/api/admin/feedback-questions/{question_id}", response_model=dict)
def delete_feedback_question(question_id: int, token: dict = Depends(require_role("admin"))):
	"""Delete a feedback question. **Admin only.**"""
	conn = get_conn()
	try:
		cur = conn.cursor()
		cur.execute("SELECT question_id FROM dbo.Feedback_Question WHERE question_id = ?", question_id)
		if not cur.fetchone():
			raise HTTPException(status_code=404, detail="Question not found")
		cur.execute("DELETE FROM dbo.Feedback_Question WHERE question_id = ?", question_id)
		conn.commit()
		return {"success": True}
	finally:
		conn.close()


# ============================================================
# Student Feedback Endpoints (student-only)
# ============================================================

class StudentFeedbackContext(BaseModel):
	student_id: int
	student_name: str
	batch_year: Optional[str] = None
	current_sem_id: Optional[int] = None
	semesters: list[dict]
	questions: list[FeedbackQuestionItem]


class StudentSubjectAssignmentItem(BaseModel):
	assign_id: int
	subject_id: int
	subject_name: str
	staff_id: int
	staff_name: str


class FeedbackAnswerInput(BaseModel):
	question_id: int
	rating: int


class SubmitStudentFeedbackRequest(BaseModel):
	sem_id: int
	assign_id: int
	answers: list[FeedbackAnswerInput]
	comment_text: Optional[str] = None


class StaffPerformanceSummary(BaseModel):
	staff_id: int
	staff_name: str
	staff_code: Optional[str] = None
	dept_name: Optional[str] = None
	feedback_count: int
	avg_rating: float
	avg_percent: float


class StaffQuestionPerformance(BaseModel):
	question_id: int
	question_text: str
	avg_rating: float
	response_count: int
	avg_percent: float


class StaffSubjectPerformance(BaseModel):
	assign_id: int
	sem_id: int
	sem_name: str
	subject_name: str
	section_name: str
	batch_year: Optional[str] = None
	feedback_count: int
	avg_rating: float
	avg_percent: float


class AdminFeedbackResultsResponse(BaseModel):
	staff_rankings: list[StaffPerformanceSummary]
	selected_staff: Optional[StaffPerformanceSummary] = None
	question_breakdown: list[StaffQuestionPerformance]
	subject_breakdown: list[StaffSubjectPerformance]


@app.get("/api/admin/feedback-results", response_model=AdminFeedbackResultsResponse)
def get_admin_feedback_results(staff_id: Optional[int] = None, token: dict = Depends(require_role("admin"))):
	"""Admin-only feedback analytics with staff ranking and optional per-staff breakdown."""
	conn = get_conn()
	try:
		cur = conn.cursor()

		cur.execute(
			"""
			SELECT st.staff_id,
			       st.staff_name,
			       st.staff_code,
			       d.dept_name,
			       COUNT(DISTINCT fs.submission_id) AS feedback_count,
			       CAST(AVG(CAST(fa.rating AS float)) AS float) AS avg_rating
			FROM dbo.Feedback_Submission fs
			INNER JOIN dbo.Teaching_Assignment ta ON fs.assign_id = ta.assign_id
			INNER JOIN dbo.Staff st ON ta.staff_id = st.staff_id
			LEFT JOIN dbo.Department d ON st.dept_id = d.dept_id
			INNER JOIN dbo.Feedback_Answer fa ON fa.submission_id = fs.submission_id
			GROUP BY st.staff_id, st.staff_name, st.staff_code, d.dept_name
			ORDER BY avg_rating DESC, feedback_count DESC, st.staff_name ASC
			"""
		)
		ranking_rows = cur.fetchall()

		staff_rankings: list[StaffPerformanceSummary] = []
		ranking_by_id: dict[int, StaffPerformanceSummary] = {}
		for row in ranking_rows:
			avg_rating = float(row[5] or 0.0)
			item = StaffPerformanceSummary(
				staff_id=int(row[0]),
				staff_name=row[1],
				staff_code=row[2],
				dept_name=row[3],
				feedback_count=int(row[4] or 0),
				avg_rating=round(avg_rating, 2),
				avg_percent=round((avg_rating / 10.0) * 100.0, 2),
			)
			staff_rankings.append(item)
			ranking_by_id[item.staff_id] = item

		if staff_id is None:
			if staff_rankings:
				staff_id = staff_rankings[0].staff_id
			else:
				return AdminFeedbackResultsResponse(
					staff_rankings=[],
					selected_staff=None,
					question_breakdown=[],
					subject_breakdown=[],
				)
		else:
			cur.execute("SELECT staff_id FROM dbo.Staff WHERE staff_id = ?", staff_id)
			if not cur.fetchone():
				raise HTTPException(status_code=404, detail="Staff not found")

		selected_staff = ranking_by_id.get(staff_id)
		if selected_staff is None:
			cur.execute(
				"""
				SELECT st.staff_id,
				       st.staff_name,
				       st.staff_code,
				       d.dept_name
				FROM dbo.Staff st
				LEFT JOIN dbo.Department d ON st.dept_id = d.dept_id
				WHERE st.staff_id = ?
				""",
				staff_id,
			)
			row = cur.fetchone()
			if row:
				selected_staff = StaffPerformanceSummary(
					staff_id=int(row[0]),
					staff_name=row[1],
					staff_code=row[2],
					dept_name=row[3],
					feedback_count=0,
					avg_rating=0.0,
					avg_percent=0.0,
				)

		cur.execute(
			"""
			SELECT fq.question_id,
			       fq.question_text,
			       CAST(AVG(CAST(fa.rating AS float)) AS float) AS avg_rating,
			       COUNT(*) AS response_count
			FROM dbo.Feedback_Submission fs
			INNER JOIN dbo.Teaching_Assignment ta ON fs.assign_id = ta.assign_id
			INNER JOIN dbo.Feedback_Answer fa ON fa.submission_id = fs.submission_id
			INNER JOIN dbo.Feedback_Question fq ON fq.question_id = fa.question_id
			WHERE ta.staff_id = ?
			GROUP BY fq.question_id, fq.question_text, fq.display_order
			ORDER BY fq.display_order ASC
			""",
			staff_id,
		)
		question_rows = cur.fetchall()
		question_breakdown = []
		for row in question_rows:
			avg_rating = float(row[2] or 0.0)
			question_breakdown.append(
				StaffQuestionPerformance(
					question_id=int(row[0]),
					question_text=row[1],
					avg_rating=round(avg_rating, 2),
					response_count=int(row[3] or 0),
					avg_percent=round((avg_rating / 10.0) * 100.0, 2),
				)
			)

		cur.execute(
			"""
			SELECT ta.assign_id,
			       sem.sem_id,
			       sem.sem_name,
			       subj.subject_name,
			       sec.section_name,
			       ta.batch_year,
			       COUNT(DISTINCT fs.submission_id) AS feedback_count,
			       CAST(AVG(CAST(fa.rating AS float)) AS float) AS avg_rating
			FROM dbo.Teaching_Assignment ta
			INNER JOIN dbo.Feedback_Submission fs ON fs.assign_id = ta.assign_id
			INNER JOIN dbo.Feedback_Answer fa ON fa.submission_id = fs.submission_id
			INNER JOIN dbo.Semester sem ON sem.sem_id = ta.sem_id
			INNER JOIN dbo.Subject subj ON subj.subject_id = ta.subject_id
			INNER JOIN dbo.Section sec ON sec.section_id = ta.section_id
			WHERE ta.staff_id = ?
			GROUP BY ta.assign_id, sem.sem_id, sem.sem_name, subj.subject_name, sec.section_name, ta.batch_year
			ORDER BY sem.sem_id DESC, subj.subject_name ASC, sec.section_name ASC
			""",
			staff_id,
		)
		subject_rows = cur.fetchall()
		subject_breakdown = []
		for row in subject_rows:
			avg_rating = float(row[7] or 0.0)
			subject_breakdown.append(
				StaffSubjectPerformance(
					assign_id=int(row[0]),
					sem_id=int(row[1]),
					sem_name=row[2],
					subject_name=row[3],
					section_name=row[4],
					batch_year=row[5],
					feedback_count=int(row[6] or 0),
					avg_rating=round(avg_rating, 2),
					avg_percent=round((avg_rating / 10.0) * 100.0, 2),
				)
			)

		return AdminFeedbackResultsResponse(
			staff_rankings=staff_rankings,
			selected_staff=selected_staff,
			question_breakdown=question_breakdown,
			subject_breakdown=subject_breakdown,
		)
	except HTTPException:
		raise
	except Exception:
		logger.exception("Unexpected error in get_admin_feedback_results")
		raise HTTPException(status_code=500, detail="Failed to fetch feedback results")
	finally:
		conn.close()


def get_student_record_by_user_id(cur, user_id: int):
	cur.execute(
		"""
		SELECT student_id, student_name, program_id, batch_year, current_sem_id
		FROM dbo.Student
		WHERE user_id = ?
		""",
		user_id,
	)
	return cur.fetchone()


@app.get("/api/student/feedback/context", response_model=StudentFeedbackContext)
def get_student_feedback_context(token: dict = Depends(require_role("student"))):
	"""Return student info, mapped semesters, and active questions for feedback page."""
	conn = get_conn()
	try:
		cur = conn.cursor()

		student_row = get_student_record_by_user_id(cur, token.get("user_id"))
		if not student_row:
			raise HTTPException(status_code=404, detail="Student profile not found")

		student_id = int(student_row[0])
		student_name = student_row[1]
		program_id = int(student_row[2])
		batch_year = student_row[3]
		current_sem_id = int(student_row[4]) if student_row[4] is not None else None

		cur.execute(
			"""
			SELECT DISTINCT sem.sem_id, sem.sem_name
			FROM dbo.Teaching_Assignment ta
			INNER JOIN dbo.Semester sem ON ta.sem_id = sem.sem_id
			WHERE ta.program_id = ?
			  AND ta.is_active = 1
			  AND (? IS NULL OR ta.batch_year IS NULL OR ta.batch_year = ?)
			ORDER BY sem.sem_id
			""",
			program_id,
			batch_year,
			batch_year,
		)
		sem_rows = cur.fetchall()
		semesters = [{"sem_id": int(r[0]), "sem_name": r[1]} for r in sem_rows]

		cur.execute(
			"""
			SELECT question_id, question_text, display_order, is_active
			FROM dbo.Feedback_Question
			WHERE is_active = 1
			ORDER BY display_order
			"""
		)
		question_rows = cur.fetchall()
		questions = [
			FeedbackQuestionItem(
				question_id=int(r[0]),
				question_text=r[1],
				display_order=int(r[2]),
				is_active=bool(r[3]),
			)
			for r in question_rows
		]

		return StudentFeedbackContext(
			student_id=student_id,
			student_name=student_name,
			batch_year=batch_year,
			current_sem_id=current_sem_id,
			semesters=semesters,
			questions=questions,
		)
	finally:
		conn.close()


@app.get("/api/student/feedback/subjects", response_model=list[StudentSubjectAssignmentItem])
def get_student_feedback_subjects(sem_id: int, token: dict = Depends(require_role("student"))):
	"""Return mapped subjects (with staff) for the logged-in student and selected semester."""
	conn = get_conn()
	try:
		cur = conn.cursor()

		student_row = get_student_record_by_user_id(cur, token.get("user_id"))
		if not student_row:
			raise HTTPException(status_code=404, detail="Student profile not found")

		program_id = int(student_row[2])
		batch_year = student_row[3]

		cur.execute(
			"""
			SELECT MIN(ta.assign_id) AS assign_id,
			       subj.subject_id,
			       subj.subject_name,
			       st.staff_id,
			       st.staff_name
			FROM dbo.Teaching_Assignment ta
			INNER JOIN dbo.Subject subj ON ta.subject_id = subj.subject_id
			INNER JOIN dbo.Staff st ON ta.staff_id = st.staff_id
			WHERE ta.program_id = ?
			  AND ta.sem_id = ?
			  AND ta.is_active = 1
			  AND (? IS NULL OR ta.batch_year IS NULL OR ta.batch_year = ?)
			GROUP BY subj.subject_id, subj.subject_name, st.staff_id, st.staff_name
			ORDER BY subj.subject_name, st.staff_name
			""",
			program_id,
			sem_id,
			batch_year,
			batch_year,
		)
		rows = cur.fetchall()

		return [
			StudentSubjectAssignmentItem(
				assign_id=int(r[0]),
				subject_id=int(r[1]),
				subject_name=r[2],
				staff_id=int(r[3]),
				staff_name=r[4],
			)
			for r in rows
		]
	finally:
		conn.close()


@app.post("/api/student/feedback/submit", response_model=dict)
def submit_student_feedback(req: SubmitStudentFeedbackRequest, token: dict = Depends(require_role("student"))):
	"""Submit feedback for a mapped teaching assignment by logged-in student."""
	conn = get_conn()
	try:
		cur = conn.cursor()

		student_row = get_student_record_by_user_id(cur, token.get("user_id"))
		if not student_row:
			raise HTTPException(status_code=404, detail="Student profile not found")

		student_id = int(student_row[0])
		program_id = int(student_row[2])
		batch_year = student_row[3]

		cur.execute(
			"""
			SELECT ta.assign_id
			FROM dbo.Teaching_Assignment ta
			WHERE ta.assign_id = ?
			  AND ta.sem_id = ?
			  AND ta.program_id = ?
			  AND ta.is_active = 1
			  AND (? IS NULL OR ta.batch_year IS NULL OR ta.batch_year = ?)
			""",
			req.assign_id,
			req.sem_id,
			program_id,
			batch_year,
			batch_year,
		)
		if not cur.fetchone():
			raise HTTPException(status_code=400, detail="Invalid assignment for this student")

		cur.execute(
			"SELECT submission_id FROM dbo.Feedback_Submission WHERE student_id = ? AND assign_id = ?",
			student_id,
			req.assign_id,
		)
		if cur.fetchone():
			raise HTTPException(status_code=409, detail="Feedback already submitted for this subject/staff")

		if not req.answers or len(req.answers) == 0:
			raise HTTPException(status_code=400, detail="At least one answer is required")

		cur.execute(
			"SELECT question_id FROM dbo.Feedback_Question WHERE is_active = 1"
		)
		active_q_rows = cur.fetchall()
		active_qids = {int(r[0]) for r in active_q_rows}

		answer_map: dict[int, int] = {}
		for answer in req.answers:
			if answer.question_id in answer_map:
				raise HTTPException(status_code=400, detail=f"Duplicate answer for question_id={answer.question_id}")
			if answer.rating < 1 or answer.rating > 10:
				raise HTTPException(status_code=400, detail=f"Invalid rating for question_id={answer.question_id}. Rating must be 1-10")
			answer_map[answer.question_id] = answer.rating

		if set(answer_map.keys()) != active_qids:
			raise HTTPException(status_code=400, detail="All active questions must be answered exactly once")

		cur.execute(
			"""
			INSERT INTO dbo.Feedback_Submission (student_id, assign_id, sem_id, submitted_at)
			OUTPUT INSERTED.submission_id
			VALUES (?, ?, ?, ?)
			""",
			student_id,
			req.assign_id,
			req.sem_id,
			datetime.utcnow(),
		)
		submission_row = cur.fetchone()
		if not submission_row or submission_row[0] is None:
			raise HTTPException(status_code=500, detail="Failed to create feedback submission")
		submission_id = submission_row[0]

		for question_id, rating in answer_map.items():
			cur.execute(
				"INSERT INTO dbo.Feedback_Answer (submission_id, question_id, rating) VALUES (?, ?, ?)",
				submission_id,
				question_id,
				rating,
			)

		if req.comment_text is not None and req.comment_text.strip() != "":
			cur.execute(
				"INSERT INTO dbo.Feedback_Comment (submission_id, comment_text) VALUES (?, ?)",
				submission_id,
				req.comment_text.strip(),
			)

		conn.commit()
		return {"success": True, "submission_id": submission_id}
	except HTTPException:
		try:
			conn.rollback()
		except Exception:
			pass
		raise
	except Exception:
		logger.exception("Unexpected error in submit_student_feedback")
		try:
			conn.rollback()
		except Exception:
			pass
		raise HTTPException(status_code=500, detail="Failed to submit feedback")
	finally:
		conn.close()


if __name__ == "__main__":
	uvicorn.run("main:app", host="0.0.0.0", port=8000)
