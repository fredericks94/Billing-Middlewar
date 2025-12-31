"use client";

import { useQuery, useMutation } from "@tanstack/react-query";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Users, Shield, Clock, DollarSign, Check, UserCircle, Building2 } from "lucide-react";
import { useState } from "react";
import { formatDistanceToNow } from "date-fns";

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

interface PortalUser {
  id: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  portalType: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

interface VendorUser {
  id: number;
  vendorId: number;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  role: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

function getRoleBadgeVariant(roleName: string): "default" | "secondary" | "destructive" | "outline" {
  switch (roleName) {
    case "admin":
    case "director":
      return "destructive";
    case "manager":
      return "default";
    case "reviewer":
      return "secondary";
    default:
      return "outline";
  }
}

function InternalUserRow({ profile, roles, onUpdate }: { 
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

function LoadingSkeleton() {
  return (
    <div className="space-y-4 p-4">
      {[1, 2, 3, 4, 5].map((i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}

function InternalUsersTab() {
  const { toast } = useToast();

  const { data: profiles, isLoading: profilesLoading } = useQuery<UserProfile[]>({
    queryKey: ["/api/user-profiles"],
  });

  const { data: roles, isLoading: rolesLoading } = useQuery<Role[]>({
    queryKey: ["/api/roles"],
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

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!profiles || profiles.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>No internal users found</p>
        <p className="text-sm">Users will appear here when they log in</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 p-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-total-users">
              {profiles.length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Admins</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-admin-count">
              {profiles.filter((p) => p.role?.name === "admin" || p.role?.name === "director").length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Users</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-active-count">
              {profiles.filter((p) => p.isActive).length}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">With Limits</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="text-limit-count">
              {profiles.filter((p) => p.approvalLimit !== null).length}
            </div>
          </CardContent>
        </Card>
      </div>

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
            <InternalUserRow
              key={profile.userId}
              profile={profile}
              roles={roles || []}
              onUpdate={handleUpdate}
            />
          ))}
        </TableBody>
      </Table>
    </>
  );
}

function ClientPortalUsersTab() {
  const { data: portalUsers, isLoading } = useQuery<PortalUser[]>({
    queryKey: ["/api/portal-users"],
  });

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  const clientUsers = portalUsers?.filter(u => u.portalType === "client") || [];

  if (clientUsers.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <UserCircle className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>No client portal users found</p>
        <p className="text-sm">Client users are linked to jobs (one client per job)</p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Phone</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Last Login</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {clientUsers.map((user) => (
          <TableRow key={user.id} data-testid={`row-client-${user.id}`}>
            <TableCell className="font-medium">
              {[user.firstName, user.lastName].filter(Boolean).join(" ") || "—"}
            </TableCell>
            <TableCell>{user.email}</TableCell>
            <TableCell>{user.phone || "—"}</TableCell>
            <TableCell>
              <Badge variant={user.isActive ? "outline" : "secondary"}>
                {user.isActive ? "Active" : "Inactive"}
              </Badge>
            </TableCell>
            <TableCell className="text-muted-foreground text-sm">
              {user.lastLoginAt 
                ? formatDistanceToNow(new Date(user.lastLoginAt), { addSuffix: true })
                : "Never"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function VendorUsersTab() {
  const { data: vendorUsers, isLoading } = useQuery<VendorUser[]>({
    queryKey: ["/api/vendor-users"],
  });

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  if (!vendorUsers || vendorUsers.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <Building2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
        <p>No vendor users found</p>
        <p className="text-sm">Vendor users are created when granting job access to subcontractors</p>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Role</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Last Login</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {vendorUsers.map((user) => (
          <TableRow key={user.id} data-testid={`row-vendor-${user.id}`}>
            <TableCell className="font-medium">
              {[user.firstName, user.lastName].filter(Boolean).join(" ") || "—"}
            </TableCell>
            <TableCell>{user.email}</TableCell>
            <TableCell>
              <Badge variant="outline">{user.role}</Badge>
            </TableCell>
            <TableCell>
              <Badge variant={user.isActive ? "outline" : "secondary"}>
                {user.isActive ? "Active" : "Inactive"}
              </Badge>
            </TableCell>
            <TableCell className="text-muted-foreground text-sm">
              {user.lastLoginAt 
                ? formatDistanceToNow(new Date(user.lastLoginAt), { addSuffix: true })
                : "Never"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function UserManagementClient() {
  return (
    <Tabs defaultValue="internal" className="w-full">
      <TabsList className="w-full justify-start border-b rounded-none h-auto p-0 bg-transparent">
        <TabsTrigger 
          value="internal" 
          className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
          data-testid="tab-internal-users"
        >
          <Users className="w-4 h-4 mr-2" />
          Internal Users
        </TabsTrigger>
        <TabsTrigger 
          value="client" 
          className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
          data-testid="tab-client-users"
        >
          <UserCircle className="w-4 h-4 mr-2" />
          Client Portal Users
        </TabsTrigger>
        <TabsTrigger 
          value="vendor" 
          className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent"
          data-testid="tab-vendor-users"
        >
          <Building2 className="w-4 h-4 mr-2" />
          Vendor Users
        </TabsTrigger>
      </TabsList>
      
      <TabsContent value="internal" className="mt-0">
        <InternalUsersTab />
      </TabsContent>
      
      <TabsContent value="client" className="mt-0">
        <ClientPortalUsersTab />
      </TabsContent>
      
      <TabsContent value="vendor" className="mt-0">
        <VendorUsersTab />
      </TabsContent>
    </Tabs>
  );
}
