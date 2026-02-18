import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { ToastService } from '../services/toast.service';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { Subject } from 'rxjs';
import { debounceTime, takeUntil } from 'rxjs/operators';

export interface Staff {
  user_id: number;
  staff_id?: number;
  staff_name?: string;
  staff_code?: string;
  username: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

@Component({
  selector: 'app-staff-grid',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, InputTextModule, ButtonModule],
  template: `
    <div class="staff-grid">
      <h3>All Staff Members</h3>
      
      <div class="search-bar">
        <input 
          type="text" 
          pInputText 
          placeholder="Search by username or staff name..." 
          [(ngModel)]="searchTerm"
          (ngModelChange)="onSearch($event)"
          class="search-input"
        />
        <button pButton type="button" label="Clear" (click)="clearSearch()" class="clear-btn"></button>
      </div>

      <p-table 
        [value]="staff" 
        [loading]="loading"
        responsiveLayout="scroll"
        [rows]="10"
        [paginator]="true"
        [globalFilterFields]="['username', 'staff_name', 'role']"
        styleClass="p-datatable-striped"
      >
        <ng-template pTemplate="header">
          <tr>
            <th>Staff ID</th>
            <th>Staff Name</th>
            <th>Username</th>
            <th>Role</th>
            <th>Status</th>
            <th>Created At</th>
          </tr>
        </ng-template>
        <ng-template pTemplate="body" let-staffMember>
          <tr>
            <td>{{ staffMember.staff_id || staffMember.user_id }}</td>
            <td>{{ staffMember.staff_name || '-' }}</td>
            <td>{{ staffMember.username }}</td>
            <td>
              <span class="role-badge staff">
                {{ staffMember.role }}
              </span>
            </td>
            <td>
              <span class="status-badge" [class.active]="staffMember.is_active" [class.inactive]="!staffMember.is_active">
                {{ staffMember.is_active ? 'Active' : 'Inactive' }}
              </span>
            </td>
            <td>{{ staffMember.created_at | date: 'medium' }}</td>
          </tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr>
            <td colspan="6" class="text-center">No staff members found</td>
          </tr>
        </ng-template>
        <ng-template pTemplate="loadingbody">
          <tr>
            <td colspan="6" class="text-center">Loading staff members...</td>
          </tr>
        </ng-template>
      </p-table>

      <div class="grid-info">
        Total Staff Members: {{ staff.length }}
      </div>
    </div>
  `,
  styles: [
    `
      .staff-grid {
        padding: 1.5rem;
        background: #f8f9fa;
        border-radius: 8px;
      }
      
      h3 {
        margin: 0 0 1.5rem 0;
        color: #1e293b;
        font-size: 1.25rem;
      }
      
      .search-bar {
        display: flex;
        gap: 0.75rem;
        margin-bottom: 1.5rem;
      }
      
      .search-input {
        flex: 1;
        padding: 0.6rem 0.8rem;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        font-size: 0.95rem;
      }
      
      .search-input:focus {
        outline: none;
        border-color: #2563eb;
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
      }
      
      .clear-btn {
        padding: 0.6rem 1.2rem;
        background: #e2e8f0;
        color: #475569;
        border: none;
        border-radius: 6px;
        cursor: pointer;
        font-weight: 500;
        transition: background 0.2s;
      }
      
      .clear-btn:hover {
        background: #cbd5e1;
      }
      
      .role-badge {
        display: inline-block;
        padding: 0.35rem 0.75rem;
        border-radius: 6px;
        font-size: 0.85rem;
        font-weight: 600;
      }
      
      .role-badge.staff {
        background: #fef3c7;
        color: #92400e;
      }
      
      .status-badge {
        display: inline-block;
        padding: 0.35rem 0.75rem;
        border-radius: 6px;
        font-size: 0.85rem;
        font-weight: 600;
      }
      
      .status-badge.active {
        background: #dcfce7;
        color: #166534;
      }
      
      .status-badge.inactive {
        background: #f1f5f9;
        color: #64748b;
      }
      
      .grid-info {
        margin-top: 1rem;
        padding: 0.75rem;
        background: white;
        border-radius: 6px;
        font-size: 0.9rem;
        color: #64748b;
      }
      
      .text-center {
        text-align: center;
        padding: 2rem;
        color: #94a3b8;
      }
      
      :deep(.p-datatable) {
        background: white;
        border-radius: 6px;
        overflow: hidden;
      }
      
      :deep(.p-datatable .p-datatable-thead > tr > th) {
        background: #f8fafc;
        padding: 1rem 0.75rem;
        color: #475569;
        font-weight: 600;
        border-bottom: 2px solid #e2e8f0;
      }
      
      :deep(.p-datatable .p-datatable-tbody > tr > td) {
        padding: 0.75rem;
        border-bottom: 1px solid #e2e8f0;
      }
      
      :deep(.p-datatable .p-datatable-tbody > tr:hover) {
        background: #f8fafc;
      }
      
      :deep(.p-paginator) {
        background: #f8fafc;
        border-top: 1px solid #e2e8f0;
        padding: 0.75rem;
      }
    `,
  ],
})
export class StaffGridComponent implements OnInit, OnDestroy {
  staff: Staff[] = [];
  searchTerm = '';
  loading = false;
  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(private apiService: ApiService, private toastService: ToastService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    // Load initial staff
    this.loadStaff();

    // Setup search debounce
    this.searchSubject
      .pipe(debounceTime(300), takeUntil(this.destroy$))
      .subscribe((searchTerm) => {
        this.loadStaff();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadStaff(): void {
    this.loading = true;
    const searchParam = this.searchTerm ? `?search=${encodeURIComponent(this.searchTerm)}` : '';
    this.apiService
      .callApi<Staff[]>(`/api/admin/staff${searchParam}`, {
        method: 'GET',
        requireAuth: true,
        requiredRoles: ['admin'],
      })
      .then((response) => {
        if (response.success && response.data) {
          this.staff = response.data;
        } else {
          this.toastService.error('Failed to load staff members', response.error);
        }
        this.loading = false;
        this.cdr.detectChanges();
      })
      .catch((error) => {
        this.toastService.error('Error loading staff members', error.message);
        this.loading = false;
      });
  }

  onSearch(term: string): void {
    this.searchSubject.next(term);
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.loadStaff();
  }
}
