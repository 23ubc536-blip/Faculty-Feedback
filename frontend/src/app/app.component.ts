import { Injectable } from '@angular/core';
import { Component, ChangeDetectorRef, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService, UserInfo } from './services/auth.service';
import { ToastService } from './services/toast.service';
import { AdminShellComponent } from './admin/admin-shell.component';
import { StudentFeedbackComponent } from './student-feedback.component';
import { ToastModule } from 'primeng/toast';
import { Subscription } from 'rxjs';

/**
 * Updated App Component with JWT Authentication Integration
 */
@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, AdminShellComponent, StudentFeedbackComponent, ToastModule],
  template: `
    <p-toast></p-toast>
    <main class="container">
      <!-- Login Screen -->
      <div class="card" *ngIf="!user">
        <div *ngIf="!showChangePassword">
          <div class="error-banner" *ngIf="error" role="alert" aria-live="assertive">
            {{ error }}
          </div>
          <div class="brand">FFS Portal <button *ngIf="user" class="home-link" (click)="goHome()">Home</button></div>
          <h2>Sign in</h2>

          <form (submit)="onSubmit($event)">
            <label>
              <span>Reg No (Login ID)</span>
              <input type="text" [(ngModel)]="username" name="username" required />
            </label>

            <label>
              <span>Password</span>
              <input type="password" [(ngModel)]="password" name="password" required />
            </label>

            <button type="submit" [disabled]="loading">
              {{ loading ? 'Signing in…' : 'Sign in' }}
            </button>

            <div class="error" *ngIf="error">{{ error }}</div>
          </form>

          <div class="action-link">
            <button type="button" class="link" (click)="toggleChangePassword()">Change password</button>
          </div>
        </div>

        <div class="change-password-panel" *ngIf="showChangePassword">
          <div class="brand">FFS Portal</div>
          <h3>Change password</h3>
          <form (submit)="submitChangePassword($event)">
            <label>
              <span>Reg No (Login ID)</span>
              <input type="text" [(ngModel)]="username" name="changeRegNo" required />
            </label>
            <label>
              <span>Old password</span>
              <input type="password" [(ngModel)]="oldPassword" name="oldPassword" required />
            </label>
            <label>
              <span>New password</span>
              <input type="password" [(ngModel)]="newPassword" name="newPassword" required />
            </label>
            <label>
              <span>Confirm new password</span>
              <input type="password" [(ngModel)]="confirmNewPassword" name="confirmNewPassword" required />
            </label>
            <div class="actions-row">
              <button type="submit" [disabled]="changingPassword">
                {{ changingPassword ? 'Updating…' : 'Update password' }}
              </button>
              <button type="button" class="secondary" (click)="cancelChangePassword()" [disabled]="changingPassword">
                Back to sign in
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Dashboard Screen -->
      <div class="dashboard" *ngIf="user && !showAdminShell && !isStudent">
        <div class="top">
          <div class="brand small">FFS Portal <button class="home-link small" (click)="goHome()">Home</button></div>
          <div class="auth-info">
            <span class="token-expiry" [class.warning]="isTokenExpiringSoon">
              Token expires in: {{ tokenExpiresIn }}s
            </span>
            <button class="logout" (click)="logout()">Log out</button>
          </div>
        </div>
        <h2>Welcome, {{ user.username }}</h2>
        <p><strong>Role:</strong> <span class="role-badge" [class]="user.role">{{ user.role }}</span></p>
        <p><strong>Joined:</strong> {{ user.created_at | date: 'medium' }}</p>
        <p class="success">{{ user.message }}</p>

        <!-- Show admin panel only for admin users -->
        <div class="admin-panel" *ngIf="isAdmin">
          <h3>Admin Panel</h3>
          <p>This section is only visible to admin users.</p>
          <button (click)="testAdminApiCall()">Test Admin API Call</button>
        </div>

        <!-- Show token info -->
        <div class="token-info">
          <h3>Authentication Info</h3>
          <p><strong>User ID:</strong> {{ user.user_id }}</p>
          <p><strong>Status:</strong> <span class="status-badge active">Active</span></p>
          <button (click)="showTokenInfo()">Show Token Details</button>
        </div>
      </div>

      <!-- Student landing page -->
      <div class="dashboard" *ngIf="user && isStudent">
        <div class="top">
          <div class="brand small">FFS Portal <button class="home-link small" (click)="goHome()">Home</button></div>
          <div class="auth-info">
            <span class="token-expiry" [class.warning]="isTokenExpiringSoon">
              Token expires in: {{ tokenExpiresIn }}s
            </span>
            <button class="logout" (click)="logout()">Log out</button>
          </div>
        </div>
        <app-student-feedback [username]="user.username"></app-student-feedback>
      </div>

      <!-- Admin shell (full admin UI) -->
      <app-admin-shell *ngIf="showAdminShell" [user]="user" (logout)="logout()"></app-admin-shell>
    </main>
  `,
  styles: [
    `
      .container {
        font-family: Inter, system-ui, Arial, sans-serif;
        display: flex;
        align-items: center;
        justify-content: center;
        min-height: 100vh;
        background: linear-gradient(135deg, #f5f7ff, #f0f9ff);
        padding: 1rem;
      }
      .card {
        background: white;
        padding: 2rem;
        border-radius: 12px;
        box-shadow: 0 8px 30px rgba(20, 20, 50, 0.08);
        width: 360px;
        max-width: 95%;
      }
      .brand {
        font-weight: 700;
        font-size: 1.2rem;
        color: #334155;
        margin-bottom: 0.5rem;
      }
      .brand.small {
        display: inline-block;
        font-size: 0.9rem;
      }
      h2 {
        margin: 0 0 1rem 0;
        color: #0f172a;
      }
      h3 {
        margin: 1rem 0 0.5rem 0;
        color: #1e293b;
        font-size: 1rem;
      }
      form {
        display: flex;
        flex-direction: column;
        gap: 0.75rem;
      }
      label {
        display: flex;
        flex-direction: column;
        font-size: 0.85rem;
        color: #475569;
      }
      input {
        margin-top: 0.35rem;
        padding: 0.6rem 0.8rem;
        border-radius: 8px;
        border: 1px solid #e2e8f0;
        outline: none;
        font-size: 0.95rem;
      }
      input:focus {
        border-color: #60a5fa;
        box-shadow: 0 0 0 3px rgba(96, 165, 250, 0.08);
      }
      button {
        margin-top: 0.5rem;
        padding: 0.7rem 0.9rem;
        border-radius: 10px;
        border: none;
        background: #2563eb;
        color: white;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.2s;
      }
      button:hover:not([disabled]) {
        background: #1d4ed8;
      }
      button[disabled] {
        opacity: 0.7;
        cursor: default;
      }
      .error {
        margin-top: 0.5rem;
        color: #b91c1c;
        font-weight: 600;
      }
      .error-banner {
        background: #fee2e2;
        color: #991b1b;
        padding: 0.75rem;
        border-radius: 8px;
        margin-bottom: 1rem;
        font-size: 0.9rem;
      }
      .hint {
        margin-top: 0.75rem;
        font-size: 0.8rem;
        color: #94a3b8;
      }
      .action-link {
        margin-top: 1rem;
        text-align: center;
        font-size: 0.9rem;
        color: #475569;
      }
      button.link {
        background: none;
        border: none;
        color: #2563eb;
        cursor: pointer;
        font-weight: 600;
        text-decoration: underline;
        padding: 0;
        margin: 0;
      }
      button.link:hover {
        color: #1d4ed8;
      }
      .change-password-panel {
        margin-top: 1rem;
        padding-top: 1rem;
        border-top: 1px solid #e2e8f0;
      }
      .actions-row {
        display: flex;
        gap: 0.5rem;
      }
      button.secondary {
        background: transparent;
        border: 1px solid #e2e8f0;
        color: #475569;
      }
      button.secondary:hover:not([disabled]) {
        background: #f8fafc;
      }
      .dashboard {
        background: white;
        padding: 1.5rem;
        border-radius: 12px;
        box-shadow: 0 8px 30px rgba(20, 20, 50, 0.08);
        width: 100%;
        max-width: 720px;
      }
      .top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.5rem;
        gap: 1rem;
      }
      .auth-info {
        display: flex;
        align-items: center;
        gap: 1rem;
        font-size: 0.85rem;
      }
      .token-expiry {
        background: #dbeafe;
        color: #1e40af;
        padding: 0.3rem 0.6rem;
        border-radius: 6px;
      }
      .token-expiry.warning {
        background: #fef08a;
        color: #854d0e;
      }
      .logout {
        background: transparent;
        border: 1px solid #e2e8f0;
        padding: 0.4rem 0.6rem;
        border-radius: 8px;
        cursor: pointer;
        font-weight: 600;
        color: #475569;
      }
      .logout:hover {
        background: #f8fafc;
        color: #1e293b;
      }
      .success {
        margin-top: 1rem;
        color: #047857;
        font-weight: 600;
      }
      .role-badge {
        display: inline-block;
        padding: 0.25rem 0.5rem;
        border-radius: 6px;
        font-weight: 600;
        font-size: 0.85rem;
      }
      .role-badge.admin {
        background: #fef08a;
        color: #854d0e;
      }
      .role-badge.user {
        background: #dbeafe;
        color: #1e40af;
      }
      .status-badge {
        display: inline-block;
        padding: 0.25rem 0.5rem;
        border-radius: 6px;
        font-weight: 600;
        font-size: 0.85rem;
      }
      .status-badge.active {
        background: #d1fae5;
        color: #065f46;
      }
      .admin-panel {
        margin-top: 1.5rem;
        padding: 1rem;
        background: #fffbeb;
        border-left: 4px solid #f59e0b;
        border-radius: 8px;
      }
      .token-info {
        margin-top: 1.5rem;
        padding: 1rem;
        background: #f0f9ff;
        border-left: 4px solid #3b82f6;
        border-radius: 8px;
      }
      p {
        margin: 0.5rem 0;
        color: #475569;
      }
    `,
  ],
})
export class AppComponent implements OnInit, OnDestroy {
  constructor(
    private cd: ChangeDetectorRef,
    private authService: AuthService,
    private toastService: ToastService,
  ) {}

