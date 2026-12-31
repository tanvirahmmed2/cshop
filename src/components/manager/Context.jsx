'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';

export const ManagerContext = createContext(null);
export const Context = ManagerContext;

export function ManagerContextProvider({ children }) {
  const [theme, setTheme] = useState('light');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [manager, setManager] = useState(null);
  const [permissions, setPermissions] = useState([]);

  const hasPermission = useCallback(
    (code) => permissions.includes('*') || permissions.includes(code),
    [permissions]
  );

  const value = useMemo(
    () => ({
      theme, setTheme,
      sidebarOpen, setSidebarOpen,
      manager, setManager,
      permissions, setPermissions,
      hasPermission,
    }),
    [theme, sidebarOpen, manager, permissions, hasPermission]
  );

  return <ManagerContext.Provider value={value}>{children}</ManagerContext.Provider>;
}

export const ContextProvider = ManagerContextProvider;
export const useManager = () => useContext(ManagerContext);
