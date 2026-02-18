import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { ToastService } from '../services/toast.service';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';

interface SubjectRow {
  subject_id: number;
  program_id: number;
  sem_id?: number;
  subject_code: string;
  subject_name: string;
  program_name?: string;
  sem_name?: string;
}

@Component({
  selector: 'app-subject-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, InputTextModule, ButtonModule, DropdownModule],
  template: `
    <div class="subject-admin">
      <h3>Subjects</h3>

      <div class="form-row">
        <p-dropdown [options]="programs" optionLabel="program_name" optionValue="program_id" placeholder="Select Program"
          [(ngModel)]="form.program_id"></p-dropdown>
        <input pInputText placeholder="Subject Code" [(ngModel)]="form.subject_code" />
        <input pInputText placeholder="Subject Name" [(ngModel)]="form.subject_name" />
        <button pButton type="button" label="Submit" (click)="onSubmit()"></button>
        <button pButton type="button" label="Clear" class="p-button-secondary" (click)="resetForm()"></button>
      </div>

      <p-table [value]="subjects" [paginator]="true" [rows]="10" responsiveLayout="scroll">
        <ng-template pTemplate="header">
          <tr>
            <th>ID</th>
            <th>Program</th>
            <th>Sem</th>
            <th>Code</th>
            <th>Name</th>
            <th>Actions</th>
          </tr>
        </ng-template>
        <ng-template pTemplate="body" let-sub>
          <tr>
            <td>{{ sub.subject_id }}</td>
            <td>{{ sub.program_name || sub.program_id }}</td>
            <td>{{ sub.sem_name || sub.sem_id }}</td>
            <td>{{ sub.subject_code }}</td>
            <td>{{ sub.subject_name }}</td>
            <td>
              <button pButton type="button" icon="pi pi-pencil" class="p-button-text" (click)="onEdit(sub)"></button>
              <button pButton type="button" icon="pi pi-trash" class="p-button-text p-button-danger" (click)="onDelete(sub)"></button>
            </td>
          </tr>
        </ng-template>
      </p-table>
    </div>
  `,
  styles: [
    `
      .subject-admin { padding: 1rem; background: #fff; border-radius: 8px; }
      .form-row { display:flex; gap:0.5rem; align-items:center; margin-bottom:1rem; }
      p-dropdown { width: 220px; }
      input[pInputText] { width: 220px; }
    `,
  ],
})
export class SubjectAdminComponent implements OnInit {
  subjects: SubjectRow[] = [];
  programs: any[] = [];

  form: any = {
    subject_id: null,
    program_id: null,
    subject_code: '',
    subject_name: '',
  };

  constructor(private api: ApiService, private toast: ToastService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadPrograms();
    this.loadSubjects();
  }

  loadPrograms() {
    this.api.getPrograms().then((res: any) => {
      if (res.success && res.data) {
        this.programs = res.data;
        this.cdr.detectChanges();
      }
      
    
    });
  }
  loadSubjects() {
    this.api.getSubjects().then((res: any) => {
      if (res.success && res.data) this.subjects = res.data;
      else this.toast.error('Failed to load subjects', res.error);
      this.cdr.detectChanges();
    });
  }

  resetForm() {
    this.form = { subject_id: null, program_id: null, sem_id: null, subject_code: '', subject_name: '' };
  }

  onSubmit() {
    if (!this.form.program_id || !this.form.subject_code || !this.form.subject_name) {
      this.toast.error('Please fill program, subject code and subject name');
      return;
    }

    if (this.form.subject_id) {
      const id = this.form.subject_id;
      const body = {
        program_id: this.form.program_id,
        subject_code: this.form.subject_code,
        subject_name: this.form.subject_name,
      };
      this.api.updateSubject(id, body).then((res: any) => {
        if (res.success) {
          this.toast.success('Subject updated');
          this.resetForm();
          this.loadSubjects();
        } else {
          this.toast.error('Update failed', res.error);
        }
      });
    } else {
      const body = {
        program_id: this.form.program_id,
        subject_code: this.form.subject_code,
        subject_name: this.form.subject_name,
      };
      this.api.createSubject(body).then((res: any) => {
        if (res.success) {
          this.toast.success('Subject created');
          this.resetForm();
          this.loadSubjects();
        } else {
          this.toast.error('Create failed', res.error);
        }
      });
    }
  }

  onEdit(sub: SubjectRow) {
    this.form = { ...sub };
    // ensure subject_id set
    this.form.subject_id = sub.subject_id;
  }

  onDelete(sub: SubjectRow) {
    if (!confirm(`Delete subject ${sub.subject_name}?`)) return;
    this.api.deleteSubject(sub.subject_id).then((res: any) => {
      if (res.success) {
        this.toast.success('Subject deleted');
        this.loadSubjects();
      } else {
        this.toast.error('Delete failed', res.error);
      }
    });
  }
}
