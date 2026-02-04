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
    retry: (failureCount, error: any) => {
      // Keep retrying on 401 (auth not ready yet) up to 10 times
      if (error?.status === 401) {
        return failureCount < 10;
      }
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(500 * (attemptIndex + 1), 3000),
    queryFn: async () => {
      const res = await fetch("/api/dashboard/role", { credentials: "include" });
      if (!res.ok) {
        const error = new Error("Role fetch failed") as any;
        error.status = res.status;
        throw error;
      }
      return res.json();
    },
  });

  // Use undefined during loading to indicate "not yet determined"
  const actualRole: UserRole = (roleData?.role as UserRole) || "field_worker";
  const canUseViewAs = actualRole === "director";
  
  // Track whether we've initialized from API data
  const [hasInitialized, setHasInitialized] = useState(false);

  const [viewAsRole, setViewAsRoleState] = useState<UserRole>(() => {
    // During initial render, check localStorage first
    // BUT skip "field_worker" as it's likely stale from broken role detection
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem(STORAGE_KEY);
      // Only use stored value if it's NOT field_worker (field_worker is often stale)
      if (stored && stored !== "field_worker" && ["project_manager", "admin", "director"].includes(stored)) {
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
      
      console.log('[ViewAsRole] Initializing:', {
        actualRole,
        canUseViewAs,
        storedValue: stored,
        apiRole: roleData.role
      });
      
      if (canUseViewAs) {
        // Directors: use stored preference if valid, otherwise use their actual role
        // BUT if stored role is "field_worker" and user is director, clear it 
        // (likely leftover from broken role detection)
        if (stored && stored !== "field_worker" && ["project_manager", "admin", "director"].includes(stored)) {
          console.log('[ViewAsRole] Director using stored preference:', stored);
          setViewAsRoleState(stored as UserRole);
        } else {
          // No stored preference OR stored was field_worker - directors should see director view by default
          console.log('[ViewAsRole] Director defaulting to actual role, clearing stale value:', stored);
          setViewAsRoleState(actualRole);
          localStorage.removeItem(STORAGE_KEY);
        }
      } else {
        // Non-directors: always use their actual role, clear any stored preference
        console.log('[ViewAsRole] Non-director, using actual role:', actualRole);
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

  // SECURITY: During loading, default to LEAST privilege (field_worker) not highest
  // This prevents field workers from briefly seeing director-level access
  // Directors will be upgraded once the API responds
  const effectiveViewAsRole = !hasInitialized ? actualRole : (canUseViewAs ? viewAsRole : actualRole);

  const value: ViewAsRoleContextValue = {
    // SECURITY: Always use actual role from API, never the viewAsRole default
    // This ensures field workers never appear as directors even briefly
    actualRole: actualRole,
    viewAsRole: effectiveViewAsRole,
    isViewingAsOther,
    // SECURITY: Only allow View As when confirmed as director by API
    canUseViewAs: hasInitialized && canUseViewAs,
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
