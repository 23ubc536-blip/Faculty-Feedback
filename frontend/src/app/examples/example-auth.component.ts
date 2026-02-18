import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../services/auth.service';
import { ApiService } from '../services/api.service';
import { AuthUtilService } from '../services/auth-util.service';
import { Subscription } from 'rxjs';

/**
 * Comprehensive example component demonstrating all JWT authentication features
 * 
 * Features shown:
 * - Login/Logout
 * - Token monitoring
 * - Role-based UI rendering
 * - Protected API calls
 * - Authorization checks
 * - Session management
 */
@Component({
  selector: 'app-example-auth',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <!-- Header with auth info -->
    <header class="header" *ngIf="isAuthenticated">
      <div class="header-content">
        <h1>Welcome, {{ user?.username }}</h1>
        <div class="auth-status">
          <span class="role-badge" [class]="user?.role">
            {{ user?.role | uppercase }}
          </span>
          <span class="token-status" [class.warning]="isTokenExpiringSoon">
            Token: {{ formatTokenExpiry }}
          </span>
          <button (click)="logout()" class="btn-logout">Logout</button>
        </div>
      </div>
    </header>

    <main class="container">
      <!-- Login Section -->
      <section *ngIf="!isAuthenticated" class="auth-section">
        <h2>Login</h2>
        <form (submit)="login()">
          <div class="form-group">
            <label>Username:</label>
            <input type="text" [(ngModel)]="loginForm.username" name="username" required />
          </div>
          <div class="form-group">
            <label>Password:</label>
            <input
              type="password"
              [(ngModel)]="loginForm.password"
              name="password"
              required
            />
          </div>
          <button type="submit" class="btn-primary">Login</button>
          <div *ngIf="error" class="error-message">{{ error }}</div>
        </form>
      </section>

      <!-- Authenticated Content -->
      <div *ngIf="isAuthenticated" class="authenticated-content">
        <!-- User Info Tab -->
        <section class="info-section">
          <h2>User Information</h2>
          <div class="info-grid">
            <div class="info-item">
              <label>Username:</label>
              <span>{{ user?.username }}</span>
            </div>
            <div class="info-item">
              <label>User ID:</label>
              <span>{{ user?.user_id }}</span>
            </div>
            <div class="info-item">
              <label>Role:</label>
              <span>{{ user?.role }}</span>
            </div>
            <div class="info-item">
              <label>Active:</label>
              <span>{{ user?.is_active ? 'Yes' : 'No' }}</span>
            </div>
          </div>
        </section>

        <!-- Token Info Section -->
        <section class="info-section">
          <h2>Token Information</h2>
          <div class="info-grid">
            <div class="info-item">
              <label>Expires In:</label>
              <span>{{ formatTokenExpiry }}</span>
            </div>
            <div class="info-item">
              <label>Token Status:</label>
              <span [class.valid]="isTokenValid" [class.expired]="!isTokenValid">
                {{ isTokenValid ? 'Valid' : 'Expired' }}
              </span>
            </div>
            <div class="info-item">
              <label>Session Duration:</label>
              <span>{{ sessionDuration }}</span>
            </div>
          </div>
          <button (click)="showTokenPayload()" class="btn-secondary">Show Token Payload</button>
        </section>

        <!-- Authorization Examples Section -->
        <section class="info-section">
          <h2>Authorization Examples</h2>

          <!-- Admin Only Content -->
          <div
            *ngIf="isAdmin"
            class="permission-section admin-section"
          >
            <h3>🔐 Admin Section (Visible only to Admins)</h3>
            <p>You have admin privileges.</p>
            <button (click)="fetchAdminData()" class="btn-danger">
              {{ adminDataLoading ? 'Loading...' : 'Fetch Admin Data' }}
            </button>
            <div *ngIf="adminData" class="data-display">
              <pre>{{ adminData | json }}</pre>
            </div>
          </div>

          <!-- Moderator Content -->
          <div
            *ngIf="isModerator"
            class="permission-section moderator-section"
          >
            <h3>📋 Moderator Section (Visible to Moderators)</h3>
            <p>You have moderator privileges.</p>
            <button (click)="fetchModeratorDashboard()" class="btn-warning">
              {{ moderatorDataLoading ? 'Loading...' : 'Fetch Dashboard' }}
            </button>
          </div>

          <!-- Regular User Content -->
          <div *ngIf="isRegularUser" class="permission-section user-section">
            <h3>👤 User Section</h3>
            <p>You are logged in as a regular user.</p>
            <button (click)="fetchUserProfile()" class="btn-info">
              {{ userDataLoading ? 'Loading...' : 'Fetch My Profile' }}
            </button>
          </div>
        </section>

        <!-- API Call Examples -->
        <section class="info-section">
          <h2>API Call Examples</h2>

          <div class="example-group">
            <h3>Simple GET Request</h3>
            <button (click)="exampleGetRequest()" class="btn-secondary">
              {{ getRequestLoading ? 'Loading...' : 'Make GET Request' }}
            </button>
            <div *ngIf="getRequestResult" class="result">
              <pre>{{ getRequestResult | json }}</pre>
            </div>
          </div>

          <div class="example-group">
            <h3>POST Request with Body</h3>
            <button (click)="examplePostRequest()" class="btn-secondary">
              {{ postRequestLoading ? 'Loading...' : 'Make POST Request' }}
            </button>
            <div *ngIf="postRequestResult" class="result">
              <pre>{{ postRequestResult | json }}</pre>
            </div>
          </div>

          <div class="example-group">
            <h3>Protected Admin Endpoint</h3>
            <button (click)="exampleProtectedRequest()" class="btn-secondary" [disabled]="!isAdmin">
              {{ protectedRequestLoading ? 'Loading...' : 'Access Admin Endpoint' }}
            </button>
            <div *ngIf="protectedRequestResult" class="result">
              <pre>{{ protectedRequestResult | json }}</pre>
            </div>
          </div>
        </section>

        <!-- Session Management -->
        <section class="info-section">
          <h2>Session Management</h2>
          <div class="session-info">
            <p class="status" [class.warning]="isSessionExpiringSoon">
              {{ sessionStatus }}
            </p>
            <div class="button-group">
              <button (click)="refreshTokenIfNeeded()" class="btn-secondary">
                Refresh Token
              </button>
              <button (click)="logout()" class="btn-danger">
                Logout
              </button>
            </div>
          </div>
        </section>
      </div>
    </main>
  `,
  styles: [
    `
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }

      .header {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        color: white;
        padding: 1rem 2rem;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        position: sticky;
        top: 0;
        z-index: 100;
      }

      .header-content {
        max-width: 1200px;
        margin: 0 auto;
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 2rem;
      }

      .header h1 {
        font-size: 1.5rem;
        margin: 0;
      }

      .auth-status {
        display: flex;
        align-items: center;
        gap: 1rem;
      }

      .role-badge {
        padding: 0.4rem 0.8rem;
        border-radius: 6px;
        font-weight: 600;
        font-size: 0.8rem;
      }

      .role-badge.admin {
        background: #fbbf24;
        color: #78350f;
      }

      .role-badge.moderator {
        background: #60a5fa;
        color: #082f49;
      }

      .role-badge.user {
        background: #34d399;
        color: #064e3b;
      }

      .token-status {
        padding: 0.4rem 0.8rem;
        background: rgba(255, 255, 255, 0.2);
        border-radius: 6px;
        font-size: 0.9rem;
      }

      .token-status.warning {
        background: #f87171;
      }

      .btn-logout {
        padding: 0.5rem 1rem;
        background: rgba(255, 255, 255, 0.2);
        border: 1px solid white;
        color: white;
        border-radius: 6px;
        cursor: pointer;
        font-weight: 600;
        transition: background 0.2s;
      }

      .btn-logout:hover {
        background: rgba(255, 255, 255, 0.3);
      }

      .container {
        max-width: 1200px;
        margin: 2rem auto;
        padding: 0 1rem;
      }

      .auth-section {
        background: white;
        padding: 2rem;
        border-radius: 12px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        max-width: 400px;
        margin: 0 auto;
      }

      .auth-section h2 {
        margin-bottom: 1.5rem;
        color: #1f2937;
      }

      .form-group {
        margin-bottom: 1rem;
      }

      .form-group label {
        display: block;
        margin-bottom: 0.5rem;
        font-weight: 600;
        color: #374151;
      }

      .form-group input {
        width: 100%;
        padding: 0.75rem;
        border: 1px solid #d1d5db;
        border-radius: 6px;
        font-size: 1rem;
      }

      .form-group input:focus {
        outline: none;
        border-color: #667eea;
        box-shadow: 0 0 0 3px rgba(102, 126, 234, 0.1);
      }

      .error-message {
        color: #dc2626;
        margin-top: 1rem;
        padding: 0.75rem;
        background: #fee2e2;
        border-radius: 6px;
        font-size: 0.9rem;
      }

      .authenticated-content {
        display: flex;
        flex-direction: column;
        gap: 2rem;
      }

      .info-section {
        background: white;
        padding: 1.5rem;
        border-radius: 12px;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
      }

      .info-section h2 {
        margin-bottom: 1rem;
        color: #1f2937;
        font-size: 1.3rem;
        border-bottom: 2px solid #667eea;
        padding-bottom: 0.5rem;
      }

      .info-section h3 {
        margin: 1rem 0 0.5rem 0;
        color: #374151;
        font-size: 1rem;
      }

      .info-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
        gap: 1rem;
        margin-bottom: 1rem;
      }

      .info-item {
        padding: 1rem;
        background: #f9fafb;
        border-radius: 8px;
        border-left: 3px solid #667eea;
      }

      .info-item label {
        display: block;
        font-weight: 600;
        color: #6b7280;
        font-size: 0.85rem;
        margin-bottom: 0.25rem;
        text-transform: uppercase;
      }

      .info-item span {
        font-size: 1.1rem;
        color: #1f2937;
        font-weight: 500;
      }

      .info-item span.valid {
        color: #10b981;
      }

      .info-item span.expired {
        color: #ef4444;
      }

      .permission-section {
        padding: 1rem;
        margin-bottom: 1rem;
        border-radius: 8px;
        border-left: 4px solid;
      }

      .admin-section {
        border-color: #fbbf24;
        background: #fffbeb;
      }

      .moderator-section {
        border-color: #60a5fa;
        background: #eff6ff;
      }

      .user-section {
        border-color: #34d399;
        background: #f0fdf4;
      }

      .example-group {
        padding: 1rem;
        background: #f3f4f6;
        border-radius: 8px;
        margin-bottom: 1rem;
      }

      .example-group h3 {
        margin-top: 0;
      }

      .result {
        margin-top: 1rem;
        padding: 1rem;
        background: white;
        border-radius: 6px;
        overflow-x: auto;
      }

      .result pre {
        margin: 0;
        font-size: 0.85rem;
        color: #374151;
      }

      .session-info {
        padding: 1rem;
        background: #f0fdf4;
        border-radius: 8px;
      }

      .session-info .status {
        font-size: 1rem;
        margin-bottom: 1rem;
        color: #10b981;
        font-weight: 600;
      }

      .session-info .status.warning {
        color: #f97316;
      }

      .button-group {
        display: flex;
        gap: 1rem;
        flex-wrap: wrap;
      }

      /* Button Styles */
      button {
        padding: 0.75rem 1.5rem;
        border: none;
        border-radius: 6px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s;
        font-size: 0.95rem;
      }

      button:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }

      .btn-primary {
        background: #667eea;
        color: white;
        width: 100%;
      }

      .btn-primary:hover:not(:disabled) {
        background: #5568d3;
      }

      .btn-secondary {
        background: #e5e7eb;
        color: #374151;
      }

      .btn-secondary:hover:not(:disabled) {
        background: #d1d5db;
      }

      .btn-danger {
        background: #ef4444;
        color: white;
      }

      .btn-danger:hover:not(:disabled) {
        background: #dc2626;
      }

      .btn-warning {
        background: #f59e0b;
        color: white;
      }

      .btn-warning:hover:not(:disabled) {
        background: #d97706;
      }

      .btn-info {
        background: #3b82f6;
        color: white;
      }

      .btn-info:hover:not(:disabled) {
        background: #2563eb;
      }
    `,
  ],
})
export class ExampleAuthComponent implements OnInit, OnDestroy {
  // Auth state
  isAuthenticated = false;
  user: any = null;
  error: string | null = null;

  // Login form
  loginForm = {
    username: '',
    password: '',
  };

  // Token info
  isTokenValid = false;
  isTokenExpiringSoon = false;
  formatTokenExpiry = '0s';
  sessionDuration = '';
  sessionStatus = '';
  isSessionExpiringSoon = false;

  // Role checks
  isAdmin = false;
  isModerator = false;
  isRegularUser = false;

  // Data loading states
  adminDataLoading = false;
  moderatorDataLoading = false;
  userDataLoading = false;
  getRequestLoading = false;
  postRequestLoading = false;
  protectedRequestLoading = false;

  // Data displays
  adminData: any = null;
  getRequestResult: any = null;
  postRequestResult: any = null;
  protectedRequestResult: any = null;

  private subscriptions: Subscription[] = [];
  private tokenCheckInterval: any;

  constructor(
    private authService: AuthService,
    private apiService: ApiService,
    private authUtil: AuthUtilService,
  ) {}

  ngOnInit(): void {
    // Subscribe to authentication state
    this.subscriptions.push(
      this.authService.user$.subscribe((user) => {
        this.user = user;
        this.isAuthenticated = !!user;
        this.updateRoleChecks();
        this.updateTokenInfo();
      }),
    );

    // Start token monitoring
    this.startTokenMonitoring();
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach((sub) => sub.unsubscribe());
    if (this.tokenCheckInterval) {
      clearInterval(this.tokenCheckInterval);
    }
  }

  // ============= Authentication =============

  async login(): Promise<void> {
    this.error = null;

    try {
      await this.authService.login(this.loginForm.username, this.loginForm.password);
      this.loginForm = { username: '', password: '' };
    } catch (err: any) {
      this.error = err.message || 'Login failed';
    }
  }

  logout(): void {
    this.authService.logout();
  }

  // ============= Role Checks =============

  private updateRoleChecks(): void {
    this.isAdmin = this.authUtil.isAdmin();
    this.isModerator = this.authUtil.isModerator();
    this.isRegularUser = this.authUtil.isUser();
  }

  // ============= Token Management =============

  private updateTokenInfo(): void {
    if (this.isAuthenticated) {
      this.isTokenValid = this.authService.isTokenValid();
      const expiresIn = this.authService.getTokenExpiresIn();
      this.isTokenExpiringSoon = expiresIn < 300;
      this.formatTokenExpiry = this.authUtil.formatTokenExpiry();
      this.updateSessionInfo();
    }
  }

  private updateSessionInfo(): void {
    const duration = this.authUtil.getSessionDurationRemaining();
    this.sessionDuration = `${duration.days}d ${duration.hours}h ${duration.minutes}m`;
    this.sessionStatus = this.authUtil.getTokenExpiryStatus();
    this.isSessionExpiringSoon = this.authUtil.isSessionExpiringSoon();
  }

  private startTokenMonitoring(): void {
    this.tokenCheckInterval = setInterval(() => {
      if (this.isAuthenticated) {
        this.updateTokenInfo();
      }
    }, 1000);
  }

  showTokenPayload(): void {
    const token = this.authService.getToken();
    if (token) {
      const payload = this.authService.decodeToken(token);
      console.log('Token Payload:', payload);
      alert(JSON.stringify(payload, null, 2));
    }
  }

  async refreshTokenIfNeeded(): Promise<void> {
    const success = await this.authUtil.refreshTokenIfNeeded();
    if (success) {
      alert('Token refreshed successfully');
    } else {
      alert('Token refresh failed. Please login again.');
    }
  }

  // ============= API Call Examples =============

  async fetchAdminData(): Promise<void> {
    this.adminDataLoading = true;
    const response = await this.api.callApi('/api/admin/data', {
      method: 'GET',
      requiredRoles: ['admin'],
    });
    this.adminData = response;
    this.adminDataLoading = false;
  }

  async fetchModeratorDashboard(): Promise<void> {
    this.moderatorDataLoading = true;
    const response = await this.api.callApi('/api/moderator/dashboard', {
      method: 'GET',
      requiredRoles: ['moderator'],
    });
    this.moderatorDataLoading = false;
  }

  async fetchUserProfile(): Promise<void> {
    this.userDataLoading = true;
    const response = await this.api.callApi('/api/user/profile', {
      method: 'GET',
      requireAuth: true,
    });
    this.userDataLoading = false;
  }

  async exampleGetRequest(): Promise<void> {
    this.getRequestLoading = true;
    this.getRequestResult = await this.api.get('/api/example-data', true);
    this.getRequestLoading = false;
  }

  async examplePostRequest(): Promise<void> {
    this.postRequestLoading = true;
    this.postRequestResult = await this.api.post(
      '/api/example-data',
      { name: 'Example', value: 123 },
      true,
    );
    this.postRequestLoading = false;
  }

  async exampleProtectedRequest(): Promise<void> {
    this.protectedRequestLoading = true;
    this.protectedRequestResult = await this.api.callApi('/api/protected/data', {
      method: 'GET',
      requireAuth: true,
      requiredRoles: ['admin'],
    });
    this.protectedRequestLoading = false;
  }

  get api(): ApiService {
    return this.apiService;
  }
}
