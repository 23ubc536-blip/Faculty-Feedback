import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ToastService } from './services/toast.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="card">
      <div class="header">
        <div class="brand small">MyApp</div>
        <button type="button" class="back-link" (click)="cancel()">← Back to sign in</button>
      </div>
      
      <h2>Create account</h2>

      <form (submit)="onSubmit($event)">
        <label>
          <span>Username</span>
          <input type="text" [(ngModel)]="username" name="username" required />
        </label>

        <label>
          <span>Password</span>
          <input type="password" [(ngModel)]="password" name="password" required />
        </label>

        <label>
          <span>Confirm password</span>
          <input type="password" [(ngModel)]="confirmPassword" name="confirmPassword" required />
        </label>

        <div class="actions">
          <button type="submit" [disabled]="loading">{{ loading ? 'Creating account…' : 'Create account' }}</button>
        </div>
      </form>
    </div>
  `,
  styles: [
    `
      .card { 
        background: white; 
        padding: 2rem; 
        border-radius: 12px; 
        box-shadow: 0 8px 30px rgba(20, 20, 50, 0.08); 
        width: 360px; 
        max-width: 95%; 
      }
      .header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 1.5rem;
        padding-bottom: 1rem;
        border-bottom: 1px solid #e2e8f0;
      }
      .brand.small {
        display: inline-block;
        font-weight: 700;
        font-size: 0.9rem;
        color: #334155;
      }
      .back-link {
        background: transparent;
        border: none;
        color: #2563eb;
        cursor: pointer;
        font-weight: 600;
        font-size: 0.85rem;
        padding: 0;
      }
      .back-link:hover {
        color: #1d4ed8;
        text-decoration: underline;
      }
      h2 { 
        margin: 0 0 1rem 0; 
        color: #0f172a;
      }
      label { 
        display: flex; 
        flex-direction: column; 
        margin-bottom: 0.6rem; 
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
      .actions { 
        display: flex; 
        gap: 0.5rem; 
        margin-top: 1rem; 
      }
      button { 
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
    `,
  ],
})
export class RegisterComponent {
  @Output() registered = new EventEmitter<string | null>();

  username = '';
  password = '';
  confirmPassword = '';
  loading = false;
  error: string | null = null;
  success: string | null = null;

  constructor(private toastService: ToastService) {}

  cancel() {
    this.registered.emit(null);
  }

  async onSubmit(e: Event) {
    e.preventDefault();
    this.error = null;
    this.success = null;
    
    if (!this.username || !this.password || !this.confirmPassword) {
      this.error = 'All fields are required';
      this.toastService.error('Validation Error', 'All fields are required');
      return;
    }
    if (this.password !== this.confirmPassword) {
      this.error = 'Passwords do not match';
      this.toastService.error('Password Mismatch', 'The passwords do not match');
      return;
    }

    this.loading = true;
    try {
      const res = await fetch('http://127.0.0.1:8000/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: this.username, password: this.password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const errorMessage = data.detail || data.message || `Registration failed (${res.status})`;
        this.error = errorMessage;
        this.toastService.error('Registration Failed', errorMessage);
        return;
      }
      this.success = data.message || 'Account created';
      this.toastService.success('Account Created', 'Your account has been created successfully! Please sign in.');
      // emit the username so parent can switch back to login and prefill
      setTimeout(() => {
        this.registered.emit(this.username);
      }, 1500);
    } catch (err: any) {
      const errorMessage = (err && err.message) || 'Network error';
      this.error = errorMessage;
      this.toastService.error('Network Error', errorMessage);
    } finally {
      this.loading = false;
    }
  }
}
