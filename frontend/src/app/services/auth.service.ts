import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

export interface TokenPayload {
  sub: string; // user_id
  username: string;
  role: string;
  iat: number;
  exp: number;
}

export interface UserInfo {
  user_id: number;
  username: string;
  role: string;
  is_active: boolean;
  created_at: string;
  message: string;
  access_token?: string;
}

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly TOKEN_KEY = 'auth_token';
  private readonly USER_KEY = 'user_info';
  private userSubject = new BehaviorSubject<UserInfo | null>(this.loadUserFromStorage());
  private tokenSubject = new BehaviorSubject<string | null>(this.loadTokenFromStorage());

  user$ = this.userSubject.asObservable();
  token$ = this.tokenSubject.asObservable();

  constructor() {
    this.validateToken();
  }

  /**
   * Login user and store JWT token
   */
  async login(username: string, password: string): Promise<UserInfo> {
    const response = await fetch('http://127.0.0.1:8000/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || data.message || 'Login failed');
    }

    // Extract token from response (assumes backend returns access_token)
    const token = data.access_token || '';
    if (!token) {
      throw new Error('No token received from server');
    }

    // Store token and user info
    this.setToken(token);
    this.setUser(data);

    return data;
  }

  /**
   * Change password using registration number (login ID)
   */
  async changePassword(regNo: string, oldPassword: string, newPassword: string): Promise<{ success: boolean; message?: string }> {
    const response = await fetch('http://127.0.0.1:8000/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reg_no: regNo, old_password: oldPassword, new_password: newPassword }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data.detail || data.message || 'Password update failed');
    }

    return data;
  }

  /**
   * Logout user and clear tokens
   */
  logout(): void {
    localStorage.removeItem(this.TOKEN_KEY);
    localStorage.removeItem(this.USER_KEY);
    this.tokenSubject.next(null);
    this.userSubject.next(null);
  }

  /**
   * Get current JWT token
   */
  getToken(): string | null {
    return this.tokenSubject.getValue();
  }

  /**
   * Set JWT token and persist to storage
   */
  setToken(token: string): void {
    localStorage.setItem(this.TOKEN_KEY, token);
    this.tokenSubject.next(token);
  }

  /**
   * Get current user info
   */
  getUser(): UserInfo | null {
    return this.userSubject.getValue();
  }

  /**
   * Set user info and persist to storage
   */
  setUser(user: UserInfo): void {
    localStorage.setItem(this.USER_KEY, JSON.stringify(user));
    this.userSubject.next(user);
  }

  /**
   * Check if user is authenticated
   */
  isAuthenticated(): boolean {
    return this.isTokenValid() && this.getToken() !== null;
  }

  /**
   * Decode JWT token and extract payload
   */
  decodeToken(token: string): TokenPayload | null {
    try {
      const parts = token.split('.');
      if (parts.length !== 3) {
        return null;
      }

      const decoded = JSON.parse(atob(parts[1]));
      return decoded;
    } catch (error) {
      console.error('Failed to decode token:', error);
      return null;
    }
  }

  /**
   * Check if token is valid (not expired)
   */
  isTokenValid(): boolean {
    const token = this.getToken();
    if (!token) {
      return false;
    }

    const payload = this.decodeToken(token);
    if (!payload || !payload.exp) {
      return false;
    }

    // Check if token is expired (with 1 minute buffer)
    const expirationTime = payload.exp * 1000;
    const currentTime = Date.now();
    return expirationTime > currentTime + 60000;
  }

  /**
   * Validate token and clear if invalid
   */
  private validateToken(): void {
    if (!this.isTokenValid()) {
      this.logout();
    }
  }

  /**
   * Get remaining time until token expires (in seconds)
   */
  getTokenExpiresIn(): number {
    const token = this.getToken();
    if (!token) {
      return 0;
    }

    const payload = this.decodeToken(token);
    if (!payload || !payload.exp) {
      return 0;
    }

    const expirationTime = payload.exp * 1000;
    const currentTime = Date.now();
    return Math.floor((expirationTime - currentTime) / 1000);
  }

  /**
   * Get user role
   */
  getUserRole(): string | null {
    const user = this.getUser();
    return user?.role || null;
  }

  /**
   * Check if user has specific role
   */
  hasRole(role: string | string[]): boolean {
    const userRole = this.getUserRole();
    if (!userRole) {
      return false;
    }

    const userRoleLower = userRole.toLowerCase();

    if (Array.isArray(role)) {
      return role.map((r) => r.toLowerCase()).includes(userRoleLower);
    }

    return userRoleLower === role.toLowerCase();
  }

  /**
   * Check if user has any of the provided roles
   */
  hasAnyRole(roles: string[]): boolean {
    return this.hasRole(roles);
  }

  /**
   * Check if user has all of the provided roles (for multi-role checks)
   */
  hasAllRoles(roles: string[]): boolean {
    const userRole = this.getUserRole();
    if (!userRole) return false;
    const userRoleLower = userRole.toLowerCase();
    return roles.map((r) => r.toLowerCase()).includes(userRoleLower);
  }

  /**
   * Load user from localStorage
   */
  private loadUserFromStorage(): UserInfo | null {
    try {
      const user = localStorage.getItem(this.USER_KEY);
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  }

  /**
   * Load token from localStorage
   */
  private loadTokenFromStorage(): string | null {
    try {
      return localStorage.getItem(this.TOKEN_KEY);
    } catch {
      return null;
    }
  }
}
