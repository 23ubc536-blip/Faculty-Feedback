import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { ToastService } from '../services/toast.service';

interface Department {
  dept_id: number;
  dept_name: string;
}

@Component({
  selector: 'app-staff-registration',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="registration-container">
      <div class="card">
        <h3>Register New Staff Member</h3>

        <form (submit)="onSubmit($event)" *ngIf="!submitted; else successView">
          <div class="form-group">
            <label for="staff_code">
              <span>Staff Code</span>
              <span class="required">*</span>
            </label>
            <input 
              type="text" 
              id="staff_code"
              [(ngModel)]="formData.staff_code" 
              name="staff_code"
              placeholder="e.g., STAFF001"
              required />
          </div>

          <div class="form-group">
            <label for="staff_name">
              <span>Staff Name</span>
              <span class="required">*</span>
            </label>
            <input 
              type="text" 
              id="staff_name"
              [(ngModel)]="formData.staff_name" 
              name="staff_name"
              placeholder="Enter full name"
              required />
          </div>

          <div class="form-group">
            <label for="dept_id">
              <span>Department</span>
              <span class="required">*</span>
            </label>
            <select 
              id="dept_id"
              [(ngModel)]="formData.dept_id" 
              name="dept_id" 
              required>
              <option value="">-- Select Department --</option>
              <option *ngFor="let d of departments" [value]="d.dept_id">{{ d.dept_name }}</option>
            </select>
          </div>

          <div class="form-group actions">
            <button type="submit" [disabled]="loading" class="btn-primary">
              {{ loading ? 'Creating Staff...' : 'Register Staff' }}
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
            <h4>Staff Registered Successfully!</h4>
            <p>
              <strong>{{ formData.staff_name }}</strong> has been registered with Code: <strong>{{ formData.staff_code }}</strong>
            </p>
            <p class="subtitle">A user account has been created with staff code as username.</p>
            <button (click)="resetForm()" class="btn-primary">Register Another Staff</button>
          </div>
        </ng-template>
      </div>
    </div>
  `,
  styles: [`
    .registration-container {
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

    input, select {
      padding: 0.75rem;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      font-size: 1rem;
      font-family: inherit;
      transition: all 0.2s;
    }

    input:focus, select:focus {
      outline: none;
      border-color: #2563eb;
      box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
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
export class StaffRegistrationComponent implements OnInit {
  formData = {
    staff_code: '',
    staff_name: '',
    dept_id: null as number | null,
  };

  departments: Department[] = [];
  loading = false;
  error: string | null = null;
  submitted = false;

  constructor(private api: ApiService, private toastService: ToastService) {}

  ngOnInit() {
    this.loadDepartments();
  }

  async loadDepartments() {
    try {
      const res = await this.api.getDepartments();
      if (res.success && Array.isArray(res.data)) {
        this.departments = res.data;
      }
    } catch (err) {
      console.error('Failed to load departments:', err);
    }
  }

  async onSubmit(e: Event) {
    e.preventDefault();
    this.error = null;

    if (!this.formData.staff_code || !this.formData.staff_name || !this.formData.dept_id) {
      this.error = 'Please fill in all required fields';
      this.toastService.error('Validation Error', this.error);
      return;
    }

    this.loading = true;
    try {
      const payload = {
        staff_code: this.formData.staff_code,
        staff_name: this.formData.staff_name,
        dept_id: this.formData.dept_id,
      };

      const res = await this.api.createStaff(payload);
      if (!res.success) {
        this.error = res.error || 'Failed to register staff';
        this.toastService.error('Error', this.error || 'Failed to register staff');
      } else {
        this.submitted = true;
        this.toastService.success('Success', 'Staff registered successfully!');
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
      staff_code: '',
      staff_name: '',
      dept_id: null,
    };
    this.submitted = false;
    this.error = null;
  }
}
