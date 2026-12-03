import {
  Hospital,
  Patient,
  QueueEntry,
  Visit,
  HospitalStats,
  HealthStatus,
  ApiResponse,
  MedicineCatalogueItem,
  PrescriptionMedicine,
  PrescriptionRecord,
  PrescriptionSummaryItem,
} from '../types/api';
import { AuthUser, StaffAccount, UserRole } from '../auth/authTypes';

export const AUTH_TOKEN_KEY = 'smarter_auth_token_v1';

let unauthorizedCallback: (() => void) | null = null;
export function setUnauthorizedHandler(fn: (() => void) | null): void {
  unauthorizedCallback = fn;
}

// By default connect directly to C++ server at http://127.0.0.1:8080/api/v1
// If running in development with Vite proxy, '/api/v1' can also be used.
const DEFAULT_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8080/api/v1';

class ApiService {
  public baseUrl: string = DEFAULT_URL;

  private formatUrl(endpoint: string): string {
    const base = this.baseUrl.replace(/\/+$/, '');
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return `${base}${path}`;
  }

  private async request<T>(endpoint: string, options?: RequestInit): Promise<T> {
    const url = this.formatUrl(endpoint);
    const token = (() => {
      try {
        return localStorage.getItem(AUTH_TOKEN_KEY);
      } catch {
        return null;
      }
    })();

    try {
      const res = await fetch(url, {
        ...options,
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(options?.headers || {}),
        },
      });

      const json: ApiResponse<T> = await res.json().catch(() => ({
        success: false,
        error: {
          code: 'INVALID_JSON',
          message: `Server returned non-JSON response with HTTP ${res.status}`,
        },
      }));

      if (!res.ok || !json.success) {
        if (res.status === 401 && !endpoint.startsWith('/auth/login')) {
          unauthorizedCallback?.();
        }
        const errorMsg = json.error?.message || `Request failed with HTTP status ${res.status}`;
        const errorCode = json.error?.code || 'HTTP_ERROR';
        const err = new Error(errorMsg);
        (err as any).code = errorCode;
        (err as any).status = res.status;
        throw err;
      }

      // Handle both unwrapped and wrapped payloads safely
      if (json.data !== undefined) {
        return json.data as T;
      }
      return json as unknown as T;
    } catch (err: any) {
      if (err.name === 'TypeError' && (err.message.includes('fetch') || err.message.includes('Failed'))) {
        const netErr = new Error(`Cannot connect to C++ backend at ${url}. Please verify smarter_server is running.`);
        (netErr as any).code = 'CONNECTION_REFUSED';
        (netErr as any).status = 0;
        throw netErr;
      }
      throw err;
    }
  }

  // Health
  public async getHealth(): Promise<HealthStatus> {
    return this.request<HealthStatus>('/health');
  }

  // Auth & Staff
  public async login(username: string, password: string): Promise<{ token: string; user: AuthUser }> {
    return this.request<{ token: string; user: AuthUser }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  }

  public async logout(): Promise<{ loggedOut: boolean }> {
    return this.request<{ loggedOut: boolean }>('/auth/logout', {
      method: 'POST',
    });
  }

  public async getMe(): Promise<AuthUser> {
    return this.request<AuthUser>('/auth/me');
  }

  public async getStaff(): Promise<StaffAccount[]> {
    return this.request<StaffAccount[]>('/staff');
  }

  public async createStaff(data: {
    username: string;
    name: string;
    role: UserRole;
    hospitalId: string | null;
    password?: string;
  }): Promise<StaffAccount> {
    return this.request<StaffAccount>('/staff', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async setStaffDisabled(id: string, disabled: boolean): Promise<StaffAccount> {
    return this.request<StaffAccount>(`/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ disabled }),
    });
  }

  // Hospitals
  public async getHospitals(): Promise<Hospital[]> {
    return this.request<Hospital[]>('/hospitals');
  }

  public async createHospital(data: {
    hospitalId: string;
    name: string;
    city: string;
    totalEmergencyBeds: number;
  }): Promise<Hospital> {
    return this.request<Hospital>('/hospitals', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  // Patients
  public async getPatients(hospitalId: string): Promise<Patient[]> {
    return this.request<Patient[]>(`/hospitals/${encodeURIComponent(hospitalId)}/patients`);
  }

  public async getPatient(hospitalId: string, patientId: string): Promise<Patient> {
    return this.request<Patient>(
      `/hospitals/${encodeURIComponent(hospitalId)}/patients/${encodeURIComponent(patientId)}`
    );
  }

  public async createPatient(
    hospitalId: string,
    data: {
      patientId: string;
      name: string;
      age: number;
      gender: string;
      bloodGroup: string;
      contactPhone: string;
    }
  ): Promise<Patient> {
    return this.request<Patient>(`/hospitals/${encodeURIComponent(hospitalId)}/patients`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  public async deletePatient(
    hospitalId: string,
    patientId: string
  ): Promise<{ hospitalId: string; patientId: string; deleted: boolean }> {
    return this.request<{ hospitalId: string; patientId: string; deleted: boolean }>(
      `/hospitals/${encodeURIComponent(hospitalId)}/patients/${encodeURIComponent(patientId)}`,
      { method: 'DELETE' }
    );
  }

  // Emergency Queue
  public async getQueue(hospitalId: string): Promise<QueueEntry[]> {
    return this.request<QueueEntry[]>(`/hospitals/${encodeURIComponent(hospitalId)}/queue`);
  }

  public async serveNextPatient(hospitalId: string): Promise<QueueEntry & { status: string }> {
    return this.request<QueueEntry & { status: string }>(
      `/hospitals/${encodeURIComponent(hospitalId)}/queue/serve-next`,
      { method: 'POST' }
    );
  }

  public async updateTriage(
    hospitalId: string,
    patientId: string,
    triageLevel: number
  ): Promise<{ patientId: string; hospitalId: string; triageLevel: number }> {
    return this.request<{ patientId: string; hospitalId: string; triageLevel: number }>(
      `/hospitals/${encodeURIComponent(hospitalId)}/patients/${encodeURIComponent(patientId)}/triage`,
      {
        method: 'PATCH',
        body: JSON.stringify({ triageLevel }),
      }
    );
  }

  // Visits
  public async getHospitalVisits(hospitalId: string): Promise<Visit[]> {
    return this.request<Visit[]>(`/hospitals/${encodeURIComponent(hospitalId)}/visits`);
  }

  public async getPatientVisits(hospitalId: string, patientId: string): Promise<Visit[]> {
    return this.request<Visit[]>(
      `/hospitals/${encodeURIComponent(hospitalId)}/patients/${encodeURIComponent(patientId)}/visits`
    );
  }

  public async createVisit(
    hospitalId: string,
    patientId: string,
    data: {
      triageLevel: number;
      chiefComplaint: string;
      admitToEmergencyQueue?: boolean;
      arrivalTime?: string;
    }
  ): Promise<Visit> {
    return this.request<Visit>(
      `/hospitals/${encodeURIComponent(hospitalId)}/patients/${encodeURIComponent(patientId)}/visits`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  }

  public async updateVisitStatus(
    hospitalId: string,
    visitId: string,
    status: 'Waiting' | 'InTreatment' | 'Admitted' | 'Completed' | string,
    diagnosis?: string
  ): Promise<{ hospitalId: string; visitId: string; status: number; diagnosis?: string }> {
    const payload: Record<string, string> = { status };
    if (diagnosis !== undefined && diagnosis.trim() !== '') {
      payload.diagnosis = diagnosis.trim();
    }
    return this.request<{ hospitalId: string; visitId: string; status: number; diagnosis?: string }>(
      `/hospitals/${encodeURIComponent(hospitalId)}/visits/${encodeURIComponent(visitId)}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  }

  // Statistics
  public async getHospitalStats(hospitalId: string): Promise<HospitalStats> {
    return this.request<HospitalStats>(`/hospitals/${encodeURIComponent(hospitalId)}/statistics`);
  }

  // Prescriptions
  public async getMedicines(): Promise<MedicineCatalogueItem[]> {
    return this.request<MedicineCatalogueItem[]>('/medicines');
  }

  public async getPrescriptionSummary(hospitalId: string): Promise<PrescriptionSummaryItem[]> {
    return this.request<PrescriptionSummaryItem[]>(
      `/hospitals/${encodeURIComponent(hospitalId)}/prescription-summary`
    );
  }

  public async getVisitPrescriptions(hospitalId: string, visitId: string): Promise<PrescriptionRecord[]> {
    return this.request<PrescriptionRecord[]>(
      `/hospitals/${encodeURIComponent(hospitalId)}/visits/${encodeURIComponent(visitId)}/prescriptions`
    );
  }

  public async createPrescriptionDraft(
    hospitalId: string,
    visitId: string,
    data: {
      diagnosis: string;
      medicines: PrescriptionMedicine[];
      signatureData?: string;
    }
  ): Promise<PrescriptionRecord> {
    return this.request<PrescriptionRecord>(
      `/hospitals/${encodeURIComponent(hospitalId)}/visits/${encodeURIComponent(visitId)}/prescriptions`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      }
    );
  }

  public async updatePrescriptionDraft(
    hospitalId: string,
    prescriptionId: string,
    data: {
      diagnosis?: string;
      medicines?: PrescriptionMedicine[];
      signatureData?: string;
    }
  ): Promise<PrescriptionRecord> {
    return this.request<PrescriptionRecord>(
      `/hospitals/${encodeURIComponent(hospitalId)}/prescriptions/${encodeURIComponent(prescriptionId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      }
    );
  }

  public async finalizePrescription(hospitalId: string, prescriptionId: string): Promise<PrescriptionRecord> {
    return this.request<PrescriptionRecord>(
      `/hospitals/${encodeURIComponent(hospitalId)}/prescriptions/${encodeURIComponent(prescriptionId)}/finalize`,
      { method: 'POST' }
    );
  }

  public async revisePrescription(
    hospitalId: string,
    prescriptionId: string,
    reason: string
  ): Promise<PrescriptionRecord> {
    return this.request<PrescriptionRecord>(
      `/hospitals/${encodeURIComponent(hospitalId)}/prescriptions/${encodeURIComponent(prescriptionId)}/revise`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
  }

  public async cancelPrescription(
    hospitalId: string,
    prescriptionId: string,
    reason: string
  ): Promise<PrescriptionRecord> {
    return this.request<PrescriptionRecord>(
      `/hospitals/${encodeURIComponent(hospitalId)}/prescriptions/${encodeURIComponent(prescriptionId)}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
  }

  public async getStatistics(hospitalId: string): Promise<HospitalStats> {
    return this.request<HospitalStats>(`/hospitals/${encodeURIComponent(hospitalId)}/statistics`);
  }
}

export const api = new ApiService();
