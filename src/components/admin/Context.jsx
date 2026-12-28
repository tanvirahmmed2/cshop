'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

export const AdminContext = createContext(null);
export const Context = AdminContext;

export function AdminContextProvider({ children }) {
  const [theme, setTheme] = useState('light');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [admin, setAdmin] = useState(null);
  const [activeBranchId, setActiveBranchId] = useState(null);
  const [permissions, setPermissions] = useState([]);

  const hasPermission = useCallback(
    (code) => permissions.includes('*') || permissions.includes(code),
    [permissions]
  );

  const value = useMemo(
    () => ({
      theme, setTheme,
      sidebarOpen, setSidebarOpen,
      admin, setAdmin,
      activeBranchId, setActiveBranchId,
      permissions, setPermissions,
      hasPermission,
    }),
    [theme, sidebarOpen, admin, activeBranchId, permissions, hasPermission]
  );

  return <AdminContext.Provider value={value}>{children}</AdminContext.Provider>;
}

export const ContextProvider = AdminContextProvider;
export const useAdmin = () => useContext(AdminContext);
