'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

export const StaffContext = createContext(null);

// Keep `Context` alias consistent with home/admin/manager convention
export const Context = StaffContext;

export function StaffContextProvider({ children }) {
  const [theme, setTheme] = useState('light');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [staff, setStaff] = useState(null);
  const [activeBranch, setActiveBranch] = useState(null);
  const [permissions, setPermissions] = useState([]);

  const hasPermission = useCallback(
    (code) => permissions.includes('*') || permissions.includes(code),
    [permissions]
  );

  const value = useMemo(
    () => ({
      theme,
      setTheme,
      sidebarOpen,
      setSidebarOpen,
      staff,
      setStaff,
      activeBranch,
      setActiveBranch,
      permissions,
      setPermissions,
      hasPermission,
    }),
    [theme, sidebarOpen, staff, activeBranch, permissions, hasPermission]
  );

  return <StaffContext.Provider value={value}>{children}</StaffContext.Provider>;
}

export const ContextProvider = StaffContextProvider;

export function useStaff() {
  const ctx = useContext(StaffContext);
  if (!ctx) {
    throw new Error('useStaff must be used inside StaffContextProvider');
  }
  return ctx;
}
