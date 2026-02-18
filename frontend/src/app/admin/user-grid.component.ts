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

export interface User {
  user_id: number;
  username: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

@Component({
  selector: 'app-user-grid',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, InputTextModule, ButtonModule],
  template: `
    <div class="user-grid">
      <h3>All Users</h3>
      
      <div class="search-bar">
        <input 
          type="text" 
          pInputText 
          placeholder="Search by username..." 
          [(ngModel)]="searchTerm"
          (ngModelChange)="onSearch($event)"
          class="search-input"
        />
        <button pButton type="button" label="Clear" (click)="clearSearch()" class="clear-btn"></button>
      </div>

      <p-table 
        [value]="users" 
        [loading]="loading"
        responsiveLayout="scroll"
        [rows]="10"
        [paginator]="true"
        [globalFilterFields]="['username', 'role']"
        styleClass="p-datatable-striped"
      >
        <ng-template pTemplate="header">
          <tr>
            <th>User ID</th>
            <th>Username</th>
            <th>Role</th>
            <th>Status</th>
            <th>Created At</th>
          </tr>
        </ng-template>
        <ng-template pTemplate="body" let-user>
          <tr>
            <td>{{ user.user_id }}</td>
            <td>{{ user.username }}</td>
            <td>
              <span class="role-badge" [class]="user.role.toLowerCase()">
                {{ user.role }}
              </span>
            </td>
            <td>
              <span class="status-badge" [class.active]="user.is_active" [class.inactive]="!user.is_active">
                {{ user.is_active ? 'Active' : 'Inactive' }}
              </span>
            </td>
            <td>{{ user.created_at | date: 'medium' }}</td>
          </tr>
        </ng-template>
        <ng-template pTemplate="emptymessage">
          <tr>
            <td colspan="5" class="text-center">No users found</td>
          </tr>
        </ng-template>
        <ng-template pTemplate="loadingbody">
          <tr>
            <td colspan="5" class="text-center">Loading users...</td>
          </tr>
        </ng-template>
      </p-table>

      <div class="grid-info">
        Total Users: {{ users.length }}
      </div>
    </div>
  `,
  styles: [
    `
      .user-grid {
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
      
      .role-badge.admin {
        background: #fee2e2;
        color: #991b1b;
      }
      
      .role-badge.staff {
        background: #fef3c7;
        color: #92400e;
      }
      
      .role-badge.student {
        background: #dbeafe;
        color: #0c4a6e;
      }
      
      .role-badge.user {
        background: #e0e7ff;
        color: #3730a3;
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
export class UserGridComponent implements OnInit, OnDestroy {
  users: User[] = [];
  searchTerm = '';
  loading = false;
  private searchSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  constructor(private apiService: ApiService, private toastService: ToastService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    // Load initial users
    this.loadUsers();

    // Setup search debounce
    this.searchSubject
      .pipe(debounceTime(300), takeUntil(this.destroy$))
      .subscribe((searchTerm) => {
        this.loadUsers();
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  loadUsers(): void {
    this.loading = true;
    const searchParam = this.searchTerm ? `?search=${encodeURIComponent(this.searchTerm)}` : '';
    this.apiService
      .callApi<User[]>(`/api/admin/users${searchParam}`, {
        method: 'GET',
        requireAuth: true,
        requiredRoles: ['admin'],
      })
      .then((response) => {
        if (response.success && response.data) {
          this.users = response.data;
        } else {
          this.toastService.error('Failed to load users', response.error);
        }
        this.loading = false;
        this.cdr.detectChanges();
      })
      .catch((error) => {
        this.toastService.error('Error loading users', error.message);
        this.loading = false;
      });
  }

  onSearch(term: string): void {
    this.searchSubject.next(term);
  }

  clearSearch(): void {
    this.searchTerm = '';
    this.loadUsers();
  }
}
