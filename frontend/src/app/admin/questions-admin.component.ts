import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ApiService } from '../services/api.service';
import { AuthService } from '../services/auth.service';
import { ToastService } from '../services/toast.service';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';
import { ChangeDetectorRef } from '@angular/core';

interface FeedbackQuestionRow {
  question_id: number;
  question_text: string;
  display_order: number;
  is_active: boolean;
}

@Component({
  selector: 'app-questions-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, InputTextModule, ButtonModule],
  template: `
    <div class="questions-admin">
      <h3>Feedback Questions</h3>

      <div class="form-row">
        <input pInputText placeholder="Question Text" [(ngModel)]="form.question_text" />
        <input type="number" pInputText placeholder="Display Order" [(ngModel)]="form.display_order" min="1" />
        <input type="checkbox" id="isActive" name="is_active" [(ngModel)]="form.is_active" />
        <label for="isActive">Active</label>
        <button pButton type="button" label="Submit" (click)="onSubmit()"></button>
        <button pButton type="button" label="Clear" class="p-button-secondary" (click)="resetForm()"></button>
      </div>

      <p-table [value]="questions" [paginator]="true" [rows]="10" responsiveLayout="scroll">
        <ng-template pTemplate="header">
          <tr>
            <th>Question Text</th>
            <th>Display Order</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </ng-template>
        <ng-template pTemplate="body" let-q>
          <tr>
            <td>{{ q.question_text }}</td>
            <td>{{ q.display_order }}</td>
            <td>
              <span class="status-badge" [class.active]="q.is_active" [class.inactive]="!q.is_active">
                {{ q.is_active ? 'Active' : 'Inactive' }}
              </span>
            </td>
            <td>
              <button pButton type="button" icon="pi pi-pencil" class="p-button-text" (click)="onEdit(q)"></button>
              <button pButton type="button" icon="pi pi-trash" class="p-button-text p-button-danger" (click)="onDelete(q)"></button>
            </td>
          </tr>
        </ng-template>
      </p-table>
    </div>
  `,
  styles: [
    `
      .questions-admin { padding: 1rem; background: #fff; border-radius: 8px; }
      .form-row { display:flex; gap:0.5rem; align-items:center; margin-bottom:1rem; }
      input[pInputText], input[type="number"] { width: 220px; }
      input[type="checkbox"] { margin-right: 0.5rem; }
      label { font-weight: 500; color: #374151; }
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
    `,
  ],
})
export class QuestionsAdminComponent implements OnInit {
  questions: FeedbackQuestionRow[] = [];
  loading = false;

  form: any = {
    question_id: null,
    question_text: '',
    display_order: null,
    is_active: true,
  };

  constructor(private api: ApiService, private auth: AuthService, private toast: ToastService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadQuestions();
  }

  async loadQuestions() {
    this.loading = true;
    this.cdr.detectChanges(); // Force view update
    try {
      const res: any = await this.api.getFeedbackQuestions();
      if (res.success && res.data) {
        this.questions = res.data;
        this.loading = false;
        this.cdr.detectChanges(); // Force view update after data load
      } else {
        this.toast.error('Failed to load questions', res.error);
        this.loading = false;
        this.cdr.detectChanges();
        return;
      }
    } catch (error) {
      this.toast.error('Failed to load questions');
      this.loading = false;
      this.cdr.detectChanges();
      return;
    }
    this.loading = false;
    this.cdr.detectChanges();
  }

  resetForm() {
    this.form = { question_id: null, question_text: '', display_order: null, is_active: true };
  }

  onSubmit() {
    if (!this.form.question_text || !this.form.display_order) {
      this.toast.error('Please fill question text and display order');
      return;
    }

    if (this.form.question_id) {
      const id = this.form.question_id;
      const body = {
        question_text: this.form.question_text,
        display_order: this.form.display_order,
        is_active: this.form.is_active,
      };
      this.api.updateFeedbackQuestion(id, body).then((res: any) => {
        if (res.success) {
          this.toast.success('Question updated');
          this.resetForm();
          this.loadQuestions();
        } else {
          this.toast.error('Update failed', res.error);
        }
      });
    } else {
      const body = {
        question_text: this.form.question_text,
        display_order: this.form.display_order,
        is_active: this.form.is_active,
      };
      this.api.createFeedbackQuestion(body).then((res: any) => {
        if (res.success) {
          this.toast.success('Question created');
          this.resetForm();
          this.loadQuestions();
        } else {
          this.toast.error('Create failed', res.error);
        }
      });
    }
  }

  onEdit(q: FeedbackQuestionRow) {
    this.form = { ...q };
    // ensure question_id set
    this.form.question_id = q.question_id;
  }

  onDelete(q: FeedbackQuestionRow) {
    if (!confirm(`Delete question "${q.question_text}"?`)) return;
    this.api.deleteFeedbackQuestion(q.question_id).then((res: any) => {
      if (res.success) {
        this.toast.success('Question deleted');
        this.loadQuestions();
      } else {
        this.toast.error('Delete failed', res.error);
      }
    });
  }
}