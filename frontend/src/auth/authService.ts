import { AuthUser, IAuthService, StaffAccount, UserRole } from './authTypes';
import { api, AUTH_TOKEN_KEY } from '../services/api';

const SESSION_KEY = 'smarter_auth_session_v1';
const LEGACY_STAFF_KEY = 'smarter_staff_accounts_v1';

// Clean up any legacy localStorage staff passwords from Stage 1
try {
  localStorage.removeItem(LEGACY_STAFF_KEY);
} catch {
  // ignore
}

export const QUICK_DEMO_ACCOUNTS: AuthUser[] = [
  { id: 'usr-admin', username: 'admin', name: 'Dr. Aarav Mehta', role: 'Admin', hospitalId: null },
  { id: 'usr-nurse', username: 'nurse', name: 'Ananya Nair', role: 'Triage Nurse', hospitalId: '101' },
  { id: 'usr-nurse2', username: 'nurse2', name: 'Kavya Deshmukh', role: 'Triage Nurse', hospitalId: '102' },
  { id: 'usr-doctor', username: 'doctor', name: 'Dr. Vikram Rao', role: 'Doctor', hospitalId: '101' },
  { id: 'usr-doctor2', username: 'doctor2', name: 'Dr. Neha Kapoor', role: 'Doctor', hospitalId: '102' },
  { id: 'usr-reception', username: 'reception', name: 'Riya Kulkarni', role: 'Receptionist', hospitalId: '101' },
  { id: 'usr-reception2', username: 'reception2', name: 'Pooja Shinde', role: 'Receptionist', hospitalId: '102' },
];

export function clearLocalSession(): void {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export const authService: IAuthService = {
  async login(username: string, password: string): Promise<AuthUser> {
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || !password) {
      throw new Error('Please enter both username and password.');
    }

    const res = await api.login(cleanUser, password);
    localStorage.setItem(AUTH_TOKEN_KEY, res.token);
    localStorage.setItem(SESSION_KEY, JSON.stringify(res.user));
    return res.user;
  },

  async logout(): Promise<void> {
    try {
      if (localStorage.getItem(AUTH_TOKEN_KEY)) {
        await api.logout();
      }
    } catch {
      // ignore network error on logout
    } finally {
      clearLocalSession();
    }
  },

  getToken(): string | null {
    try {
      return localStorage.getItem(AUTH_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  getSession(): AuthUser | null {
    try {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      const raw = localStorage.getItem(SESSION_KEY);
      if (!token || !raw) return null;
      const parsed = JSON.parse(raw) as AuthUser;
      if (!parsed || !parsed.id || !parsed.role) return null;
      return parsed;
    } catch {
      return null;
    }
  },

  async fetchMe(): Promise<AuthUser | null> {
    const token = this.getToken();
    if (!token) {
      clearLocalSession();
      return null;
    }
    try {
      const me = await api.getMe();
      localStorage.setItem(SESSION_KEY, JSON.stringify(me));
      return me;
    } catch {
      clearLocalSession();
      return null;
    }
  },

  async getStaffAccounts(): Promise<StaffAccount[]> {
    return api.getStaff();
  },

  async addStaffAccount(input: {
    username: string;
    name: string;
    role: UserRole;
    hospitalId: string | null;
    password?: string;
  }): Promise<StaffAccount> {
    return api.createStaff(input);
  },

  async toggleStaffDisabled(id: string, disabled: boolean): Promise<StaffAccount> {
    return api.setStaffDisabled(id, disabled);
  },
};
