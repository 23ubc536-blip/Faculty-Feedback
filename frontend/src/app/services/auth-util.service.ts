import { Injectable } from '@angular/core';
import { AuthService } from './auth.service';
import { ApiService } from './api.service';

/**
 * Utility service with common authentication and authorization tasks
 * Provides convenient methods for frequently used operations
 */
@Injectable({
  providedIn: 'root',
})
export class AuthUtilService {
  constructor(
    private authService: AuthService,
    private apiService: ApiService,
  ) {}

  // ============================================
  // Authentication Utilities
  // ============================================

  /**
   * Check if user is allowed to perform an action based on role
   * @example
   * if (this.authUtil.canPerformAction('delete-users', ['admin'])) {
   *   // Allow deletion
   * }
   */
  canPerformAction(action: string, requiredRoles: string[]): boolean {
    if (!this.authService.isAuthenticated()) {
      return false;
    }

    return this.authService.hasAnyRole(requiredRoles);
  }

  /**
   * Wrapper for making API calls with automatic error handling and logging
   * @example
   * const users = await this.authUtil.makeSecureApiCall('/api/users');
   */
  async makeSecureApiCall<T = any>(
    endpoint: string,
    options?: any,
  ): Promise<{ success: boolean; data?: T; error?: string }> {
    try {
      const response = await this.apiService.callApi<T>(endpoint, options);

      if (!response.success && response.status === 401) {
        // Token expired or invalid
        this.authService.logout();
      }

      return response;
    } catch (error) {
      console.error(`API Call Failed (${endpoint}):`, error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get current authorization context
   */
  getAuthContext() {
    return {
      user: this.authService.getUser(),
      token: this.authService.getToken(),
      expiresIn: this.authService.getTokenExpiresIn(),
      isAuthenticated: this.authService.isAuthenticated(),
      isTokenValid: this.authService.isTokenValid(),
      userRole: this.authService.getUserRole(),
    };
  }

  // ============================================
  // Role Checking Utilities
  // ============================================

  /**
   * Check if user is admin
   */
  isAdmin(): boolean {
    return this.authService.hasRole('admin');
  }

  /**
   * Check if user is moderator
   */
  isModerator(): boolean {
    return this.authService.hasRole('moderator');
  }

  /**
   * Check if user is regular user
   */
  isUser(): boolean {
    return this.authService.hasRole('user');
  }

  /**
   * Check if user has elevated privileges (admin or moderator)
   */
  hasElevatedPrivilege(): boolean {
    return this.authService.hasAnyRole(['admin', 'moderator']);
  }

  /**
   * Get permission level (0 = user, 1 = moderator, 2 = admin)
   */
  getPermissionLevel(): number {
    if (this.authService.hasRole('admin')) {
      return 2;
    } else if (this.authService.hasRole('moderator')) {
      return 1;
    }
    return 0;
  }

  // ============================================
  // Token Management Utilities
  // ============================================

  /**
   * Refresh token if it's about to expire
   * (Call this periodically or on critical operations)
   */
  async refreshTokenIfNeeded(): Promise<boolean> {
    const expiresIn = this.authService.getTokenExpiresIn();

    // If token expires in less than 5 minutes, attempt refresh
    if (expiresIn < 300) {
      try {
        // Assuming your backend has a refresh endpoint
        const response = await this.apiService.callApi<{ access_token: string }>(
          '/auth/refresh',
          {
            method: 'POST',
            requireAuth: true,
          },
        );

        if (response.success && response.data?.access_token) {
          this.authService.setToken(response.data.access_token);
          return true;
        }
      } catch (error) {
        console.warn('Token refresh failed:', error);
        this.authService.logout();
        return false;
      }
    }

    return true;
  }

  /**
   * Get token expiry warning message
   */
  getTokenExpiryStatus(): string {
    const expiresIn = this.authService.getTokenExpiresIn();

    if (expiresIn <= 0) {
      return 'Session expired. Please log in again.';
    } else if (expiresIn < 60) {
      return `Session expires in ${expiresIn} seconds. Save your work!`;
    } else if (expiresIn < 300) {
      return `Session expires in ${Math.floor(expiresIn / 60)} minutes.`;
    }

    return 'Session active';
  }

  /**
   * Format token expiry as human-readable time
   */
  formatTokenExpiry(): string {
    const expiresIn = this.authService.getTokenExpiresIn();

    if (expiresIn <= 0) return 'Expired';

    const hours = Math.floor(expiresIn / 3600);
    const minutes = Math.floor((expiresIn % 3600) / 60);
    const seconds = expiresIn % 60;

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else if (minutes > 0) {
      return `${minutes}m ${seconds}s`;
    } else {
      return `${seconds}s`;
    }
  }

  // ============================================
  // Data Protection & Security
  // ============================================

  /**
   * Filter sensitive data based on user role
   */
  filterSensitiveData<T extends Record<string, any>>(data: T, sensitiveFields: string[]): T {
    if (!this.hasElevatedPrivilege()) {
      const filtered = { ...data };
      sensitiveFields.forEach((field) => {
        if (field in filtered) {
          delete (filtered as any)[field];
        }
      });
      return filtered;
    }
    return data;
  }

  /**
   * Mask sensitive information (for logging)
   */
  maskSensitiveInfo(value: string, type: 'email' | 'phone' | 'token' | 'password'): string {
    switch (type) {
      case 'email':
        const [localPart, domain] = value.split('@');
        return `${localPart.substring(0, 2)}***@${domain}`;

      case 'phone':
        return `****${value.slice(-4)}`;

      case 'token':
        return `${value.substring(0, 10)}...${value.slice(-10)}`;

      case 'password':
        return '***';

      default:
        return value;
    }
  }

  // ============================================
  // Audit & Logging
  // ============================================

  /**
   * Log user action for audit trail
   */
  async logAction(action: string, details?: any): Promise<void> {
    try {
      await this.apiService.callApi('/api/audit-log', {
        method: 'POST',
        body: {
          action,
          details,
          timestamp: new Date().toISOString(),
          userId: this.authService.getUser()?.user_id,
        },
        requireAuth: true,
      });
    } catch (error) {
      console.warn('Failed to log action:', error);
    }
  }

  /**
   * Log failed authorization attempt
   */
  async logAuthorizationFailure(resource: string, reason: string): Promise<void> {
    await this.logAction('AUTHORIZATION_FAILURE', {
      resource,
      reason,
      userRole: this.authService.getUserRole(),
    });
  }

  // ============================================
  // Session Management
  // ============================================

  /**
   * Get session duration remaining
   */
  getSessionDurationRemaining(): {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  } {
    const expiresIn = this.authService.getTokenExpiresIn();

    return {
      days: Math.floor(expiresIn / 86400),
      hours: Math.floor((expiresIn % 86400) / 3600),
      minutes: Math.floor((expiresIn % 3600) / 60),
      seconds: expiresIn % 60,
    };
  }

  /**
   * Check if session is about to expire
   */
  isSessionExpiringSoon(minutesThreshold: number = 5): boolean {
    return this.authService.getTokenExpiresIn() < minutesThreshold * 60;
  }

  /**
   * Force logout and redirect
   */
  async forceLogout(reason: string = 'Session ended'): Promise<void> {
    await this.logAction('FORCE_LOGOUT', { reason });
    this.authService.logout();
  }
}
