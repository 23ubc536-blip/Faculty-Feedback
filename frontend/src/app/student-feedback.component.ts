import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService, StudentFeedbackContext, StudentFeedbackQuestion, StudentFeedbackSemester, StudentFeedbackSubjectAssignment } from './services/api.service';
import { ToastService } from './services/toast.service';

@Component({
  selector: 'app-student-feedback',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="feedback-shell">
      <header class="top-row">
        <h2>Student Feedback</h2>
      </header>

      <div class="meta-grid">
        <div class="field">
          <label>Student Name</label>
          <div class="value">{{ studentName || '-' }}</div>
        </div>

        <div class="field">
          <label>Batch</label>
          <div class="value">{{ batchYear || '-' }}</div>
        </div>

        <div class="field">
          <label for="semester">Semester</label>
          <select id="semester" [(ngModel)]="selectedSemId" (change)="onSemesterChange()">
            <option [ngValue]="null">Select semester</option>
            <option *ngFor="let sem of semesters" [ngValue]="sem.sem_id">{{ sem.sem_name }}</option>
          </select>
        </div>

        <div class="field">
          <label for="subject">Subjects</label>
          <select id="subject" [(ngModel)]="selectedAssignId" (change)="onSubjectChange()" [disabled]="!selectedSemId || loadingSubjects">
            <option [ngValue]="null">Select subject</option>
            <option *ngFor="let item of subjectAssignments" [ngValue]="item.assign_id">
              {{ item.subject_name }}
            </option>
          </select>
        </div>

        <div class="field full">
          <label>Staff</label>
          <div class="value">{{ selectedStaffName || '-' }}</div>
        </div>
      </div>

      <div class="questions" *ngIf="questions.length > 0">
        <h3>Questions</h3>

        <div class="question-card" *ngFor="let q of questions; let index = index">
          <p class="question-title">{{ index + 1 }}. {{ q.question_text }}</p>
          <div class="rating-row" role="radiogroup" [attr.aria-label]="q.question_text">
            <label class="rate" *ngFor="let rating of ratings">
              <input
                type="radio"
                [name]="'q-' + q.question_id"
                [value]="rating"
                [(ngModel)]="answers[q.question_id]"
              />
              <span>{{ rating }}</span>
            </label>
          </div>
        </div>
      </div>

      <div class="actions">
        <button type="button" (click)="submitFeedback()" [disabled]="submitting || !selectedSemId || !selectedAssignId">
          {{ submitting ? 'Submitting...' : 'Submit Feedback' }}
        </button>
      </div>
    </section>
  `,
  styles: [
    `
      .feedback-shell {
        background: #fff;
        border-radius: 12px;
        padding: 1rem;
        box-shadow: 0 8px 30px rgba(20, 20, 50, 0.08);
      }
      .top-row {
        margin-bottom: 1rem;
      }
      .top-row h2 {
        margin: 0;
        color: #0f172a;
      }
      .meta-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(220px, 1fr));
        gap: 0.75rem;
        margin-bottom: 1rem;
      }
      .field {
        display: flex;
        flex-direction: column;
        gap: 0.35rem;
      }
      .field.full {
        grid-column: 1 / -1;
      }
      .field label {
        font-size: 0.85rem;
        color: #475569;
        font-weight: 600;
      }
      .value {
        min-height: 40px;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 0.55rem 0.7rem;
        color: #1e293b;
        background: #f8fafc;
      }
      select {
        min-height: 40px;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 0.45rem 0.7rem;
        outline: none;
        font-size: 0.95rem;
      }
      select:focus {
        border-color: #60a5fa;
        box-shadow: 0 0 0 3px rgba(96, 165, 250, 0.08);
      }
      .questions h3 {
        margin: 1rem 0 0.75rem 0;
      }
      .question-card {
        border: 1px solid #e2e8f0;
        border-radius: 10px;
        padding: 0.8rem;
        margin-bottom: 0.65rem;
      }
      .question-title {
        margin: 0 0 0.6rem 0;
        color: #1e293b;
      }
      .rating-row {
        display: flex;
        flex-wrap: wrap;
        gap: 0.45rem;
      }
      .rate {
        display: inline-flex;
        align-items: center;
        gap: 0.25rem;
        padding: 0.3rem 0.45rem;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        background: #fff;
      }
      .actions {
        margin-top: 1rem;
        display: flex;
        justify-content: flex-end;
      }
      .actions button {
        padding: 0.7rem 1rem;
        border-radius: 8px;
        border: none;
        background: #2563eb;
        color: white;
        font-weight: 600;
        cursor: pointer;
      }
      .actions button[disabled] {
        opacity: 0.6;
        cursor: not-allowed;
      }
      @media (max-width: 780px) {
        .meta-grid {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class StudentFeedbackComponent implements OnInit {
  @Input() username = '';

  loading = false;
  loadingSubjects = false;
  submitting = false;

  studentId: number | null = null;
  studentName = '';
  batchYear: string | null = null;

  semesters: StudentFeedbackSemester[] = [];
  questions: StudentFeedbackQuestion[] = [];
  subjectAssignments: StudentFeedbackSubjectAssignment[] = [];

  selectedSemId: number | null = null;
  selectedAssignId: number | null = null;
  selectedStaffName = '';

  answers: Record<number, number> = {};
  ratings = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  constructor(
    private api: ApiService,
    private toast: ToastService,
  ) {}

  ngOnInit(): void {
    this.loadContext();
  }

  async loadContext() {
    this.loading = true;
    try {
      const res = await this.api.getStudentFeedbackContext();
      if (!res.success || !res.data) {
        this.toast.error('Failed to load feedback page', res.error || 'Unknown error');
        return;
      }

      const data: StudentFeedbackContext = res.data;
      this.studentId = data.student_id;
      this.studentName = data.student_name || this.username;
      this.batchYear = data.batch_year;
      this.semesters = data.semesters || [];
      this.questions = data.questions || [];

      if (data.current_sem_id && this.semesters.some((x) => x.sem_id === data.current_sem_id)) {
        this.selectedSemId = data.current_sem_id;
      } else if (this.semesters.length > 0) {
        this.selectedSemId = this.semesters[0].sem_id;
      }

      if (this.selectedSemId) {
        await this.loadSubjects(this.selectedSemId);
      }
    } catch (error: any) {
      this.toast.error('Failed to load feedback page', error?.message || 'Unknown error');
    } finally {
      this.loading = false;
    }
  }

  async onSemesterChange() {
    this.selectedAssignId = null;
    this.selectedStaffName = '';
    this.subjectAssignments = [];

    if (!this.selectedSemId) {
      return;
    }

    await this.loadSubjects(this.selectedSemId);
  }

  onSubjectChange() {
    const selected = this.subjectAssignments.find((x) => x.assign_id === Number(this.selectedAssignId));
    this.selectedStaffName = selected?.staff_name || '';
  }

  async loadSubjects(semId: number) {
    this.loadingSubjects = true;
    try {
      const res = await this.api.getStudentFeedbackSubjects(semId);
      if (!res.success) {
        this.toast.error('Failed to load subjects', res.error || 'Unknown error');
        return;
      }

      this.subjectAssignments = res.data || [];
      if (this.subjectAssignments.length > 0) {
        this.selectedAssignId = this.subjectAssignments[0].assign_id;
        this.selectedStaffName = this.subjectAssignments[0].staff_name;
      }
    } catch (error: any) {
      this.toast.error('Failed to load subjects', error?.message || 'Unknown error');
    } finally {
      this.loadingSubjects = false;
    }
  }

  async submitFeedback() {
    if (!this.selectedSemId || !this.selectedAssignId) {
      this.toast.error('Please select semester and subject');
      return;
    }

    for (const q of this.questions) {
      const rating = this.answers[q.question_id];
      if (!rating || rating < 1 || rating > 10) {
        this.toast.error('Please rate all questions from 1 to 10');
        return;
      }
    }

    this.submitting = true;
    try {
      const payload = {
        sem_id: this.selectedSemId,
        assign_id: this.selectedAssignId,
        answers: this.questions.map((q) => ({
          question_id: q.question_id,
          rating: this.answers[q.question_id],
        })),
      };

      const res = await this.api.submitStudentFeedback(payload);
      if (res.success) {
        this.toast.success('Feedback submitted successfully');
        this.answers = {};
      } else {
        this.toast.error('Failed to submit feedback', res.error || 'Unknown error');
      }
    } catch (error: any) {
      this.toast.error('Failed to submit feedback', error?.message || 'Unknown error');
    } finally {
      this.submitting = false;
    }
  }
}
