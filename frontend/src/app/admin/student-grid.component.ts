import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { ToastService } from '../services/toast.service';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';

export interface Student {
  student_id?: number;
  student_name?: string;
  reg_no?: string;
  program_name?: string;
  section_name?: string;
  batch_year?: number;
  created_at?: string;
}

@Component({
  selector: 'app-student-grid',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, InputTextModule, ButtonModule],
  template: `
    <div class="student-grid">
      <h3>All Students</h3>

      <div class="search-bar">
        <input
          type="text"
          pInputText
          placeholder="Search by name or roll number..."
          [(ngModel)]="searchTerm"
          (ngModelChange)="onSearch($event)"
          class="search-input"
        />
        <button pButton type="button" label="Clear" (click)="clearSearch()" class="clear-btn"></button>
      </div>

      <p-table
        [value]="students"
        [loading]="loading"
        responsiveLayout="scroll"
        [rows]="10"
        [paginator]="true"
        styleClass="p-datatable-striped"
      >
        <ng-template pTemplate="header">
          <tr>
            <th>ID</th>
            <th>Name</th>
            <th>Roll No</th>
            <th>Program</th>
            <th>Section</th>
            <th>Batch</th>
          </tr>
        </ng-template>
        <ng-template pTemplate="body" let-st>
          <tr>
            <td>{{ st.student_id || '-' }}</td>
            <td>{{ st.student_name || '-' }}</td>
            <td>{{ st.reg_no || '-' }}</td>
            <td>{{ st.program_name || '-' }}</td>
            <td>{{ st.section_name || '-' }}</td>
            <td>{{ st.batch_year || '-' }}</td>
          </tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr>
            <td colspan="6" class="text-center">No students found</td>
          </tr>
        </ng-template>
        <ng-template pTemplate="loadingbody">
          <tr>
            <td colspan="6" class="text-center">Loading students...</td>
          </tr>
        </ng-template>
      </p-table>

      <div class="grid-info">Total Students: {{ students.length }}</div>
    </div>
  `,
  styles: [
    `
      .student-grid { padding: 1rem; background: #f8f9fa; border-radius: 8px; }
      h3 { margin: 0 0 1rem 0; }
      .search-bar { display:flex; gap:0.5rem; margin-bottom:1rem; }
      .search-input { flex:1; padding:0.5rem; }
      .clear-btn { padding:0.4rem 0.8rem; }
      .grid-info { margin-top:1rem; color:#64748b; }
      .text-center { text-align:center; padding:1.5rem; color:#94a3b8; }
    `,
  ],
})
export class StudentGridComponent implements OnInit {
  students: Student[] = [];
  searchTerm = '';
  loading = false;

  constructor(private api: ApiService, private toast: ToastService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadStudents();
  }

  loadStudents(): void {
    this.loading = true;
    this.api
      .getStudents(this.searchTerm)
      .then((res) => {
        if (res.success && Array.isArray(res.data)) {
          this.students = res.data;
        } else if (res.success && res.data) {
          // If backend returns an object, try to pick an array property
          if (Array.isArray((res.data as any).results)) {
            this.students = (res.data as any).results;
          } else {
            this.students = [];
          }
        } else {
          this.toast.error('Failed to load students', res.error);
        }
        this.loading = false;
        this.cdr.detectChanges();
      })
      .catch((err) => {
        this.toast.error('Error loading students', err?.message || err);
        this.loading = false;
      });
  }

  onSearch(term: string): void {
    this.searchTerm = term;
    this.loadStudents();
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.loadStudents();
  }
}