  username = '';
  password = '';
  loading = false;
  error: string | null = null;
  user: UserInfo | null = null;
  showChangePassword = false;
  oldPassword = '';
  newPassword = '';
  confirmNewPassword = '';
  changingPassword = false;
  tokenExpiresIn = 0;
  isTokenExpiringSoon = false;
  isAdmin = false;
  isStudent = false;
  showAdminShell = false;

  private subscriptions: Subscription[] = [];
  private tokenCheckInterval: any;

  ngOnInit() {
    // Restore UI state from session storage on page refresh
    const savedState = sessionStorage.getItem('appState');
    if (savedState) {
      try {
        const state = JSON.parse(savedState);
        this.showAdminShell = state.showAdminShell || false;
      } catch (e) {
        console.error('Failed to restore app state', e);
      }
    }

    // Subscribe to user state
    this.subscriptions.push(
      this.authService.user$.subscribe((user) => {
        this.user = user;
        this.isAdmin = this.authService.hasRole('admin');
        this.isStudent = this.authService.hasRole('student');
        this.updateTokenExpiry();
        this.saveAppState();
        this.cd.detectChanges();
      }),
    );

    // Check token expiry every second
    this.startTokenExpiryCheck();
  }

  /**
   * Navigate back to the home/dashboard view.
   * Hides the admin shell and registration screens and persists UI state.
   */
  goHome() {
    // Navigate admin users to All Users tab and show admin shell.
    try {
      sessionStorage.setItem('adminShell.activeTab', 'view-users');
    } catch (e) {}
    // show admin shell if user is admin
    if (this.authService.hasRole('admin')) {
      this.showAdminShell = true;
    } else {
      // for non-admin users, just ensure admin shell is hidden
      this.showAdminShell = false;
    }
    this.saveAppState();
    this.cd.detectChanges();
  }

