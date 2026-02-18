import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { ToastService } from '../services/toast.service';

@Component({
  selector: 'app-create-admin',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="admin-creation-container">
      <div class="card">
        <h3>Create Admin User</h3>

        <form (submit)="onSubmit($event)" *ngIf="!submitted; else successView">
          <div class="form-group">
            <label for="username">
              <span>Username</span>
              <span class="required">*</span>
            </label>
            <input 
              type="text" 
              id="username"
              [(ngModel)]="formData.username" 
              name="username"
              placeholder="Enter username"
              required 
              minlength="3" />
          </div>

          <div class="form-group">
            <label for="password">
              <span>Password</span>
              <span class="required">*</span>
            </label>
            <input 
              type="password" 
              id="password"
              [(ngModel)]="formData.password" 
              name="password"
              placeholder="Enter password"
              required 
              minlength="6" />
            <small class="hint">Minimum 6 characters</small>
          </div>

          <div class="form-group">
            <label for="confirmPassword">
              <span>Confirm Password</span>
              <span class="required">*</span>
            </label>
            <input 
              type="password" 
              id="confirmPassword"
              [(ngModel)]="formData.confirmPassword" 
              name="confirmPassword"
              placeholder="Confirm password"
              required />
          </div>

          <div class="password-strength" *ngIf="formData.password">
            <div class="strength-label">Password Strength:</div>
            <div class="strength-bar">
              <div class="strength-fill" [class]="getPasswordStrength()" [style.width.%]="getPasswordStrengthPercent()"></div>
            </div>
            <small [class]="'strength-text ' + getPasswordStrengthText().toLowerCase()">
              {{ getPasswordStrengthText() }}
            </small>
          </div>

          <div class="form-group actions">
            <button type="submit" [disabled]="loading" class="btn-primary">
              {{ loading ? 'Creating Admin...' : 'Create Admin User' }}
            </button>
            <button type="button" (click)="resetForm()" class="btn-secondary">
              Clear
            </button>
          </div>

          <div class="error" *ngIf="error">
            <span class="error-icon">⚠️</span>
            {{ error }}
          </div>
        </form>

        <ng-template #successView>
          <div class="success-message">
            <div class="success-icon">✓</div>
            <h4>Admin User Created Successfully!</h4>
            <p>
              <strong>{{ formData.username }}</strong> has been granted admin privileges.
            </p>
            <p class="subtitle">This user can now access the admin console and manage the system.</p>
            <button (click)="resetForm()" class="btn-primary">Create Another Admin</button>
          </div>
        </ng-template>
      </div>
    </div>
  `,
  styles: [`
    .admin-creation-container {
      width: 100%;
      max-width: 600px;
      margin: 0 auto;
    }

    .card {
      background: #fff;
      padding: 2rem;
      border-radius: 10px;
      box-shadow: 0 4px 20px rgba(20, 20, 50, 0.1);
    }

    h3 {
      margin: 0 0 1.5rem 0;
      color: #1e293b;
      font-size: 1.25rem;
      font-weight: 600;
    }

    .form-group {
      margin-bottom: 1.5rem;
      display: flex;
      flex-direction: column;
    }

    label {
      margin-bottom: 0.5rem;
      font-weight: 500;
      color: #334155;
      display: flex;
      gap: 0.25rem;
    }

    .required {
      color: #dc2626;
      font-weight: 700;
    }

    input {
      padding: 0.75rem;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      font-size: 1rem;
      font-family: inherit;
      transition: all 0.2s;
    }

    input:focus {
      outline: none;
      border-color: #2563eb;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
    }

    .hint {
      font-size: 0.85rem;
      color: #94a3b8;
      margin-top: 0.3rem;
    }

    .password-strength {
      margin-bottom: 1rem;
    }

    .strength-label {
      font-size: 0.85rem;
      font-weight: 500;
      color: #334155;
      margin-bottom: 0.5rem;
    }

    .strength-bar {
      height: 4px;
      background-color: #e2e8f0;
      border-radius: 2px;
      overflow: hidden;
    }

    .strength-fill {
      height: 100%;
      transition: all 0.3s ease;
    }

    .strength-fill.weak {
      background-color: #ef4444;
    }

    .strength-fill.fair {
      background-color: #f97316;
    }

    .strength-fill.good {
      background-color: #eab308;
    }

    .strength-fill.strong {
      background-color: #22c55e;
    }

    .strength-text {
      font-size: 0.85rem;
      margin-top: 0.3rem;
      display: block;
    }

    .strength-text.weak {
      color: #ef4444;
    }

    .strength-text.fair {
      color: #f97316;
    }

    .strength-text.good {
      color: #eab308;
    }

    .strength-text.strong {
      color: #22c55e;
    }

    .actions {
      display: flex;
      gap: 1rem;
      margin-top: 2rem;
    }

    button {
      padding: 0.75rem 1.5rem;
      border: none;
      border-radius: 6px;
      font-size: 1rem;
      font-weight: 500;
      cursor: pointer;
      transition: all 0.2s;
    }

    .btn-primary {
      background-color: #2563eb;
      color: white;
      flex: 1;
    }

    .btn-primary:hover:not(:disabled) {
      background-color: #1d4ed8;
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(37, 99, 235, 0.3);
    }

    .btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .btn-secondary {
      background-color: #e2e8f0;
      color: #334155;
      flex: 1;
    }

    .btn-secondary:hover {
      background-color: #cbd5e1;
    }

    .error {
      background-color: #fee2e2;
      color: #991b1b;
      padding: 1rem;
      border-radius: 6px;
      border-left: 4px solid #dc2626;
      display: flex;
      gap: 0.75rem;
      align-items: flex-start;
      margin-top: 1rem;
    }

    .error-icon {
      font-size: 1.25rem;
    }

    .success-message {
      text-align: center;
      padding: 2rem;
    }

    .success-icon {
      font-size: 3rem;
      display: block;
      margin-bottom: 1rem;
      animation: popIn 0.4s ease-out;
    }

    .success-message h4 {
      margin: 1rem 0 0.5rem 0;
      color: #059669;
      font-size: 1.25rem;
    }

    .success-message p {
      color: #475569;
      margin: 0.5rem 0;
    }

    .subtitle {
      color: #94a3b8;
      font-size: 0.9rem;
      margin: 1rem 0 1.5rem 0;
    }

    @keyframes popIn {
      0% {
        transform: scale(0);
        opacity: 0;
      }
      50% {
        transform: scale(1.2);
      }
      100% {
        transform: scale(1);
        opacity: 1;
      }
    }
  `],
})
export class CreateAdminComponent {
  formData = {
    username: '',
    password: '',
    confirmPassword: '',
  };

  loading = false;
  error: string | null = null;
  submitted = false;

  constructor(private api: ApiService, private toastService: ToastService) {}

  getPasswordStrength(): string {
    const pwd = this.formData.password;
    
    if (pwd.length < 6) return 'weak';
    
    let strength = 0;
    
    // Length
    if (pwd.length >= 8) strength++;
    if (pwd.length >= 12) strength++;
    
    // Lowercase
    if (/[a-z]/.test(pwd)) strength++;
    
    // Uppercase
    if (/[A-Z]/.test(pwd)) strength++;
    
    // Numbers
    if (/[0-9]/.test(pwd)) strength++;
    
    // Special characters
    if (/[!@#$%^&*]/.test(pwd)) strength++;
    
    if (strength <= 2) return 'weak';
    if (strength <= 3) return 'fair';
    if (strength <= 4) return 'good';
    return 'strong';
  }

  getPasswordStrengthPercent(): number {
    const pwd = this.formData.password;
    if (!pwd) return 0;
    
    let strength = 0;
    
    if (pwd.length >= 8) strength++;
    if (pwd.length >= 12) strength++;
    if (/[a-z]/.test(pwd)) strength++;
    if (/[A-Z]/.test(pwd)) strength++;
    if (/[0-9]/.test(pwd)) strength++;
    if (/[!@#$%^&*]/.test(pwd)) strength++;
    
    return (strength / 6) * 100;
  }

  getPasswordStrengthText(): string {
    return this.getPasswordStrength().charAt(0).toUpperCase() + this.getPasswordStrength().slice(1);
  }

  async onSubmit(e: Event) {
    e.preventDefault();
    this.error = null;

    // Validation
    if (!this.formData.username || !this.formData.password || !this.formData.confirmPassword) {
      this.error = 'Please fill in all required fields';
      this.toastService.error('Validation Error', this.error);
      return;
    }

    if (this.formData.username.length < 3) {
      this.error = 'Username must be at least 3 characters';
      this.toastService.error('Validation Error', this.error);
      return;
    }

    if (this.formData.password.length < 6) {
      this.error = 'Password must be at least 6 characters';
      this.toastService.error('Validation Error', this.error);
      return;
    }

    if (this.formData.password !== this.formData.confirmPassword) {
      this.error = 'Passwords do not match';
      this.toastService.error('Password Mismatch', this.error);
      return;
    }

    this.loading = true;
    try {
      const payload = {
        username: this.formData.username,
        password: this.formData.password,
        role: 'ADMIN',
      };

      const res = await this.api.createUser(payload);
      if (!res.success) {
        this.error = res.error || 'Failed to create admin user';
        this.toastService.error('Error', this.error || 'Failed to create admin user');
      } else {
        this.submitted = true;
        this.toastService.success('Success', 'Admin user created successfully!');
      }
    } catch (err: any) {
      this.error = err?.message || 'Network error';
      this.toastService.error('Error', this.error || 'Network error');
    } finally {
      this.loading = false;
    }
  }

  resetForm() {
    this.formData = {
      username: '',
      password: '',
      confirmPassword: '',
    };
    this.submitted = false;
    this.error = null;
  }
}
