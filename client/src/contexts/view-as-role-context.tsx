import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";

export type UserRole = "field_worker" | "project_manager" | "admin" | "director";

interface RoleData {
  role: UserRole;
  permissions: string[];
  employeeId?: number;
}

interface ViewAsRoleContextValue {
  actualRole: UserRole;
  viewAsRole: UserRole;
  isViewingAsOther: boolean;
  canUseViewAs: boolean;
  setViewAsRole: (role: UserRole) => void;
  resetViewAsRole: () => void;
}

const ViewAsRoleContext = createContext<ViewAsRoleContextValue | null>(null);

const STORAGE_KEY = "view-as-role";

interface ViewAsRoleProviderProps {
  children: ReactNode;
}

export function ViewAsRoleProvider({ children }: ViewAsRoleProviderProps) {
  const { data: roleData, isLoading } = useQuery<RoleData>({
    queryKey: ["/api/dashboard/role"],
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
  });

  const actualRole: UserRole = (roleData?.role as UserRole) || "field_worker";
  const canUseViewAs = actualRole === "director";

  const [viewAsRole, setViewAsRoleState] = useState<UserRole>(() => {
    if (typeof window === "undefined") return actualRole;
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored && ["field_worker", "project_manager", "admin", "director"].includes(stored)) {
      return stored as UserRole;
    }
    return actualRole;
  });

  useEffect(() => {
    if (!isLoading && roleData) {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (canUseViewAs && stored && ["field_worker", "project_manager", "admin", "director"].includes(stored)) {
        setViewAsRoleState(stored as UserRole);
      } else {
        setViewAsRoleState(actualRole);
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, [actualRole, canUseViewAs, isLoading, roleData]);

  const setViewAsRole = useCallback((role: UserRole) => {
    if (!canUseViewAs) return;
    setViewAsRoleState(role);
    if (role === actualRole) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, role);
    }
  }, [canUseViewAs, actualRole]);

  const resetViewAsRole = useCallback(() => {
    setViewAsRoleState(actualRole);
    localStorage.removeItem(STORAGE_KEY);
  }, [actualRole]);

  const isViewingAsOther = canUseViewAs && viewAsRole !== actualRole;

  const value: ViewAsRoleContextValue = {
    actualRole,
    viewAsRole: canUseViewAs ? viewAsRole : actualRole,
    isViewingAsOther,
    canUseViewAs,
    setViewAsRole,
    resetViewAsRole,
  };

  return (
    <ViewAsRoleContext.Provider value={value}>
      {children}
    </ViewAsRoleContext.Provider>
  );
}

export function useViewAsRole(): ViewAsRoleContextValue {
  const context = useContext(ViewAsRoleContext);
  if (!context) {
    throw new Error("useViewAsRole must be used within a ViewAsRoleProvider");
  }
  return context;
}
