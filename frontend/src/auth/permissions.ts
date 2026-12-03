import { UserRole } from './authTypes';

export type ActionPermission =
  | 'queue:serveNext'
  | 'queue:updateTriage'
  | 'patients:register'
  | 'patients:delete'
  | 'patients:viewClinical'
  | 'visits:record'
  | 'visits:update'
  | 'visits:viewDiagnosisNotes'
  | 'hospitals:add'
  | 'hospitals:switch'
  | 'staff:manage';

const ACTION_PERMISSIONS: Record<ActionPermission, UserRole[]> = {
  'queue:serveNext': ['Admin', 'Doctor'],
  'queue:updateTriage': ['Admin', 'Triage Nurse'],
  'patients:register': ['Admin', 'Triage Nurse', 'Receptionist'],
  'patients:delete': ['Admin', 'Receptionist'],
  'patients:viewClinical': ['Admin', 'Triage Nurse', 'Doctor'],
  'visits:record': ['Admin', 'Triage Nurse'],
  'visits:update': ['Admin', 'Doctor'],
  'visits:viewDiagnosisNotes': ['Admin', 'Triage Nurse', 'Doctor'],
  'hospitals:add': ['Admin'],
  'hospitals:switch': ['Admin'],
  'staff:manage': ['Admin'],
};

const ROUTE_PERMISSIONS: Record<string, UserRole[]> = {
  '/dashboard': ['Admin', 'Triage Nurse', 'Doctor', 'Receptionist'],
  '/dashboard/queue': ['Admin', 'Triage Nurse', 'Doctor', 'Receptionist'],
  '/patients': ['Admin', 'Triage Nurse', 'Doctor', 'Receptionist'],
  '/visits': ['Admin', 'Triage Nurse', 'Doctor'],
  '/reports': ['Admin', 'Doctor'],
  '/hospitals': ['Admin'],
  '/settings': ['Admin'],
  '/staff': ['Admin'],
};

export function canRolePerform(role: UserRole | undefined | null, action: ActionPermission): boolean {
  if (!role) return false;
  return ACTION_PERMISSIONS[action].includes(role);
}

export function canRoleAccessRoute(role: UserRole | undefined | null, pathname: string): boolean {
  if (!role) return false;
  const clean = pathname.replace(/\/+$/, '') || '/';
  const allowed = ROUTE_PERMISSIONS[clean];
  if (!allowed) return true;
  return allowed.includes(role);
}
