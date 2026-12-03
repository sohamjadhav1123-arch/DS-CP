import React, { createContext, useCallback, useContext, useState, ReactNode } from 'react';
import { AuthUser } from './authTypes';
import { authService } from './authService';
import { ActionPermission, canRoleAccessRoute, canRolePerform } from './permissions';

interface AuthContextType {
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<AuthUser>;
  logout: () => Promise<void>;
  can: (action: ActionPermission) => boolean;
  canAccessRoute: (pathname: string) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(() => authService.getSession());

  const login = useCallback(async (username: string, password: string) => {
    const loggedIn = await authService.login(username, password);
    setUser(loggedIn);
    return loggedIn;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const can = useCallback(
    (action: ActionPermission) => canRolePerform(user?.role, action),
    [user?.role]
  );

  const canAccessRoute = useCallback(
    (pathname: string) => canRoleAccessRoute(user?.role, pathname),
    [user?.role]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        login,
        logout,
        can,
        canAccessRoute,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
