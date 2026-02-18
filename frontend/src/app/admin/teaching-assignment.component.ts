import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';
import { ApiService } from '../services/api.service';
import { ToastService } from '../services/toast.service';

interface AssignmentRow {
  assign_id: number;
  program_id: number;
  program_name?: string;
  sem_id: number;
  sem_name?: string;
  section_id: number;
  section_name?: string;
  subject_id: number;
  subject_name?: string;
  staff_id: number;
  staff_name?: string;
  batch_year?: number;
  is_active: boolean;
}

@Component({
  selector: 'app-teaching-assignment',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, InputTextModule, ButtonModule, DropdownModule],
  template: `
    <div class="assignment-admin">
      <h3>Teaching Assignments</h3>

      <div class="form-row">
        <p-dropdown [options]="programs" optionLabel="program_name" optionValue="program_id" placeholder="Program"
          [(ngModel)]="form.program_id" (onChange)="onProgramChange()"></p-dropdown>

        <p-dropdown [options]="semesters" optionLabel="label" optionValue="sem_id" placeholder="Semester"
          [(ngModel)]="form.sem_id"></p-dropdown>

        <!-- Section dropdown removed per request; first section for program will be auto-selected -->

        <p-dropdown [options]="subjects" optionLabel="subject_name" optionValue="subject_id" placeholder="Subject"
          [(ngModel)]="form.subject_id"></p-dropdown>

        <p-dropdown [options]="staffList" optionLabel="staff_name" optionValue="staff_id" placeholder="Staff"
          [(ngModel)]="form.staff_id"></p-dropdown>

        <p-dropdown [options]="batchYears" optionLabel="label" optionValue="value" placeholder="Batch Year"
          [(ngModel)]="form.batch_year"></p-dropdown>

        <button pButton type="button" label="Submit" (click)="onSubmit()"></button>
        <button pButton type="button" label="Clear" class="p-button-secondary" (click)="resetForm()"></button>
      </div>

      <p-table [value]="assignments" [paginator]="true" [rows]="10" responsiveLayout="scroll">
        <ng-template pTemplate="header">
          <tr>
            <th>ID</th>
            <th>Program</th>
            <th>Sem</th>
            <th>Section</th>
            <th>Subject</th>
            <th>Staff</th>
            <th>Batch</th>
            <th>Active</th>
            <th>Actions</th>
          </tr>
        </ng-template>
        <ng-template pTemplate="body" let-row>
          <tr>
            <td>{{ row.assign_id }}</td>
            <td>{{ row.program_name || row.program_id }}</td>
            <td>{{ row.sem_id }} ({{ row.sem_name }})</td>
            <td>{{ row.section_name || row.section_id }}</td>
            <td>{{ row.subject_name || row.subject_id }}</td>
            <td>{{ row.staff_name || row.staff_id }}</td>
            <td>{{ formatBatch(row) }}</td>
            <td>{{ row.is_active ? 'Yes' : 'No' }}</td>
            <td>
              <button pButton type="button" icon="pi pi-pencil" class="p-button-text" (click)="onEdit(row)"></button>
              <button pButton type="button" icon="pi pi-trash" class="p-button-text p-button-danger" (click)="onDelete(row)"></button>
            </td>
          </tr>
        </ng-template>
      </p-table>
    </div>
  `,
  styles: [
    `
      .assignment-admin { padding: 1rem; background: #fff; border-radius: 8px; }
      .form-row { display:flex; gap:0.5rem; align-items:center; margin-bottom:1rem; flex-wrap:wrap }
      p-dropdown { width: 200px; }
    `,
  ],
})
export class TeachingAssignmentComponent implements OnInit {
  assignments: AssignmentRow[] = [];
  programs: any[] = [];
  semesters: any[] = [];
  sections: any[] = [];
  subjects: any[] = [];
  staffList: any[] = [];
  batches: number[] = [];
  batchYears: any[] = [];

  form: any = {
    assign_id: null,
    program_id: null,
    sem_id: null,
    section_id: null,
    subject_id: null,
    staff_id: null,
    batch_year: null,
    is_active: true,
  };

  constructor(private api: ApiService, private toast: ToastService, private cdr: ChangeDetectorRef) {
    this.generateBatches();
  }

