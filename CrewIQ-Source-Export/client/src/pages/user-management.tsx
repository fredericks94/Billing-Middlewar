import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Users, Shield, Clock, DollarSign, Check, AlertTriangle, UserPlus, UserCheck, UserX } from "lucide-react";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface Employee {
  id: number;
  firstName: string;
  lastName: string;
  email: string | null;
  userId: string | null;
  role: string | null;
}

interface LinkDiagnostic {
  employeeId: number;
  employeeName: string;
  employeeEmail: string | null;
  employeeUserId: string | null;
  linkedUserEmail: string | null;
  userByEmailId: string | null;
  status: 'ok' | 'mismatch' | 'broken' | 'unlinked' | 'no_account' | 'no_email' | 'unknown';
  issue: string | null;
}

interface DiagnosticsResult {
  total: number;
  ok: number;
  issues: LinkDiagnostic[];
  all: LinkDiagnostic[];
}

interface Role {
  id: number;
  name: string;
  description: string | null;
  permissions: string[] | null;
}

interface User {
  id: string;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  profileImageUrl: string | null;
}

interface UserProfile {
  id: number;
  userId: string;
  displayName: string | null;
  email: string | null;
  roleId: number | null;
  approvalLimit: number | null;
  isActive: boolean | null;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  user?: User;
  role?: Role;
}

function getRoleBadgeVariant(roleName: string): "default" | "secondary" | "destructive" | "outline" {
  switch (roleName) {
    case "admin":
      return "destructive";
    case "manager":
      return "default";
    case "reviewer":
      return "secondary";
    default:
      return "outline";
  }
}