  /**
   * Save app state to session storage (for preserving on page refresh)
   */
  private saveAppState() {
    const state = {
      showAdminShell: this.showAdminShell,
    };
    sessionStorage.setItem('appState', JSON.stringify(state));
  }

  ngOnDestroy() {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    if (this.tokenCheckInterval) {
      clearInterval(this.tokenCheckInterval);
    }
  }

  /**
   * Handle login form submission
   */
  async onSubmit(e: Event) {
    e.preventDefault();
    this.error = null;

    if (!this.username || !this.password) {
      this.error = 'Please enter reg no and password';
      this.toastService.error('Validation Error', 'Please enter reg no and password');
      return;
    }

    this.loading = true;
    try {
      const user = await this.authService.login(this.username, this.password);
      this.password = '';
      this.toastService.success('Login Successful', `Welcome, ${user.username}!`);
      // If the logged-in user is admin (case-insensitive), open admin shell
      this.isAdmin = this.authService.hasRole('admin');
      this.isStudent = this.authService.hasRole('student');
      if (this.isAdmin) {
        this.showAdminShell = true;
      } else {
        this.showAdminShell = false;
      }
      this.cd.detectChanges();
    } catch (err: any) {
      this.error = err.message || 'Login failed';
      this.toastService.error('Login Failed', err.message || 'Login failed');
      this.cd.detectChanges();
    } finally {
      this.loading = false;
    }
  }

