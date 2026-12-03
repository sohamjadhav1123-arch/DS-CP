export interface Hospital {
  hospitalId: string;
  name: string;
  city: string;
  totalEmergencyBeds: number;
  registeredPatientCount?: number;
  activeQueueSize?: number;
}

export interface Patient {
  patientId: string;
  hospitalId: string;
  name: string;
  age: number;
  gender: string;
  bloodGroup: string;
  contactPhone: string;
}

export interface QueueEntry {
  rank: number;
  hospitalId: string;
  patientId: string;
  patientName: string;
  triageLevel: number;
  triageSeverity: string;
  arrivalSequence: number;
  visitId?: string;
}

export interface Visit {
  visitId: string;
  hospitalId: string;
  patientId: string;
  patientName?: string;
  arrivalTime: string;
  triageLevel: number;
  triageSeverity?: string;
  chiefComplaint: string;
  diagnosis: string;
  status: 'Waiting' | 'In Treatment' | 'Admitted' | 'Completed' | 'Discharged';
  notes?: string;
  arrivalSequence?: number;
  inEmergencyQueue?: boolean;
}

export interface HospitalStats {
  hospitalId: string;
  hospitalName: string;
  city: string;
  totalEmergencyBeds: number;
  registeredPatientCount: number;
  activeQueueSize: number;
  totalVisitsRecorded: number;
  waitingVisits: number;
  inTreatmentVisits: number;
  completedVisits: number;
}

export interface HealthStatus {
  status: string;
  version: string;
  databaseConnected: boolean;
  hospitalCount: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

export interface MedicineCatalogueItem {
  name: string;
  form: string;
}

export interface PrescriptionMedicine {
  position?: number;
  medicineName: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export type PrescriptionStatus = 'DRAFT' | 'FINALIZED' | 'REVISED' | 'CANCELLED';
export type PrescriptionDisplayState = 'NOT_PRESCRIBED' | 'DRAFT' | 'FINALIZED' | 'REVISED' | 'CANCELLED';

export interface PrescriptionRecord {
  prescriptionId: string;
  visitId: string;
  hospitalId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  version: number;
  status: PrescriptionStatus;
  diagnosis: string;
  signatureData: string;
  signedAt: string;
  finalizedAt: string;
  createdAt: string;
  updatedAt: string;
  previousPrescriptionId: string | null;
  revisionReason: string;
  cancelReason: string;
  medicines: PrescriptionMedicine[];
}

export interface PrescriptionSummaryItem {
  visitId: string;
  displayState: PrescriptionDisplayState;
  canView: boolean;
  canEdit: boolean;
}


