import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { ToastService } from '../services/toast.service';

interface Program {
  program_id: number;
  dept_id: number;
  program_name: string;
}

interface Section {
  section_id: number;
  program_id: number;
  section_name: string;
  batch_year: number;
}

@Component({
  selector: 'app-student-registration',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="registration-container">
      <div class="card">
        <h3>Register New Student</h3>
        
        <form (submit)="onSubmit($event)" *ngIf="!submitted; else successView">
          <div class="form-group">
            <label for="student_name">
              <span>Student Name</span>
              <span class="required">*</span>
            </label>
            <input 
              type="text" 
              id="student_name"
              [(ngModel)]="formData.student_name" 
              name="student_name"
              placeholder="Enter full name"
              required />
          </div>

          <div class="form-group">
            <label for="reg_no">
              <span>Roll Number</span>
              <span class="required">*</span>
            </label>
            <input 
              type="text" 
              id="reg_no"
              [(ngModel)]="formData.reg_no" 
              name="reg_no"
              placeholder="e.g., BCA2021001"
              required />
          </div>

          <div class="form-group">
            <label for="batch_year">
              <span>Batch Year</span>
              <span class="required">*</span>
            </label>
            <select 
              id="batch_year"
              [(ngModel)]="formData.batch_year" 
              name="batch_year" 
              required
              (change)="onBatchChange()">
              <option value="">-- Select Batch --</option>
              <option *ngFor="let y of batches" [ngValue]="y">{{ y }}-{{ y + 3 }}</option>
            </select>
          </div>

          <div class="form-group">
            <label for="program_id">
              <span>Program / Course</span>
              <span class="required">*</span>
            </label>
            <select 
              id="program_id"
              [(ngModel)]="formData.program_id" 
              name="program_id" 
              required
              (change)="onProgramChange()">
              <option value="">-- Select Program --</option>
              <option *ngFor="let p of programs" [ngValue]="p.program_id">{{ p.program_name }}</option>
            </select>
          </div>

          <div class="form-group" *ngIf="!hideSection">
            <label for="section_id">
              <span>Section</span>
              <span class="required">*</span>
            </label>
            <select 
              id="section_id"
              [(ngModel)]="formData.section_id" 
              name="section_id" 
              required
              [disabled]="!formData.program_id">
              <option value="">-- Select Section --</option>
              <option *ngFor="let s of filteredSections" [ngValue]="s.section_id">
                {{ s.section_name }} (Batch: {{ s.batch_year }})
              </option>
            </select>
          </div>

          <div class="form-group">
            <label for="current_sem_id">
              <span>Current Semester (Optional)</span>
            </label>
            <select 
              id="current_sem_id"
              [(ngModel)]="formData.current_sem_id" 
              name="current_sem_id">
              <option [ngValue]="null">-- Auto-calculate --</option>
              <option *ngFor="let sem of semesters" [ngValue]="sem.sem_id">
                {{ sem.sem_name }}
              </option>
            </select>
          </div>

          <div class="form-group actions">
            <button type="submit" [disabled]="loading" class="btn-primary">
              {{ loading ? 'Creating Student...' : 'Register Student' }}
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
            <h4>Student Registered Successfully!</h4>
            <p>
              <strong>{{ formData.student_name }}</strong> has been registered with Roll Number: <strong>{{ formData.reg_no }}</strong>
            </p>
            <p class="subtitle">A user account has been created with the roll number as username and password.</p>
            <button (click)="resetForm()" class="btn-primary">Register Another Student</button>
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

    select:disabled {
      background-color: #f1f5f9;
      cursor: not-allowed;
      opacity: 0.6;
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
export class StudentRegistrationComponent implements OnInit {
  formData = {
    student_name: '',
    reg_no: '',
    batch_year: null as number | null,
    program_id: null as number | null,
    section_id: null as number | null,
    current_sem_id: null as number | null,
  };

  programs: Program[] = [];
  sections: Section[] = [];
  filteredSections: Section[] = [];
  semesters: any[] = [];
  batches: number[] = [];

  loading = false;
  error: string | null = null;
  submitted = false;
  // Hide section selector in the UI per request and use default 'A' on save
  hideSection = true;

  constructor(private api: ApiService, private toastService: ToastService) {
    this.generateBatches();
  }

  ngOnInit() {
    this.loadPrograms();
    this.loadSections();
    this.loadSemesters();
  }

  generateBatches() {
    const now = new Date().getFullYear();
    for (let i = 0; i < 6; i++) {
      this.batches.push(now - i);
    }
  }

  async loadPrograms() {
    try {
      const res = await this.api.getPrograms();
      if (res.success && Array.isArray(res.data)) {
        this.programs = res.data;
      }
    } catch (err) {
      console.error('Failed to load programs:', err);
    }
  }

  async loadSections() {
    try {
      const res = await this.api.getSections();
      if (res.success && Array.isArray(res.data)) {
        this.sections = res.data;
      }
    } catch (err) {
      console.error('Failed to load sections:', err);
    }
  }

  async loadSemesters() {
    try {
      const res = await this.api.getSemesters();
      if (res.success && Array.isArray(res.data)) {
        this.semesters = res.data;
      }
    } catch (err) {
      console.error('Failed to load semesters:', err);
    }
  }

  onBatchChange() {
    // Filter sections by batch year when batch changes
    this.filteredSections = this.sections.filter(
      s => s.batch_year === this.formData.batch_year
    );
    this.formData.section_id = null;
  }

  onProgramChange() {
    // Filter sections by program when program changes
    if (this.formData.batch_year) {
      this.filteredSections = this.sections.filter(
        s => s.program_id === this.formData.program_id && s.batch_year === this.formData.batch_year
      );
    } else {
      this.filteredSections = this.sections.filter(
        s => s.program_id === this.formData.program_id
      );
    }
    this.formData.section_id = null;
  }

  async onSubmit(e: Event) {
    e.preventDefault();
    this.error = null;

    // If section is hidden, map default section name 'A' to a numeric section_id
    if (this.hideSection && !this.formData.section_id) {
      const defaultSectionId = this.getDefaultSectionId('A');
      if (defaultSectionId != null) {
        this.formData.section_id = defaultSectionId;
      }
    }

    // Validation
    if (!this.formData.student_name || !this.formData.reg_no || !this.formData.batch_year || 
        !this.formData.program_id || !this.formData.section_id) {
      this.error = 'Please fill in all required fields';
      this.toastService.error('Validation Error', this.error);
      return;
    }

    this.loading = true;
    try {
      const payload = {
        student_name: this.formData.student_name,
        reg_no: this.formData.reg_no,
        batch_year: this.formData.batch_year,
        program_id: this.formData.program_id,
        section_id: this.formData.section_id,
        current_sem_id: this.formData.current_sem_id,
      };

      const res = await this.api.createStudent(payload);
      if (!res.success) {
        this.error = res.error || 'Failed to register student';
        this.toastService.error('Error', this.error);
      } else {
        this.submitted = true;
        this.toastService.success('Success', 'Student registered successfully!');
      }
    } catch (err: any) {
      this.error = err?.message || 'Network error';
      this.toastService.error('Error', this.error || 'Network error');
    } finally {
      this.loading = false;
    }
  }

  /**
   * Find a section by name (prefer matching program and batch when available).
   * Returns section_id or null if not found.
   */
  getDefaultSectionId(sectionName: string): number | null {
    if (!this.sections || this.sections.length === 0) return null;

    // Prefer section matching program and batch if those are selected
    let found = this.sections.find(s => s.section_name === sectionName &&
      (this.formData.program_id ? s.program_id === this.formData.program_id : true) &&
      (this.formData.batch_year ? s.batch_year === this.formData.batch_year : true)
    );
    if (found) return found.section_id;

    // Otherwise prefer any section with the name
    found = this.sections.find(s => s.section_name === sectionName);
    if (found) return found.section_id;

    // Otherwise fallback to the first available section
    return this.sections.length ? this.sections[0].section_id : null;
  }

  resetForm() {
    this.formData = {
      student_name: '',
      reg_no: '',
      batch_year: null,
      program_id: null,
      section_id: null,
      current_sem_id: null,
    };
    this.submitted = false;
    this.error = null;
    this.filteredSections = [];
  }
}