  /**
   * Toggle change-password panel
   */
  toggleChangePassword() {
    this.showChangePassword = true;
    this.error = null;
  }

  /**
   * Close change-password panel
   */
  cancelChangePassword() {
    this.showChangePassword = false;
    this.oldPassword = '';
    this.newPassword = '';
    this.confirmNewPassword = '';
  }

  /**
   * Submit change-password request
   */
  async submitChangePassword(e: Event) {
    e.preventDefault();

    if (!this.username) {
      this.toastService.error('Validation Error', 'Enter reg no first');
      return;
    }
    if (!this.oldPassword || !this.newPassword || !this.confirmNewPassword) {
      this.toastService.error('Validation Error', 'Enter old password and confirm new password');
      return;
    }
    if (this.newPassword !== this.confirmNewPassword) {
      this.toastService.error('Validation Error', 'New passwords do not match');
      return;
    }
    if (this.oldPassword === this.newPassword) {
      this.toastService.error('Validation Error', 'New password must be different from old password');
      return;
    }

    this.changingPassword = true;
    try {
      await this.authService.changePassword(this.username, this.oldPassword, this.newPassword);
      this.toastService.success('Password Updated', 'Password changed successfully. Please sign in.');
      this.password = '';
      this.cancelChangePassword();
    } catch (err: any) {
      this.toastService.error('Update Failed', err?.message || 'Password update failed');
    } finally {
      this.changingPassword = false;
    }
  }

  /**
   * Logout user
   */
  logout() {
    this.authService.logout();
    this.showAdminShell = false;
    this.toastService.info('Logged Out', 'You have been logged out successfully');
    this.cd.detectChanges();
  }

  /**
   * Example of testing an admin API call with role check
   */
  async testAdminApiCall() {
    // This would use the ApiService to make authenticated API calls
    console.log('Admin API call would be made here');
  }

  /**
   * Display token information
   */
  showTokenInfo() {
    const token = this.authService.getToken();
    if (token) {
      const payload = this.authService.decodeToken(token);
      console.log('Token Payload:', payload);
      alert(JSON.stringify(payload, null, 2));
    }
  }

  /**
   * Update token expiry time
   */
  private updateTokenExpiry() {
    this.tokenExpiresIn = this.authService.getTokenExpiresIn();
    this.isTokenExpiringSoon = this.tokenExpiresIn < 300; // 5 minutes
  }

  /**
   * Start checking token expiry every second
   */
  private startTokenExpiryCheck() {
    this.tokenCheckInterval = setInterval(() => {
      if (this.user) {
        this.updateTokenExpiry();
      }
    }, 1000);
  }
}
