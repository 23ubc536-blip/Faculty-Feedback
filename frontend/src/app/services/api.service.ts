import { Injectable } from '@angular/core';
import { AuthService } from './auth.service';

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: any;
  headers?: Record<string, string>;
  requireAuth?: boolean;
  requiredRoles?: string[];
}

export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  status: number;
}

export interface StudentFeedbackQuestion {
  question_id: number;
  question_text: string;
  display_order: number;
  is_active: boolean;
}

export interface StudentFeedbackSemester {
  sem_id: number;
  sem_name: string;
}

export interface StudentFeedbackContext {
  student_id: number;
  student_name: string;
  batch_year: string | null;
  current_sem_id: number | null;
  semesters: StudentFeedbackSemester[];
  questions: StudentFeedbackQuestion[];
}

export interface StudentFeedbackSubjectAssignment {
  assign_id: number;
  subject_id: number;
  subject_name: string;
  staff_id: number;
  staff_name: string;
}

export interface StaffPerformanceSummary {
  staff_id: number;
  staff_name: string;
  staff_code: string | null;
  dept_name: string | null;
  feedback_count: number;
  avg_rating: number;
  avg_percent: number;
}

export interface StaffQuestionPerformance {
  question_id: number;
  question_text: string;
  avg_rating: number;
  response_count: number;
  avg_percent: number;
}

export interface StaffSubjectPerformance {
  assign_id: number;
  sem_id: number;
  sem_name: string;
  subject_name: string;
  section_name: string;
  batch_year: string | null;
  feedback_count: number;
  avg_rating: number;
  avg_percent: number;
}

export interface AdminFeedbackResults {
  staff_rankings: StaffPerformanceSummary[];
  selected_staff: StaffPerformanceSummary | null;
  question_breakdown: StaffQuestionPerformance[];
  subject_breakdown: StaffSubjectPerformance[];
}

@Injectable({
  providedIn: 'root',
})
export class ApiService {
  private readonly API_BASE_URL = 'http://127.0.0.1:8000';

  constructor(private authService: AuthService) {}