  private generateBatches() {
    const now = new Date().getFullYear();
    for (let i = 0; i < 6; i++) {
      this.batches.push(now - i);
    }
    this.batchYears = this.batches.map(y => ({
      label: `${y}-${y + 3}`,
      value: y
    }));
  }

  ngOnInit(): void {
    this.loadPrograms();
    this.loadSemesters();
    this.loadStaff();
    this.loadAssignments();
    
  }

  loadPrograms() {
    this.api.getPrograms().then((res: any) => {
      if (res.success && res.data) this.programs = res.data;
    });
  }

  loadSemesters() {
    this.api.getSemesters().then((res: any) => {
      if (res.success && res.data) {
        // normalize to show sem_id (sem_name)
        this.semesters = res.data.map((s: any) => ({ sem_id: s.sem_id, sem_name: s.sem_name, label: `${s.sem_id} (${s.sem_name})` }));
      }
    });
  }

  loadSections(programId?: number) {
    const pid = programId || this.form.program_id;
    if (!pid) { this.sections = []; this.form.section_id = null; return; }
    this.api.getSectionsByProgram(pid).then((res: any) => {
      if (res.success && res.data) {
        this.sections = res.data;
        // auto-select first section for program when UI omits section selection
        if (!this.form.section_id && this.sections.length) {
          this.form.section_id = this.sections[0].section_id;
        }
      }
    });
  }

  loadSubjects() {
    const pid = this.form.program_id;
    if (!pid) { this.subjects = []; return; }
    this.api.getSubjectsByProgram(pid).then((res: any) => {
      if (res.success && res.data) this.subjects = res.data;
    });
  }

  loadStaff() {
    this.api.getStaffList().then((res: any) => {
      if (res.success && res.data) this.staffList = res.data;
    });
  }

  loadAssignments() {
    this.api.getTeachingAssignments().then((res: any) => {
      if (res.success && res.data) this.assignments = res.data;
      else this.toast.error('Failed to load assignments', res.error);
      this.cdr.detectChanges();
    });
  }

  formatBatch(row: AssignmentRow | any): string {
    const by = row?.batch_year;
    if (by === null || by === undefined || by === '') return '-';
    if (typeof by === 'number') return `${by}-${by + 3}`;
    if (typeof by === 'string') {
      // If it's already a range like '2023-2026', return as-is.
      if (by.includes('-')) return by;
      // If it's a numeric string, convert to number and format.
      const n = parseInt(by, 10);
      if (!isNaN(n)) return `${n}-${n + 3}`;
      return by;
    }
    return String(by);
  }

  resetForm() {
    this.form = { assign_id: null, program_id: null, sem_id: null, section_id: null, subject_id: null, staff_id: null, batch_year: null, is_active: true };
  }

  onProgramChange() {
    this.loadSections();
    this.loadSubjects();
  }

  onSubmit() {
    if (!this.form.program_id || !this.form.sem_id || !this.form.section_id || !this.form.subject_id || !this.form.staff_id) {
      this.toast.error('Please fill program, sem, section, subject and staff');
      return;
    }

    const body = {
      program_id: this.form.program_id,
      sem_id: this.form.sem_id,
      section_id: this.form.section_id,
      subject_id: this.form.subject_id,
      staff_id: this.form.staff_id,
      batch_year: this.form.batch_year,
      is_active: this.form.is_active,
    };

    if (this.form.assign_id) {
      this.api.updateTeachingAssignment(this.form.assign_id, body).then((res: any) => {
        if (res.success) {
          this.toast.success('Assignment updated');
          this.resetForm();
          this.loadAssignments();
        } else {
          this.toast.error('Update failed', res.error);
        }
      });
    } else {
      this.api.createTeachingAssignment(body).then((res: any) => {
        if (res.success) {
          this.toast.success('Assignment created');
          this.resetForm();
          this.loadAssignments();
        } else {
          this.toast.error('Create failed', res.error);
        }
      });
    }
  }

  onEdit(row: AssignmentRow) {
    this.form = { ...row };
  }

  onDelete(row: AssignmentRow) {
    if (!confirm(`Delete assignment #${row.assign_id}?`)) return;
    this.api.deleteTeachingAssignment(row.assign_id).then((res: any) => {
      if (res.success) {
        this.toast.success('Assignment deleted');
        this.loadAssignments();
      } else {
        this.toast.error('Delete failed', res.error);
      }
    });
  }
}
