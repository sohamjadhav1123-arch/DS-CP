export type UserRole = 'Admin' | 'Triage Nurse' | 'Doctor' | 'Receptionist';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  hospitalId: string | null;
}

export interface StaffAccount extends AuthUser {
  password: string;
  disabled: boolean;
}

export interface IAuthService {
  login(username: string, password: string): Promise<AuthUser>;
  logout(): Promise<void>;
  getSession(): AuthUser | null;
  getStaffAccounts(): StaffAccount[];
  addStaffAccount(input: {
    username: string;
    name: string;
    role: UserRole;
    hospitalId: string | null;
    password?: string;
  }): StaffAccount;
  toggleStaffDisabled(id: string): StaffAccount[];
}
