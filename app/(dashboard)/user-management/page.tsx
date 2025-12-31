import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Users, Shield, UserCircle, Building2 } from "lucide-react";
import UserManagementClient from "./user-management-client";

export const metadata = {
  title: "User Management - CrewIQ",
  description: "Manage users, roles, and permissions for your CrewIQ platform.",
};

async function checkAdminAccess(): Promise<{ authenticated: boolean; authorized: boolean; userId?: string }> {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("connect.sid");
    
    if (!sessionCookie) {
      return { authenticated: false, authorized: false };
    }

    const baseUrl = process.env.REPL_SLUG 
      ? `https://${process.env.REPL_SLUG}.${process.env.REPL_OWNER?.toLowerCase()}.repl.co`
      : "http://localhost:5000";

    const response = await fetch(`${baseUrl}/api/auth/session-info`, {
      headers: {
        Cookie: `connect.sid=${sessionCookie.value}`,
      },
      cache: "no-store",
    });

    if (response.status === 401) {
      return { authenticated: false, authorized: false };
    }

    if (!response.ok) {
      return { authenticated: false, authorized: false };
    }

    const data = await response.json();
    return { 
      authenticated: data.authenticated === true,
      authorized: data.isAdmin === true, 
      userId: data.userId 
    };
  } catch (error) {
    console.error("[User Management] Auth check error:", error);
    return { authenticated: false, authorized: false };
  }
}

function SkeletonTable() {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-6 gap-4 p-4 border-b">
        <div className="h-4 bg-muted rounded animate-pulse" />
        <div className="h-4 bg-muted rounded animate-pulse" />
        <div className="h-4 bg-muted rounded animate-pulse" />
        <div className="h-4 bg-muted rounded animate-pulse" />
        <div className="h-4 bg-muted rounded animate-pulse" />
        <div className="h-4 bg-muted rounded animate-pulse" />
      </div>
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="grid grid-cols-6 gap-4 p-4 border-b">
          <div className="h-8 bg-muted/50 rounded animate-pulse" />
          <div className="h-8 bg-muted/50 rounded animate-pulse" />
          <div className="h-8 bg-muted/50 rounded animate-pulse" />
          <div className="h-8 bg-muted/50 rounded animate-pulse" />
          <div className="h-8 bg-muted/50 rounded animate-pulse" />
          <div className="h-8 bg-muted/50 rounded animate-pulse" />
        </div>
      ))}
    </div>
  );
}

function ForbiddenPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center space-y-4 p-8">
        <div className="w-16 h-16 bg-destructive/10 rounded-full flex items-center justify-center mx-auto">
          <Shield className="w-8 h-8 text-destructive" />
        </div>
        <h1 className="text-2xl font-bold text-foreground">Access Denied</h1>
        <p className="text-muted-foreground max-w-md">
          You do not have permission to access this page. 
          Only administrators can manage users.
        </p>
        <a 
          href="/dashboard" 
          className="inline-flex items-center justify-center px-4 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors"
        >
          Return to Dashboard
        </a>
      </div>
    </div>
  );
}

export default async function UserManagementPage() {
  const { authenticated, authorized } = await checkAdminAccess();

  if (!authenticated) {
    redirect("/login");
  }

  if (!authorized) {
    return <ForbiddenPage />;
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">
            User Management
          </h1>
          <p className="text-muted-foreground">
            Manage team members, client portal users, and vendor access
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b">
        <div className="flex items-center gap-1 px-4 py-2 border-b-2 border-primary text-primary font-medium">
          <Users className="w-4 h-4" />
          <span>Internal Users</span>
        </div>
        <div className="flex items-center gap-1 px-4 py-2 text-muted-foreground">
          <UserCircle className="w-4 h-4" />
          <span>Client Portal Users</span>
        </div>
        <div className="flex items-center gap-1 px-4 py-2 text-muted-foreground">
          <Building2 className="w-4 h-4" />
          <span>Vendor Users</span>
        </div>
      </div>

      <div className="bg-card border rounded-lg">
        <div className="p-4 border-b">
          <h2 className="font-semibold">Team Members</h2>
          <p className="text-sm text-muted-foreground">
            Assign roles and set approval limits for each team member
          </p>
        </div>
        <Suspense fallback={<SkeletonTable />}>
          <UserManagementClient />
        </Suspense>
      </div>
    </div>
  );
}