  /**
   * Reusable method for making authenticated API calls with role checking
   * @param endpoint - API endpoint (without base URL)
   * @param options - Request options including method, body, headers, auth requirements
   * @returns Promise with API response
   *
   * @example
   * // Simple GET request
   * const response = await this.api.callApi('/users', { requireAuth: true });
   *
   * // POST with role check
   * const response = await this.api.callApi('/users', {
   *   method: 'POST',
   *   body: { name: 'John' },
   *   requireAuth: true,
   *   requiredRoles: ['admin']
   * });
   */
  async callApi<T = any>(
    endpoint: string,
    options: ApiRequestOptions = {},
  ): Promise<ApiResponse<T>> {
    const {
      method = 'GET',
      body,
      headers = {},
      requireAuth = true,
      requiredRoles = [],
    } = options;

    try {
      // Check authentication if required
      if (requireAuth && !this.authService.isAuthenticated()) {
        return {
          success: false,
          error: 'Unauthorized: Please login first',
          status: 401,
        };
      }

      // Check role-based access if required
      if (requiredRoles.length > 0) {
        if (!this.authService.hasAnyRole(requiredRoles)) {
          return {
            success: false,
            error: `Forbidden: Required role(s) ${requiredRoles.join(', ')} not found`,
            status: 403,
          };
        }
      }

      // Prepare request headers
      const requestHeaders: Record<string, string> = {
        'Content-Type': 'application/json',
        ...headers,
      };

      // Add JWT token to headers if authenticated
      if (requireAuth) {
        const token = this.authService.getToken();
        if (token) {
          requestHeaders['Authorization'] = `Bearer ${token}`;
        }
      }

      // Build request URL
      const url = `${this.API_BASE_URL}${endpoint}`;

      // Make the API call
      const response = await fetch(url, {
        method,
        headers: requestHeaders,
        body: body ? JSON.stringify(body) : undefined,
      });

      // Parse response
      const responseData = await response.json().catch(() => ({}));

      console.log(`[API] ${method} ${endpoint}: status=${response.status}, ok=${response.ok}`);
      console.log(`[API] Response data type:`, typeof responseData, Array.isArray(responseData) ? 'is-array' : 'not-array');
      console.log(`[API] Response data:`, responseData);

      // Handle unauthorized response (token might be expired)
      if (response.status === 401) {
        this.authService.logout();
        return {
          success: false,
          error: 'Session expired: Please login again',
          status: 401,
        };
      }

      // Handle forbidden response
      if (response.status === 403) {
        return {
          success: false,
          error: 'Access denied',
          status: 403,
        };
      }

      // Return response
      if (response.ok) {
        // Normalize backend responses so callers receive the inner `data` when present
        const normalizedData = responseData && responseData.data !== undefined ? responseData.data : responseData;
        const result = {
          success: true,
          data: normalizedData,
          status: response.status,
        };
        console.log(`[API] Returning success response:`, result);
        return result;
      } else {
        return {
          success: false,
          error:
            responseData.detail ||
            responseData.message ||
            `Request failed with status ${response.status}`,
          status: response.status,
        };
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Network error';
      console.error('[API] Error:', errorMessage, error);
      return {
        success: false,
        error: errorMessage,
        status: 0,
      };
    }
  }

  /**
   * Convenience method for GET requests
   */
  get<T = any>(endpoint: string, requireAuth = true, requiredRoles: string[] = []) {
    return this.callApi<T>(endpoint, {
      method: 'GET',
      requireAuth,
      requiredRoles,
    });
  }

  /**
   * Convenience method for POST requests
   */
  post<T = any>(
    endpoint: string,
    body: any,
    requireAuth = true,
    requiredRoles: string[] = [],
  ) {
    return this.callApi<T>(endpoint, {
      method: 'POST',
      body,
      requireAuth,
      requiredRoles,
    });
  }

  /**
   * Convenience method for PUT requests
   */
  put<T = any>(
    endpoint: string,
    body: any,
    requireAuth = true,
    requiredRoles: string[] = [],
  ) {
    return this.callApi<T>(endpoint, {
      method: 'PUT',
      body,
      requireAuth,
      requiredRoles,
    });
  }

  /**
   * Convenience method for PATCH requests
   */
  patch<T = any>(
    endpoint: string,
    body: any,
    requireAuth = true,
    requiredRoles: string[] = [],
  ) {
    return this.callApi<T>(endpoint, {
      method: 'PATCH',
      body,
      requireAuth,
      requiredRoles,
    });
  }

  /**
   * Convenience method for DELETE requests
   */
  delete<T = any>(endpoint: string, requireAuth = true, requiredRoles: string[] = []) {
    return this.callApi<T>(endpoint, {
      method: 'DELETE',
      requireAuth,
      requiredRoles,
    });
  }

  // ============================================================
  // Domain-Specific Methods
  // ============================================================

  /**
   * Department endpoints
   */
  getDepartments() {
    return this.get('/departments');
  }

  /**
   * Program endpoints
   */
  getPrograms() {
    return this.get('/api/admin/programs', true, ['admin']);
  }

  getProgramsByDepartment(deptId: number) {
    return this.get(`/departments/${deptId}/programs`);
  }

  createProgram(data: any) {
    return this.post('/api/admin/programs', data, true, ['admin']);
  }

  updateProgram(programId: number, data: any) {
    return this.put(`/api/admin/programs/${programId}`, data, true, ['admin']);
  }

  deleteProgram(programId: number) {
    return this.delete(`/api/admin/programs/${programId}`, true, ['admin']);
  }

  /**
   * Section endpoints
   */
  getSections() {
    return this.get('/sections');
  }

  getSectionsByProgram(programId: number) {
    return this.get(`/programs/${programId}/sections`);
  }

  /**
   * Semester endpoints
   */
  getSemesters() {
    return this.get('/semesters');
  }

  /**
   * Student endpoints
   */
  getStudents(search: string = '') {
    const endpoint = search ? `/students?search=${encodeURIComponent(search)}` : '/students';
    return this.get(endpoint, true, ['admin']);
  }

  getStudent(studentId: number) {
    return this.get(`/students/${studentId}`, true, ['admin']);
  }

  createStudent(data: any) {
    return this.post('/students', data, true, ['admin']);
  }

  updateStudent(studentId: number, data: any) {
    return this.put(`/students/${studentId}`, data, true, ['admin']);
  }

  deleteStudent(studentId: number) {
    return this.delete(`/students/${studentId}`, true, ['admin']);
  }

  getBatchYears() {
    return this.get('/batch-years', true, ['admin']);
  }

  /**
   * Subject endpoints
   */
  getSubjects(search: string = '') {
    const endpoint = search ? `/subjects?search=${encodeURIComponent(search)}` : '/subjects';
    return this.get(endpoint, true, ['admin']);
  }

  createSubject(data: any) {
    return this.post('/subjects', data, true, ['admin']);
  }

  updateSubject(subjectId: number, data: any) {
    return this.put(`/subjects/${subjectId}`, data, true, ['admin']);
  }

  deleteSubject(subjectId: number) {
    return this.delete(`/subjects/${subjectId}`, true, ['admin']);
  }

  getSubjectsByProgram(programId: number) {
    return this.get(`/programs/${programId}/subjects`, true, ['admin']);
  }

  /**
   * Feedback Question endpoints
   */
  getFeedbackQuestions(search: string = '') {
    const endpoint = search ? `/api/admin/feedback-questions?search=${encodeURIComponent(search)}` : '/api/admin/feedback-questions';
    return this.get(endpoint, true, ['admin']);
  }

  createFeedbackQuestion(data: any) {
    return this.post('/api/admin/feedback-questions', data, true, ['admin']);
  }

  updateFeedbackQuestion(questionId: number, data: any) {
    return this.put(`/api/admin/feedback-questions/${questionId}`, data, true, ['admin']);
  }

  deleteFeedbackQuestion(questionId: number) {
    return this.delete(`/api/admin/feedback-questions/${questionId}`, true, ['admin']);
  }

  /**
   * Staff endpoints
   */
  getStaffList(search: string = '') {
    const endpoint = search ? `/api/admin/staff?search=${encodeURIComponent(search)}` : '/api/admin/staff';
    return this.get(endpoint, true, ['admin']);
  }

  getStaff(staffId: number) {
    return this.get(`/staff/${staffId}`, true, ['admin']);
  }

  createStaff(data: any) {
    return this.post('/staff', data, true, ['admin']);
  }

  updateStaff(staffId: number, data: any) {
    return this.put(`/staff/${staffId}`, data, true, ['admin']);
  }

  deleteStaff(staffId: number) {
    return this.delete(`/staff/${staffId}`, true, ['admin']);
  }

  /**
   * User management endpoints
   */
  getAllUsers(search: string = '') {
    const endpoint = search ? `/api/admin/users?search=${encodeURIComponent(search)}` : '/api/admin/users';
    return this.get(endpoint, true, ['admin']);
  }

  getAllAdmins(search: string = '') {
    const endpoint = search ? `/api/admin/admins?search=${encodeURIComponent(search)}` : '/api/admin/admins';
    return this.get(endpoint, true, ['admin']);
  }

  createUser(data: any) {
    return this.post('/users', data, true, ['admin']);
  }

  updateUser(userId: number, data: any) {
    return this.put(`/users/${userId}`, data, true, ['admin']);
  }

  deleteUser(userId: number) {
    return this.delete(`/users/${userId}`, true, ['admin']);
  }

  /**
   * Admin stats
   */
  getAdminStats() {
    return this.get('/api/admin/stats', true, ['admin']);
  }

  // ------------------------------------------------------------
  // Teaching Assignment endpoints
  // ------------------------------------------------------------
  getTeachingAssignments() {
    return this.get('/teaching-assignments', true, ['admin']);
  }

  createTeachingAssignment(data: any) {
    return this.post('/teaching-assignments', data, true, ['admin']);
  }

  updateTeachingAssignment(assignId: number, data: any) {
    return this.put(`/teaching-assignments/${assignId}`, data, true, ['admin']);
  }

  deleteTeachingAssignment(assignId: number) {
    return this.delete(`/teaching-assignments/${assignId}`, true, ['admin']);
  }

  /**
   * Student feedback endpoints
   */
  getStudentFeedbackContext() {
    return this.get<StudentFeedbackContext>('/api/student/feedback/context', true, ['student']);
  }

  getStudentFeedbackSubjects(semId: number) {
    return this.get<StudentFeedbackSubjectAssignment[]>(`/api/student/feedback/subjects?sem_id=${semId}`, true, ['student']);
  }

  submitStudentFeedback(data: {
    sem_id: number;
    assign_id: number;
    answers: { question_id: number; rating: number }[];
    comment_text?: string | null;
  }) {
    return this.post('/api/student/feedback/submit', data, true, ['student']);
  }

  getAdminFeedbackResults(staffId?: number) {
    const query = typeof staffId === 'number' ? `?staff_id=${staffId}` : '';
    return this.get<AdminFeedbackResults>(`/api/admin/feedback-results${query}`, true, ['admin']);
  }
}
