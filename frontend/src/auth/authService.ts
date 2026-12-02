import { AuthUser, IAuthService, StaffAccount, UserRole } from './authTypes';

const SESSION_KEY = 'smarter_auth_session_v1';
const STAFF_KEY = 'smarter_staff_accounts_v1';

export const SEEDED_ACCOUNTS: StaffAccount[] = [
  {
    id: 'usr-admin',
    username: 'admin',
    name: 'Dr. Aarav Mehta',
    role: 'Admin',
    hospitalId: null,
    password: 'demo',
    disabled: false,
  },
  {
    id: 'usr-nurse',
    username: 'nurse',
    name: 'Ananya Nair',
    role: 'Triage Nurse',
    hospitalId: '101',
    password: 'demo',
    disabled: false,
  },
  {
    id: 'usr-nurse2',
    username: 'nurse2',
    name: 'Kavya Deshmukh',
    role: 'Triage Nurse',
    hospitalId: '102',
    password: 'demo',
    disabled: false,
  },
  {
    id: 'usr-doctor',
    username: 'doctor',
    name: 'Dr. Vikram Rao',
    role: 'Doctor',
    hospitalId: '101',
    password: 'demo',
    disabled: false,
  },
  {
    id: 'usr-reception',
    username: 'reception',
    name: 'Riya Kulkarni',
    role: 'Receptionist',
    hospitalId: '101',
    password: 'demo',
    disabled: false,
  },
];

function readStaffStore(): StaffAccount[] {
  try {
    const raw = localStorage.getItem(STAFF_KEY);
    if (!raw) {
      localStorage.setItem(STAFF_KEY, JSON.stringify(SEEDED_ACCOUNTS));
      return [...SEEDED_ACCOUNTS];
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
  } catch {
    // ignore corrupt storage and re-seed
  }
  localStorage.setItem(STAFF_KEY, JSON.stringify(SEEDED_ACCOUNTS));
  return [...SEEDED_ACCOUNTS];
}

function writeStaffStore(accounts: StaffAccount[]): void {
  localStorage.setItem(STAFF_KEY, JSON.stringify(accounts));
}

function toAuthUser(account: StaffAccount): AuthUser {
  return {
    id: account.id,
    username: account.username,
    name: account.name,
    role: account.role,
    hospitalId: account.hospitalId,
  };
}

export const authService: IAuthService = {
  async login(username: string, password: string): Promise<AuthUser> {
    const cleanUser = username.trim().toLowerCase();
    if (!cleanUser || !password) {
      throw new Error('Please enter both username and password.');
    }

    const accounts = readStaffStore();
    const match = accounts.find((a) => a.username.toLowerCase() === cleanUser);
    if (!match) {
      throw new Error(`No account found for username "${username.trim()}".`);
    }
    if (match.disabled) {
      throw new Error('This staff account has been disabled by an administrator.');
    }
    if (match.password !== password) {
      throw new Error('Incorrect password. Demo accounts use password "demo".');
    }

    const sessionUser = toAuthUser(match);
    localStorage.setItem(SESSION_KEY, JSON.stringify(sessionUser));
    return sessionUser;
  },

  async logout(): Promise<void> {
    localStorage.removeItem(SESSION_KEY);
  },

  getSession(): AuthUser | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as AuthUser;
      if (!parsed || !parsed.id || !parsed.role) return null;

      // Verify account wasn't disabled
      const accounts = readStaffStore();
      const live = accounts.find((a) => a.id === parsed.id);
      if (live && live.disabled) {
        localStorage.removeItem(SESSION_KEY);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  },

  getStaffAccounts(): StaffAccount[] {
    return readStaffStore();
  },

  addStaffAccount(input: {
    username: string;
    name: string;
    role: UserRole;
    hospitalId: string | null;
    password?: string;
  }): StaffAccount {
    const cleanUsername = input.username.trim().toLowerCase();
    if (!cleanUsername || !input.name.trim()) {
      throw new Error('Username and full name are required.');
    }
    const accounts = readStaffStore();
    if (accounts.some((a) => a.username.toLowerCase() === cleanUsername)) {
      throw new Error(`Username "${cleanUsername}" already exists.`);
    }
    const created: StaffAccount = {
      id: `usr-${Date.now()}`,
      username: cleanUsername,
      name: input.name.trim(),
      role: input.role,
      hospitalId: input.role === 'Admin' ? null : (input.hospitalId || '101'),
      password: input.password?.trim() || 'demo',
      disabled: false,
    };
    const next = [...accounts, created];
    writeStaffStore(next);
    return created;
  },

  toggleStaffDisabled(id: string): StaffAccount[] {
    const accounts = readStaffStore();
    const next = accounts.map((a) => (a.id === id ? { ...a, disabled: !a.disabled } : a));
    writeStaffStore(next);
    return next;
  },
};
