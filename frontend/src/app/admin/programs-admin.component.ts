import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { ToastService } from '../services/toast.service';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { DropdownModule } from 'primeng/dropdown';

interface ProgramRow {
  program_id: number;
  dept_id: number;
  program_name: string;
  dept_name?: string;
}

@Component({
  selector: 'app-programs-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, InputTextModule, ButtonModule, DropdownModule],
  template: `
    <div class="programs-admin">
      <h3>Programs</h3>

      <div class="form-row">
        <p-dropdown [options]="departments" optionLabel="dept_name" optionValue="dept_id" placeholder="Select Department"
          [(ngModel)]="form.dept_id"></p-dropdown>
        <input pInputText placeholder="Program Name" [(ngModel)]="form.program_name" />
        <button pButton type="button" label="Submit" (click)="onSubmit()"></button>
        <button pButton type="button" label="Clear" class="p-button-secondary" (click)="resetForm()"></button>
      </div>

      <p-table [value]="programs" [paginator]="true" [rows]="10" responsiveLayout="scroll">
        <ng-template pTemplate="header">
          <tr>
            <th>ID</th>
            <th>Department</th>
            <th>Program Name</th>
            <th>Actions</th>
          </tr>
        </ng-template>
        <ng-template pTemplate="body" let-p>
          <tr>
            <td>{{ p.program_id }}</td>
            <td>{{ p.dept_name || p.dept_id }}</td>
            <td>{{ p.program_name }}</td>
            <td>
              <button pButton type="button" icon="pi pi-pencil" class="p-button-text" (click)="onEdit(p)"></button>
              <button pButton type="button" icon="pi pi-trash" class="p-button-text p-button-danger" (click)="onDelete(p)"></button>
            </td>
          </tr>
        </ng-template>
      </p-table>
    </div>
  `,
  styles: [
    `
      .programs-admin { padding: 1rem; background: #fff; border-radius: 8px; }
      .form-row { display:flex; gap:0.5rem; align-items:center; margin-bottom:1rem; }
      p-dropdown { width: 220px; }
      input[pInputText] { width: 320px; }
    `,
  ],
})
export class ProgramsAdminComponent implements OnInit {
  programs: ProgramRow[] = [];
  departments: any[] = [];

  form: any = {
    program_id: null,
    dept_id: null,
    program_name: '',
  };

  constructor(private api: ApiService, private toast: ToastService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    console.log('Initializing ProgramsAdminComponent');
    this.loadDepartments();
    this.loadPrograms();    
  }

  loadDepartments() {
    this.api.getDepartments().then((res: any) => {
      if (res.success && res.data) {
        this.departments = res.data;
        console.log('Loaded departments:', this.departments);
      }
      this.cdr.detectChanges(); 
    });
  }

  loadPrograms() {
    this.api.getPrograms().then((res: any) => {
      if (res.success && res.data) {
        this.programs = res.data;
        console.log('Loaded programs:', this.programs);
      }
      else 
        this.toast.error('Failed to load programs', res.error);
      this.cdr.detectChanges();
    });
  }

  resetForm() {
    this.form = { program_id: null, dept_id: null, program_name: '' };
  }

  onSubmit() {
    if (!this.form.dept_id || !this.form.program_name) {
      this.toast.error('Please fill department and program name');
      return;
    }

    if (this.form.program_id) {
      const id = this.form.program_id;
      const body = { dept_id: this.form.dept_id, program_name: this.form.program_name };
      this.api.updateProgram(id, body).then((res: any) => {
        if (res.success) {
          this.toast.success('Program updated');
          this.resetForm();
          this.loadPrograms();
        } else {
          this.toast.error('Update failed', res.error);
        }
      });
    } else {
      const body = { dept_id: this.form.dept_id, program_name: this.form.program_name };
      this.api.createProgram(body).then((res: any) => {
        if (res.success) {
          this.toast.success('Program created');
          this.resetForm();
          this.loadPrograms();
        } else {
          this.toast.error('Create failed', res.error);
        }
      });
    }
  }

  onEdit(p: ProgramRow) {
    this.form = { ...p };
    this.form.program_id = p.program_id;
  }

  onDelete(p: ProgramRow) {
    if (!confirm(`Delete program ${p.program_name}?`)) return;
    this.api.deleteProgram(p.program_id).then((res: any) => {
      if (res.success) {
        this.toast.success('Program deleted');
        this.loadPrograms();
      } else {
        this.toast.error('Delete failed', res.error);
      }
    });
  }
}
