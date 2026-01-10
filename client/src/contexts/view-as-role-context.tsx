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

  // Use undefined during loading to indicate "not yet determined"
  const actualRole: UserRole = (roleData?.role as UserRole) || "field_worker";
  const canUseViewAs = actualRole === "director";
  
  // Track whether we've initialized from API data
  const [hasInitialized, setHasInitialized] = useState(false);

  const [viewAsRole, setViewAsRoleState] = useState<UserRole>(() => {
    // During initial render, check localStorage first
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored && ["field_worker", "project_manager", "admin", "director"].includes(stored)) {
        return stored as UserRole;
      }
    }
    // Default to director so privileged users don't get locked out
    // The useEffect below will correct this once API data loads
    return "director";
  });

  useEffect(() => {
    // Only run once we have actual role data from the API
    if (!isLoading && roleData && !hasInitialized) {
      setHasInitialized(true);
      const stored = localStorage.getItem(STORAGE_KEY);
      
      if (canUseViewAs) {
        // Directors: use stored preference if valid, otherwise use their actual role
        // BUT if stored role is "field_worker" and user is director, clear it 
        // (likely leftover from broken role detection)
        if (stored && stored !== "field_worker" && ["project_manager", "admin", "director"].includes(stored)) {
          setViewAsRoleState(stored as UserRole);
        } else {
          // No stored preference OR stored was field_worker - directors should see director view by default
          setViewAsRoleState(actualRole);
          localStorage.removeItem(STORAGE_KEY);
        }
      } else {
        // Non-directors: always use their actual role, clear any stored preference
        setViewAsRoleState(actualRole);
        localStorage.removeItem(STORAGE_KEY);
      }
    }
  }, [actualRole, canUseViewAs, isLoading, roleData, hasInitialized]);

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

  // During loading or before initialization, use the viewAsRole state (which defaults to "director")
  // This prevents privileged users from being locked out while the API loads
  // Once initialized, non-directors will be corrected to their actual role
  const effectiveViewAsRole = !hasInitialized ? viewAsRole : (canUseViewAs ? viewAsRole : actualRole);

  const value: ViewAsRoleContextValue = {
    actualRole: hasInitialized ? actualRole : viewAsRole,
    viewAsRole: effectiveViewAsRole,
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
