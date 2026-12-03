export type UserRole = 'Admin' | 'Triage Nurse' | 'Doctor' | 'Receptionist';

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  hospitalId: string | null;
}

export interface StaffAccount extends AuthUser {
  disabled: boolean;
}

export interface IAuthService {
  login(username: string, password: string): Promise<AuthUser>;
  logout(): Promise<void>;
  getSession(): AuthUser | null;
  getToken(): string | null;
  fetchMe(): Promise<AuthUser | null>;
  getStaffAccounts(): Promise<StaffAccount[]>;
  addStaffAccount(input: {
    username: string;
    name: string;
    role: UserRole;
    hospitalId: string | null;
    password?: string;
  }): Promise<StaffAccount>;
  toggleStaffDisabled(id: string, disabled: boolean): Promise<StaffAccount>;
}
