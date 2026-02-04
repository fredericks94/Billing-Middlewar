import { useAuth } from "@/hooks/use-auth";
import { useViewAsRole } from "@/contexts/view-as-role-context";
import { Redirect } from "wouter";
import type { AppRole } from "@/config/navigation";

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles: AppRole[];
  redirectTo?: string;
}

export function ProtectedRoute({ 
  children, 
  allowedRoles, 
  redirectTo = "/" 
}: ProtectedRouteProps) {
  const { user, isLoading } = useAuth();
  const { viewAsRole } = useViewAsRole();
  
  if (isLoading) {
    return null;
  }
  
  if (!user) {
    return <Redirect to="/login" />;
  }
  
  const currentRole = viewAsRole || (user.role as AppRole);
  
  if (!allowedRoles.includes(currentRole)) {
    return <Redirect to={redirectTo} />;
  }
  
  return <>{children}</>;
}

export function useHasAccess(allowedRoles: AppRole[]): boolean {
  const { user } = useAuth();
  const { viewAsRole } = useViewAsRole();
  
  if (!user) return false;
  
  const currentRole = viewAsRole || (user.role as AppRole);
  return allowedRoles.includes(currentRole);
}