function UserRow({ profile, roles, onUpdate }: { 
  profile: UserProfile; 
  roles: Role[]; 
  onUpdate: (userId: string, updates: Partial<UserProfile>) => void;
}) {
  const [approvalLimit, setApprovalLimit] = useState<string>(
    profile.approvalLimit?.toString() || ""
  );
  const [isEditing, setIsEditing] = useState(false);

  const handleRoleChange = (roleId: string) => {
    onUpdate(profile.userId, { roleId: roleId ? parseInt(roleId, 10) : null });
  };

  const handleApprovalLimitSave = () => {
    const limit = approvalLimit ? parseFloat(approvalLimit) : null;
    onUpdate(profile.userId, { approvalLimit: limit });
    setIsEditing(false);
  };

  const displayName = profile.displayName || profile.user?.email || profile.userId;
  const lastLogin = profile.lastLoginAt 
    ? formatDistanceToNow(new Date(profile.lastLoginAt), { addSuffix: true })
    : "Never";

  return (
    <TableRow data-testid={`row-user-${profile.userId}`}>
      <TableCell>
        <div className="flex flex-col gap-1">
          <span className="font-medium" data-testid={`text-user-name-${profile.userId}`}>{displayName}</span>
          <span className="text-xs text-muted-foreground">{profile.email || profile.user?.email}</span>
        </div>
      </TableCell>
      <TableCell>
        <Select
          value={profile.roleId?.toString() || ""}
          onValueChange={handleRoleChange}
          data-testid={`select-role-${profile.userId}`}
        >
          <SelectTrigger className="w-32">
            <SelectValue placeholder="Select role" />
          </SelectTrigger>
          <SelectContent>
            {roles.map((role) => (
              <SelectItem key={role.id} value={role.id.toString()}>
                {role.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </TableCell>
      <TableCell>
        {profile.role && (
          <Badge variant={getRoleBadgeVariant(profile.role.name)} data-testid={`badge-role-${profile.userId}`}>
            {profile.role.name}
          </Badge>
        )}
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          {isEditing ? (
            <>
              <Input
                type="number"
                value={approvalLimit}
                onChange={(e) => setApprovalLimit(e.target.value)}
                className="w-24"
                placeholder="No limit"
                data-testid={`input-approval-limit-${profile.userId}`}
              />
              <Button size="icon" variant="ghost" onClick={handleApprovalLimitSave} data-testid={`button-save-limit-${profile.userId}`}>
                <Check className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => setIsEditing(true)}
              data-testid={`button-edit-limit-${profile.userId}`}
            >
              {profile.approvalLimit 
                ? `$${profile.approvalLimit.toLocaleString()}`
                : "No limit"
              }
            </Button>
          )}
        </div>
      </TableCell>
      <TableCell>
        <Badge variant={profile.isActive ? "outline" : "secondary"} data-testid={`badge-status-${profile.userId}`}>
          {profile.isActive ? "Active" : "Inactive"}
        </Badge>
      </TableCell>
      <TableCell className="text-muted-foreground text-sm" data-testid={`text-last-login-${profile.userId}`}>
        {lastLogin}
      </TableCell>
    </TableRow>
  );
}

export default function UserManagementPage() {
  const { toast } = useToast();

  const { data: profiles, isLoading: profilesLoading } = useQuery<UserProfile[]>({
    queryKey: ["/api/user-profiles"],
  });

  const { data: roles, isLoading: rolesLoading } = useQuery<Role[]>({
    queryKey: ["/api/roles"],
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const { data: diagnostics, isLoading: diagnosticsLoading, refetch: refetchDiagnostics } = useQuery<DiagnosticsResult>({
    queryKey: ["/api/employees/diagnose-links"],
  });

  const [showDiagnostics, setShowDiagnostics] = useState(false);

  const employeesNeedingAccounts = employees?.filter(e => e.email && !e.userId).length || 0;

  const relinkMutation = useMutation({
    mutationFn: async (employeeId: number) => {
      const response = await apiRequest("POST", `/api/employees/${employeeId}/relink`);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/employees/diagnose-links"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user-profiles"] });
      toast({
        title: "Account Relinked",
        description: `${data.employee.firstName} ${data.employee.lastName} is now linked to ${data.linkedUser.email}`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Relink Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const fixAccountsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/employees/fix-user-links`);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user-profiles"] });
      toast({
        title: "Accounts Created",
        description: data.message || `Created user accounts for ${employeesNeedingAccounts} employees.`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to fix user accounts.",
        variant: "destructive",
      });
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async ({ userId, updates }: { userId: string; updates: Partial<UserProfile> }) => {
      const response = await apiRequest("PATCH", `/api/user-profiles/${userId}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user-profiles"] });
      toast({
        title: "Profile updated",
        description: "User profile has been updated successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update user profile.",
        variant: "destructive",
      });
    },
  });

  const handleUpdate = (userId: string, updates: Partial<UserProfile>) => {
    updateProfileMutation.mutate({ userId, updates });
  };

  const isLoading = profilesLoading || rolesLoading;
  
  // Calculate employee-based stats
  const employeesWithAccounts = employees?.filter(e => e.userId).length || 0;
  const totalEmployees = employees?.length || 0;
  const employeesWithoutEmails = employees?.filter(e => !e.email).length || 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">User Management</h1>
          <p className="text-muted-foreground">Manage team member roles and permissions</p>
        </div>
        {employeesNeedingAccounts > 0 && (
          <Button
            onClick={() => fixAccountsMutation.mutate()}
            disabled={fixAccountsMutation.isPending}
            className="bg-amber-600 hover:bg-amber-700"
            data-testid="button-fix-user-accounts"
          >
            <UserPlus className="h-4 w-4 mr-2" />
            {fixAccountsMutation.isPending 
              ? "Creating..." 
              : `Create ${employeesNeedingAccounts} Account${employeesNeedingAccounts > 1 ? 's' : ''}`
            }
          </Button>
        )}
      </div>

      {/* Account Status Summary */}
      {employees && employees.length > 0 && (
        <Alert className={employeesNeedingAccounts > 0 ? "border-amber-500" : "border-green-500"}>
          {employeesNeedingAccounts > 0 ? (
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          ) : (
            <UserCheck className="h-4 w-4 text-green-500" />
          )}
          <AlertTitle>
            {employeesNeedingAccounts > 0 
              ? `${employeesNeedingAccounts} employee${employeesNeedingAccounts > 1 ? 's' : ''} need${employeesNeedingAccounts === 1 ? 's' : ''} login accounts`
              : "All employees have login accounts"
            }
          </AlertTitle>
          <AlertDescription>
            {employeesWithAccounts} of {totalEmployees} employees can log in. 
            {employeesWithoutEmails > 0 && ` ${employeesWithoutEmails} employee${employeesWithoutEmails > 1 ? 's are' : ' is'} missing email addresses.`}
            {profiles && profiles.length > 0 && ` ${profiles.length} user${profiles.length > 1 ? 's have' : ' has'} logged in at least once.`}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Can Log In</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-users">
              {isLoading ? <Skeleton className="h-8 w-12" /> : employeesWithAccounts}
            </div>
            <p className="text-xs text-muted-foreground">of {totalEmployees} employees</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Have Logged In</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-active-count">
              {isLoading ? (
                <Skeleton className="h-8 w-12" />
              ) : (
                profiles?.length || 0
              )}
            </div>
            <p className="text-xs text-muted-foreground">at least once</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Need Accounts</CardTitle>
            <UserX className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-need-accounts">
              {isLoading ? (
                <Skeleton className="h-8 w-12" />
              ) : (
                employeesNeedingAccounts
              )}
            </div>
            <p className="text-xs text-muted-foreground">with email, no account</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Directors/Admins</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-admin-count">
              {isLoading ? (
                <Skeleton className="h-8 w-12" />
              ) : (
                employees?.filter((e) => e.role === "director" || e.role === "admin").length || 0
              )}
            </div>
            <p className="text-xs text-muted-foreground">privileged access</p>
          </CardContent>
        </Card>
      </div>

      {/* Diagnostics Section */}
      {diagnostics && diagnostics.issues.length > 0 && (
        <Alert className="border-amber-500">
          <AlertTriangle className="h-4 w-4 text-amber-500" />
          <AlertTitle>
            {diagnostics.issues.length} employee{diagnostics.issues.length > 1 ? 's have' : ' has'} account linking issues
          </AlertTitle>
          <AlertDescription className="flex items-center gap-4 flex-wrap">
            <span>Some employees cannot log in due to broken or missing account links.</span>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setShowDiagnostics(!showDiagnostics)}
              data-testid="button-toggle-diagnostics"
            >
              {showDiagnostics ? 'Hide Details' : 'Show Details'}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {showDiagnostics && diagnostics && diagnostics.issues.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Account Linking Issues
            </CardTitle>
            <CardDescription>
              Employees with broken or missing account links. Click "Fix Link" to reconnect their account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Issue</TableHead>
                  <TableHead>Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {diagnostics.issues.map((diag) => (
                  <TableRow key={diag.employeeId} data-testid={`row-diagnostic-${diag.employeeId}`}>
                    <TableCell className="font-medium">{diag.employeeName}</TableCell>
                    <TableCell>{diag.employeeEmail || '-'}</TableCell>
                    <TableCell>
                      <Badge variant={
                        diag.status === 'unlinked' || diag.status === 'broken' || diag.status === 'mismatch' 
                          ? 'destructive' 
                          : diag.status === 'no_account' 
                            ? 'secondary' 
                            : 'outline'
                      }>
                        {diag.status}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground max-w-xs truncate">
                      {diag.issue}
                    </TableCell>
                    <TableCell>
                      {(diag.status === 'unlinked' || diag.status === 'broken' || diag.status === 'mismatch') && diag.userByEmailId && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => relinkMutation.mutate(diag.employeeId)}
                          disabled={relinkMutation.isPending}
                          data-testid={`button-relink-${diag.employeeId}`}
                        >
                          Fix Link
                        </Button>
                      )}
                      {diag.status === 'no_account' && (
                        <span className="text-xs text-muted-foreground">Use "Create Accounts" button</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Team Members</CardTitle>
          <CardDescription>
            Assign roles and set approval limits for each team member
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : profiles && profiles.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>User</TableHead>
                  <TableHead>Assign Role</TableHead>
                  <TableHead>Current Role</TableHead>
                  <TableHead>Approval Limit</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Login</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profiles.map((profile) => (
                  <UserRow
                    key={profile.userId}
                    profile={profile}
                    roles={roles || []}
                    onUpdate={handleUpdate}
                  />
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No users found</p>
              <p className="text-sm">Users will appear here when they log in</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Available Roles</CardTitle>
          <CardDescription>
            Overview of roles and their permissions
          </CardDescription>
        </CardHeader>
        <CardContent>
          {rolesLoading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roles?.map((role) => (
                <div 
                  key={role.id} 
                  className="p-4 rounded-md border"
                  data-testid={`card-role-${role.name}`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant={getRoleBadgeVariant(role.name)}>{role.name}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{role.description}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
