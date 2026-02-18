import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, AdminFeedbackResults, StaffPerformanceSummary } from '../services/api.service';
import { ToastService } from '../services/toast.service';
import { TableModule } from 'primeng/table';
import { DropdownModule } from 'primeng/dropdown';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-feedback-results',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, DropdownModule, ButtonModule],
  template: `
    <div class="feedback-results">
      <div class="header-row">
        <div>
          <h3>Feedback Results</h3>
          <p class="subtitle">Admin view of individual staff performance based on submitted feedback.</p>
        </div>
        <button pButton type="button" label="Refresh" (click)="reload()" [disabled]="loading"></button>
      </div>

      <div class="filters" *ngIf="staffOptions.length > 0">
        <label for="staffSelect">Staff member</label>
        <p-dropdown
          inputId="staffSelect"
          [options]="staffOptions"
          optionLabel="label"
          optionValue="value"
          [(ngModel)]="selectedStaffId"
          [showClear]="true"
          placeholder="Select staff"
          (onChange)="onStaffChange($event.value)"
          [disabled]="loading"
        ></p-dropdown>
      </div>

      <div class="summary-cards" *ngIf="results?.selected_staff as selected">
        <div class="summary-card">
          <div class="label">Staff</div>
          <div class="value">{{ selected.staff_name }}</div>
          <div class="meta">{{ selected.staff_code || 'N/A' }} • {{ selected.dept_name || 'No department' }}</div>
        </div>
        <div class="summary-card">
          <div class="label">Average Rating</div>
          <div class="value">{{ selected.avg_rating | number: '1.2-2' }} / 10</div>
          <div class="rating-progress">
            <div class="rating-progress-fill" [style.width.%]="selected.avg_percent"></div>
          </div>
        </div>
        <div class="summary-card">
          <div class="label">Total Feedback Submissions</div>
          <div class="value">{{ selected.feedback_count }}</div>
          <div class="meta">Based on completed submissions</div>
        </div>
      </div>

      <div class="grid-two">
        <section class="panel">
          <h4>Staff Ranking</h4>
          <p-table
            [value]="results?.staff_rankings || []"
            [loading]="loading"
            responsiveLayout="scroll"
            [rows]="8"
            [paginator]="true"
            styleClass="p-datatable-striped"
          >
            <ng-template pTemplate="header">
              <tr>
                <th>#</th>
                <th>Staff</th>
                <th>Department</th>
                <th>Avg Rating</th>
                <th>Responses</th>
              </tr>
            </ng-template>
            <ng-template pTemplate="body" let-row let-rowIndex="rowIndex">
              <tr [class.selected]="row.staff_id === selectedStaffId">
                <td>{{ rowIndex + 1 }}</td>
                <td>
                  <button class="link-btn" (click)="selectStaff(row)">{{ row.staff_name }}</button>
                </td>
                <td>{{ row.dept_name || '—' }}</td>
                <td>
                  <div class="rating-cell">
                    <span>{{ row.avg_rating | number: '1.2-2' }}</span>
                    <div class="rating-progress">
                      <div class="rating-progress-fill" [style.width.%]="row.avg_percent"></div>
                    </div>
                  </div>
                </td>
                <td>{{ row.feedback_count }}</td>
              </tr>
            </ng-template>
            <ng-template pTemplate="emptymessage">
              <tr>
                <td colspan="5" class="text-center">No feedback submissions found yet.</td>
              </tr>
            </ng-template>
          </p-table>
        </section>

        <section class="panel">
          <h4>Question-wise Performance</h4>
          <p-table
            [value]="results?.question_breakdown || []"
            [loading]="loading"
            responsiveLayout="scroll"
            styleClass="p-datatable-striped"
          >
            <ng-template pTemplate="header">
              <tr>
                <th>Question</th>
                <th>Avg Rating</th>
                <th>Responses</th>
              </tr>
            </ng-template>
            <ng-template pTemplate="body" let-row>
              <tr>
                <td>{{ row.question_text }}</td>
                <td>
                  <div class="rating-cell">
                    <span>{{ row.avg_rating | number: '1.2-2' }}</span>
                    <div class="rating-progress">
                      <div class="rating-progress-fill" [style.width.%]="row.avg_percent"></div>
                    </div>
                  </div>
                </td>
                <td>{{ row.response_count }}</td>
              </tr>
            </ng-template>
            <ng-template pTemplate="emptymessage">
              <tr>
                <td colspan="3" class="text-center">No question-level data for selected staff.</td>
              </tr>
            </ng-template>
          </p-table>
        </section>
      </div>

      <section class="panel subject-panel">
        <h4>Subject / Assignment Performance</h4>
        <p-table
          [value]="results?.subject_breakdown || []"
          [loading]="loading"
          responsiveLayout="scroll"
          [rows]="10"
          [paginator]="true"
          styleClass="p-datatable-striped"
        >
          <ng-template pTemplate="header">
            <tr>
              <th>Semester</th>
              <th>Subject</th>
              <th>Section</th>
              <th>Batch</th>
              <th>Avg Rating</th>
              <th>Responses</th>
            </tr>
          </ng-template>
          <ng-template pTemplate="body" let-row>
            <tr>
              <td>{{ row.sem_name }}</td>
              <td>{{ row.subject_name }}</td>
              <td>{{ row.section_name }}</td>
              <td>{{ row.batch_year || '—' }}</td>
              <td>{{ row.avg_rating | number: '1.2-2' }}</td>
              <td>{{ row.feedback_count }}</td>
            </tr>
          </ng-template>
          <ng-template pTemplate="emptymessage">
            <tr>
              <td colspan="6" class="text-center">No subject-level data for selected staff.</td>
            </tr>
          </ng-template>
        </p-table>
      </section>
    </div>
  `,
  styles: [
    `
      .feedback-results {
        padding: 1.25rem;
        background: #f8fafc;
        border-radius: 10px;
      }

      .header-row {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 1rem;
        margin-bottom: 1rem;
      }

      h3 {
        margin: 0;
        color: #0f172a;
      }

      .subtitle {
        margin: 0.4rem 0 0;
        color: #64748b;
        font-size: 0.92rem;
      }

      .filters {
        margin-bottom: 1rem;
        display: grid;
        grid-template-columns: 180px minmax(240px, 420px);
        align-items: center;
        gap: 0.75rem;
      }

      .filters label {
        font-weight: 600;
        color: #334155;
      }

      .summary-cards {
        display: grid;
        grid-template-columns: repeat(3, minmax(220px, 1fr));
        gap: 0.85rem;
        margin-bottom: 1rem;
      }

      .summary-card {
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 0.9rem;
      }

      .summary-card .label {
        color: #64748b;
        font-size: 0.85rem;
      }

      .summary-card .value {
        margin-top: 0.3rem;
        color: #0f172a;
        font-weight: 700;
        font-size: 1.15rem;
      }

      .summary-card .meta {
        margin-top: 0.35rem;
        color: #64748b;
        font-size: 0.82rem;
      }

      .grid-two {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 0.9rem;
      }

      .panel {
        background: #fff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 0.9rem;
        margin-bottom: 0.9rem;
      }

      .panel h4 {
        margin: 0 0 0.8rem;
        color: #1e293b;
      }

      .subject-panel {
        margin-bottom: 0;
      }

      .rating-cell {
        display: grid;
        gap: 0.35rem;
      }

      .rating-progress {
        height: 0.5rem;
        background: #e2e8f0;
        border-radius: 999px;
        overflow: hidden;
      }

      .rating-progress-fill {
        height: 100%;
        background: #2563eb;
        border-radius: 999px;
      }

      .link-btn {
        border: none;
        background: transparent;
        color: #2563eb;
        font-weight: 600;
        cursor: pointer;
        padding: 0;
      }

      .link-btn:hover {
        text-decoration: underline;
      }

      .selected {
        background: #eff6ff !important;
      }

      .text-center {
        text-align: center;
        padding: 1.25rem;
        color: #64748b;
      }

      @media (max-width: 1100px) {
        .grid-two {
          grid-template-columns: 1fr;
        }

        .summary-cards {
          grid-template-columns: 1fr;
        }

        .filters {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class FeedbackResultsComponent implements OnInit {
  loading = false;
  results: AdminFeedbackResults | null = null;
  staffOptions: { label: string; value: number }[] = [];
  selectedStaffId: number | null = null;
  private initialized = false;

  constructor(
    private apiService: ApiService,
    private toastService: ToastService,
    private cdr: ChangeDetectorRef,
  ) {}

  ngOnInit(): void {
    this.loadResults();
  }

  private toStaffId(value: unknown): number | null {
    if (value === null || value === undefined || value === '') {
      return null;
    }
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  loadResults(staffId?: number | null): void {
    this.loading = true;
    const normalizedStaffId = this.toStaffId(staffId);
    const targetStaffId = typeof normalizedStaffId === 'number' ? normalizedStaffId : undefined;

    this.apiService
      .getAdminFeedbackResults(targetStaffId)
      .then((response) => {
        if (response.success && response.data) {
          this.results = response.data;
          this.staffOptions = (this.results.staff_rankings || [])
            .map((staff) => {
              const staffId = this.toStaffId(staff.staff_id);
              if (staffId === null) {
                return null;
              }
              return {
                label: `${staff.staff_name}${staff.staff_code ? ` (${staff.staff_code})` : ''}`,
                value: staffId,
              };
            })
            .filter((option): option is { label: string; value: number } => option !== null);

          if (!this.initialized && this.results.selected_staff) {
            this.selectedStaffId = this.toStaffId(this.results.selected_staff.staff_id);
          }
          this.initialized = true;
        } else {
          this.toastService.error('Failed to load feedback results', response.error);
        }
        this.loading = false;
        this.cdr.detectChanges();
      })
      .catch((error) => {
        this.toastService.error('Error loading feedback results', error.message);
        this.loading = false;
        this.cdr.detectChanges();
      });
  }

  onStaffChange(value?: unknown): void {
    const nextStaffId = this.toStaffId(value ?? this.selectedStaffId);
    this.selectedStaffId = nextStaffId;
    this.loadResults(nextStaffId);
  }

  selectStaff(staff: StaffPerformanceSummary): void {
    const staffId = this.toStaffId(staff.staff_id);
    this.selectedStaffId = staffId;
    this.loadResults(staffId);
  }

  reload(): void {
    this.loadResults(this.selectedStaffId);
  }
}
