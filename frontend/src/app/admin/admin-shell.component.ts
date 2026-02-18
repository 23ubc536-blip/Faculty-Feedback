import { Component, Input, Output, EventEmitter, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { StudentRegistrationComponent } from './student-registration.component';
import { StaffRegistrationComponent } from './staff-registration.component';
import { CreateAdminComponent } from './create-admin.component';
import { UserGridComponent } from './user-grid.component';
import { AdminGridComponent } from './admin-grid.component';
import { StaffGridComponent } from './staff-grid.component';
import { StudentGridComponent } from './student-grid.component';
import { SubjectAdminComponent } from './subject-admin.component';
import { TeachingAssignmentComponent } from './teaching-assignment.component';
import { ProgramsAdminComponent } from './programs-admin.component';
import { QuestionsAdminComponent } from './questions-admin.component';
import { FeedbackResultsComponent } from './feedback-results.component';
import { UserInfo } from '../services/auth.service';

@Component({
  selector: 'app-admin-shell',
  standalone: true,
  imports: [
    CommonModule,
    StudentRegistrationComponent,
    StaffRegistrationComponent,
    CreateAdminComponent,
    UserGridComponent,
    AdminGridComponent,
      StaffGridComponent,
      StudentGridComponent,
      SubjectAdminComponent,
        TeachingAssignmentComponent,
      ProgramsAdminComponent,
      QuestionsAdminComponent,
        FeedbackResultsComponent,
  ],
  template: `
    <div class="admin-shell">
      <header class="admin-header">
        <div class="header-top">
          <h2>Admin Console</h2>
          <div class="user-info" *ngIf="user">
            <span class="username-display">
              <span class="label">Logged in as:</span>
              <span class="username">{{ user.username }}</span>
              <span class="role-badge" [class]="user.role.toLowerCase()">{{ user.role }}</span>
            </span>
            <button class="logout-btn" (click)="onLogout()" title="Logout">
              <span>Log out</span>
            </button>
          </div>
        </div>
        <nav class="tabs">
          <button [class.active]="activeTab==='view-users'" (click)="setActiveTab('view-users')">All Users</button>
          <button [class.active]="activeTab==='view-admins'" (click)="setActiveTab('view-admins')">All Admins</button>
          <button [class.active]="activeTab==='view-staff'" (click)="setActiveTab('view-staff')">All Staff</button>
          <button [class.active]="activeTab==='view-students'" (click)="setActiveTab('view-students')">All Students</button>
          <button [class.active]="activeTab==='view-subjects'" (click)="setActiveTab('view-subjects')">Subjects</button>
          <button [class.active]="activeTab==='view-programs'" (click)="setActiveTab('view-programs')">Programs</button>
          <button [class.active]="activeTab==='view-assignments'" (click)="setActiveTab('view-assignments')">Teaching Assignment</button>
          <button [class.active]="activeTab==='view-questions'" (click)="setActiveTab('view-questions')">Questions</button>
          <button [class.active]="activeTab==='view-feedback-results'" (click)="setActiveTab('view-feedback-results')">Feedback Results</button>
          <button [class.active]="activeTab==='student'" (click)="setActiveTab('student')">Register Student</button>
          <button [class.active]="activeTab==='staff'" (click)="setActiveTab('staff')">Register Staff</button>
          <button [class.active]="activeTab==='admin'" (click)="setActiveTab('admin')">Create Admin</button>
        </nav>
      </header>

      <section class="panel">
        <app-user-grid *ngIf="activeTab==='view-users'"></app-user-grid>
        <app-admin-grid *ngIf="activeTab==='view-admins'"></app-admin-grid>
        <app-staff-grid *ngIf="activeTab==='view-staff'"></app-staff-grid>
        <app-subject-admin *ngIf="activeTab==='view-subjects'"></app-subject-admin>
        <app-programs-admin *ngIf="activeTab==='view-programs'"></app-programs-admin>
        <app-teaching-assignment *ngIf="activeTab==='view-assignments'"></app-teaching-assignment>
        <app-questions-admin *ngIf="activeTab==='view-questions'"></app-questions-admin>
        <app-feedback-results *ngIf="activeTab==='view-feedback-results'"></app-feedback-results>
        <app-student-grid *ngIf="activeTab==='view-students'"></app-student-grid>
        <app-student-registration *ngIf="activeTab==='student'"></app-student-registration>
        <app-staff-registration *ngIf="activeTab==='staff'"></app-staff-registration>
        <app-create-admin *ngIf="activeTab==='admin'"></app-create-admin>
      </section>
    </div>
  `,
  styles: [
    `
      .admin-shell {
        background: #fff;
        padding: 1.5rem;
        border-radius: 10px;
        box-shadow: 0 8px 30px rgba(20, 20, 50, 0.06);
        width: 100%;
        max-width: 1400px;
      }
      
      .admin-header {
        border-bottom: 2px solid #e2e8f0;
        padding-bottom: 1rem;
        margin-bottom: 1.5rem;
      }
      
      .header-top {
        display: flex;
        justify-content: space-between;
        align-items: center;
        gap: 2rem;
        margin-bottom: 1rem;
      }
      
      h2 {
        margin: 0;
        color: #1e293b;
        font-size: 1.5rem;
      }
      
      .user-info {
        display: flex;
        align-items: center;
        gap: 1rem;
        background: #f0f9ff;
        padding: 0.75rem 1rem;
        border-radius: 8px;
        border: 1px solid #bfdbfe;
      }
      
      .username-display {
        display: flex;
        align-items: center;
        gap: 0.5rem;
        font-size: 0.9rem;
      }
      
      .label {
        color: #64748b;
        font-weight: 500;
      }
      
      .username {
        color: #1e293b;
        font-weight: 700;
      }
      
      .role-badge {
        display: inline-block;
        padding: 0.3rem 0.6rem;
        border-radius: 6px;
        font-size: 0.8rem;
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
      
      .role-badge.user {
        background: #dbeafe;
        color: #0c4a6e;
      }
      
      .logout-btn {
        padding: 0.5rem 1rem;
        background: #f43f5e;
        color: white;
        border: none;
        border-radius: 6px;
        cursor: pointer;
        font-weight: 600;
        font-size: 0.9rem;
        transition: background 0.2s;
        white-space: nowrap;
      }
      
      .logout-btn:hover {
        background: #e11d48;
      }
      
      .logout-btn:active {
        background: #be185d;
      }
      
      .tabs {
        display: flex;
        gap: 0.5rem;
        flex-wrap: wrap;
      }
      
      .tabs button {
        padding: 0.5rem 0.8rem;
        border-radius: 8px;
        border: 1px solid #e2e8f0;
        background: transparent;
        cursor: pointer;
        font-size: 0.9rem;
        transition: all 0.2s;
        color: #475569;
      }
      
      .tabs button:hover {
        background: #f1f5f9;
        color: #1e293b;
      }
      
      .tabs button.active {
        background: #2563eb;
        color: white;
        border-color: transparent;
      }
      
      .panel {
        margin-top: 1rem;
      }
    `,
  ],
})
export class AdminShellComponent implements OnInit {
  @Input() user: UserInfo | null = null;
  @Output() logout = new EventEmitter<void>();

  activeTab: 'student' | 'staff' | 'admin' | 'view-users' | 'view-admins' | 'view-staff' | 'view-students' | 'view-subjects' | 'view-programs' | 'view-assignments' | 'view-questions' | 'view-feedback-results' = 'view-users';

  private readonly STORAGE_KEY = 'adminShell.activeTab';

  @ViewChild(UserGridComponent) private userGrid?: UserGridComponent;
  @ViewChild(AdminGridComponent) private adminGrid?: AdminGridComponent;
  @ViewChild(StaffGridComponent) private staffGrid?: StaffGridComponent;
  @ViewChild(StudentGridComponent) private studentGrid?: StudentGridComponent;
  @ViewChild(SubjectAdminComponent) private subjectAdmin?: SubjectAdminComponent;
  @ViewChild(ProgramsAdminComponent) private programsAdmin?: ProgramsAdminComponent;
  @ViewChild(TeachingAssignmentComponent) private teachingAssignment?: TeachingAssignmentComponent;
  @ViewChild(QuestionsAdminComponent) private questionsAdmin?: QuestionsAdminComponent;
  @ViewChild(FeedbackResultsComponent) private feedbackResults?: FeedbackResultsComponent;

  ngOnInit(): void {
    try {
      const saved = sessionStorage.getItem(this.STORAGE_KEY);
      if (saved) {
        const allowed = ['student','staff','admin','view-users','view-admins','view-staff','view-students','view-subjects','view-programs','view-assignments','view-questions','view-feedback-results'];
        if (allowed.includes(saved)) {
          this.activeTab = saved as any;
        }
      }
    } catch (e) {
      // ignore
    }
  }

  setActiveTab(tab: AdminShellComponent['activeTab']) {
    this.activeTab = tab;
    try {
      sessionStorage.setItem(this.STORAGE_KEY, tab);
    } catch (e) {
      // ignore
    }
    // After toggling the tab, ensure the corresponding grid reloads (some grids
    // need an extra tick to be instantiated when using *ngIf). Use a short
    // timeout so the child component is available and then call its load method.
    setTimeout(() => {
      switch (tab) {
        case 'view-users':
          this.userGrid?.loadUsers?.();
          break;
        case 'view-admins':
          this.adminGrid?.loadAdmins?.();
          break;
        case 'view-staff':
          this.staffGrid?.loadStaff?.();
          break;
        case 'view-students':
          this.studentGrid?.loadStudents?.();
          break;
        case 'view-subjects':
          this.subjectAdmin?.loadSubjects?.();
          break;
        case 'view-programs':
          this.programsAdmin?.loadPrograms?.();
          break;
        case 'view-assignments':
          this.teachingAssignment?.loadAssignments?.();
          break;
        case 'view-questions':
          this.questionsAdmin?.loadQuestions?.();
          break;
        case 'view-feedback-results':
          this.feedbackResults?.loadResults?.();
          break;
        default:
          break;
      }
    }, 50);
  }

  onLogout(): void {
    this.logout.emit();
  }
}
