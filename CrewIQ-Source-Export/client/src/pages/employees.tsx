import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Checkbox } from "@/components/ui/checkbox";
import { Users, Plus, Search, Edit, Trash2, HardHat, Building2, UserCog, DollarSign, Phone, Mail, CheckCircle2, XCircle, Eye, Shield, Upload, Fuel, Send, Loader2, RefreshCw } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { Employee, InsertEmployee, EmployeeAllowance, AllowanceType } from "@shared/schema";
import { ImportWizard } from "@/components/import-wizard";

const employeeFormSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email").or(z.literal("")).optional(),
  phone: z.string().optional(),
  hourlyRate: z.coerce.number().min(0, "Hourly rate must be positive"),
  role: z.enum(["field_worker", "project_manager", "admin", "director"]),
  status: z.enum(["active", "inactive"]),
  employmentType: z.enum(["full_time", "part_time", "casual"]),
  leaveLoadingRate: z.coerce.number().min(0).max(100).optional(),
  hasFuelCard: z.boolean().optional(),
});

type EmployeeFormData = z.infer<typeof employeeFormSchema>;

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.3,
      ease: "easeOut",
    },
  },
};

function getRoleBadgeClass(role: string): string {
  switch (role) {
    case "director":
      return "jt-badge jt-badge-teal";
    case "admin":
      return "jt-badge jt-badge-teal";
    case "project_manager":
      return "jt-badge jt-badge-info";
    default:
      return "jt-badge jt-badge-warning";
  }
}

function getRoleIcon(role: string) {
  switch (role) {
    case "director":
      return <Shield className="h-3 w-3" />;
    case "admin":
      return <Shield className="h-3 w-3" />;
    case "project_manager":
      return <UserCog className="h-3 w-3" />;
    default:
      return <HardHat className="h-3 w-3" />;
  }
}

function getRoleLabel(role: string) {
  switch (role) {
    case "director":
      return "Director";
    case "admin":
      return "Admin";
    case "project_manager":
      return "Project Manager";
    default:
      return "Field Worker";
  }
}

function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

export default function EmployeesPage() {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [deletingEmployee, setDeletingEmployee] = useState<Employee | null>(null);
  const [showImportWizard, setShowImportWizard] = useState(false);

  const { data: employees, isLoading } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  // Fetch all employee allowances and allowance types for display
  const { data: allEmployeeAllowances } = useQuery<EmployeeAllowance[]>({
    queryKey: ["/api/employee-allowances"],
  });

  const { data: allowanceTypes } = useQuery<AllowanceType[]>({
    queryKey: ["/api/allowance-types"],
  });

  // Helper to get allowances for a specific employee with type info
  const getEmployeeAllowancesWithInfo = (employeeId: number) => {
    if (!allEmployeeAllowances || !allowanceTypes) return [];
    return allEmployeeAllowances
      .filter(a => a.employeeId === employeeId && a.isActive)
      .map(a => {
        const type = allowanceTypes.find(t => t.id === a.allowanceTypeId);
        return {
          ...a,
          name: type?.name || 'Unknown',
          code: type?.code || '',
        };
      });
  };

  // Calculate combined hourly allowances total
  const getHourlyAllowancesTotal = (employeeId: number) => {
    const allowances = getEmployeeAllowancesWithInfo(employeeId);
    return allowances
      .filter(a => a.rateType === 'hourly')
      .reduce((sum, a) => sum + (a.rate || 0), 0);
  };

  // Get non-hourly allowances
  const getNonHourlyAllowances = (employeeId: number) => {
    const allowances = getEmployeeAllowancesWithInfo(employeeId);
    return allowances.filter(a => a.rateType !== 'hourly');
  };

  const form = useForm<EmployeeFormData>({
    resolver: zodResolver(employeeFormSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      hourlyRate: 0,
      role: "field_worker",
      status: "active",
      employmentType: "full_time",
      leaveLoadingRate: 25,
      hasFuelCard: false,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertEmployee) => {
      const response = await apiRequest("POST", "/api/employees", data);
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      setIsDialogOpen(false);
      form.reset();
      
      // Check if user account was created
      const meta = data._meta;
      if (meta?.userCreated) {
        const description = meta.tempPassword 
          ? `Employee added with login account. Welcome email sent.\n\nTemporary password: ${meta.tempPassword}`
          : meta.emailSent 
            ? "Employee added with login account. Welcome email sent with login credentials."
            : "Employee added and linked to existing user account.";
        
        toast({
          title: "Employee created with login access",
          description,
          duration: meta.tempPassword ? 15000 : 5000,
        });
      } else {
        toast({
          title: "Employee created",
          description: data.email 
            ? "Employee added. Login account will be created once email is verified."
            : "Employee added without login access (no email provided).",
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create employee.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertEmployee> }) => {
      const response = await apiRequest("PATCH", `/api/employees/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      setIsDialogOpen(false);
      setEditingEmployee(null);
      form.reset();
      toast({
        title: "Employee updated",
        description: "Employee has been updated successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update employee.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/employees/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      setDeletingEmployee(null);
      toast({
        title: "Employee deleted",
        description: "Employee has been removed successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete employee.",
        variant: "destructive",
      });
    },
  });

  const [invitingEmployeeId, setInvitingEmployeeId] = useState<number | null>(null);

  const inviteMutation = useMutation({
    mutationFn: async (employeeId: number) => {
      setInvitingEmployeeId(employeeId);
      const response = await apiRequest("POST", `/api/employees/${employeeId}/invite`);
      return response.json();
    },
    onSuccess: (data) => {
      setInvitingEmployeeId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      
      // Update the editing employee's userId so the UI shows "Linked"
      if (editingEmployee && invitingEmployeeId === editingEmployee.id) {
        setEditingEmployee({ ...editingEmployee, userId: "linked" });
      }
      
      // Show success with temp password if provided (dev mode)
      const description = data.tempPassword 
        ? `${data.message}\n\nTemporary password: ${data.tempPassword}`
        : data.message || "Employee has been invited to the app.";
      
      toast({
        title: "User account created",
        description,
        duration: 10000, // Show longer so user can copy password
      });
    },
    onError: (error: Error) => {
      setInvitingEmployeeId(null);
      console.error("Invite error:", error);
      toast({
        title: "Error",
        description: error.message || "Failed to create user account.",
        variant: "destructive",
      });
    },
  });

  const [isFixingLinks, setIsFixingLinks] = useState(false);
  
  const fixUserLinksMutation = useMutation({
    mutationFn: async () => {
      setIsFixingLinks(true);
      const response = await apiRequest("POST", `/api/employees/fix-user-links`);
      return response.json();
    },
    onSuccess: (data) => {
      setIsFixingLinks(false);
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      toast({
        title: "User accounts fixed",
        description: data.message || "All employees now have user accounts.",
        duration: 8000,
      });
    },
    onError: (error: Error) => {
      setIsFixingLinks(false);
      toast({
        title: "Error",
        description: error.message || "Failed to fix user accounts.",
        variant: "destructive",
      });
    },
  });

  const handleOpenDialog = (employee?: Employee) => {
    if (employee) {
      setEditingEmployee(employee);
      form.reset({
        firstName: employee.firstName,
        lastName: employee.lastName,
        email: employee.email || "",
        phone: employee.phone || "",
        hourlyRate: employee.hourlyRate,
        role: employee.role as "field_worker" | "project_manager" | "admin" | "director",
        status: employee.status as "active" | "inactive",
        employmentType: (employee.employmentType as "full_time" | "part_time" | "casual") || "full_time",
        leaveLoadingRate: employee.leaveLoadingRate ?? 25,
        hasFuelCard: employee.hasFuelCard ?? false,
      });
    } else {
      setEditingEmployee(null);
      form.reset({
        firstName: "",
        lastName: "",
        email: "",
        phone: "",
        hourlyRate: 0,
        role: "field_worker",
        status: "active",
        employmentType: "full_time",
        leaveLoadingRate: 25,
        hasFuelCard: false,
      });
    }
    setIsDialogOpen(true);
  };

  const watchedEmploymentType = form.watch("employmentType");

  const handleSubmit = (data: EmployeeFormData) => {
    const payload: InsertEmployee = {
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email || null,
      phone: data.phone || null,
      hourlyRate: data.hourlyRate,
      role: data.role,
      status: data.status,
      employmentType: data.employmentType,
      leaveLoadingRate: data.employmentType === "casual" ? data.leaveLoadingRate : null,
      hasFuelCard: data.hasFuelCard ?? false,
    };

    if (editingEmployee) {
      updateMutation.mutate({ id: editingEmployee.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const filteredEmployees = employees?.filter((emp) => {
    const fullName = `${emp.firstName} ${emp.lastName}`.toLowerCase();
    return fullName.includes(searchQuery.toLowerCase());
  });

  const activeCount = employees?.filter((e) => e.status === "active").length || 0;
  const fieldCount = employees?.filter((e) => e.role === "field_worker").length || 0;
  const managerCount = employees?.filter((e) => e.role === "project_manager").length || 0;
  const employeesNeedingAccounts = employees?.filter((e) => e.email && !e.userId).length || 0;

  return (
    <div className="jt-page gradient-mesh min-h-full">
      <div className="jt-page-header">
        <div>
          <h1 className="jt-page-title" data-testid="text-page-title">Employees</h1>
          <p className="text-sm text-muted-foreground">Manage your team members for time tracking</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {employeesNeedingAccounts > 0 && (
            <Button 
              variant="outline"
              onClick={() => fixUserLinksMutation.mutate()}
              disabled={isFixingLinks}
              className="border-amber-500 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950"
              data-testid="button-fix-user-links"
            >
              {isFixingLinks ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Shield className="h-4 w-4 mr-2" />
              )}
              Fix {employeesNeedingAccounts} Account{employeesNeedingAccounts > 1 ? 's' : ''}
            </Button>
          )}
          <Button 
            variant="outline" 
            onClick={() => setShowImportWizard(true)} 
            data-testid="button-import-employees"
          >
            <Upload className="h-4 w-4 mr-2" />
            Import with AI
          </Button>
          <Button onClick={() => handleOpenDialog()} className="neon-glow" data-testid="button-add-employee">
            <Plus className="h-4 w-4 mr-2" />
            Add Employee
          </Button>
        </div>
      </div>

      <div className="jt-page-content p-6 space-y-6">
        <motion.div 
          className="grid grid-cols-1 md:grid-cols-4 gap-4"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <motion.div variants={itemVariants}>
            <Card className="premium-card hover:neon-border">
              <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Employees</CardTitle>
                <div className="icon-gradient-primary h-8 w-8 rounded-md flex items-center justify-center">
                  <Users className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="kpi-value" data-testid="text-total-employees">
                  {isLoading ? <Skeleton className="h-8 w-12" /> : employees?.length || 0}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="premium-card hover:neon-border">
              <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Active</CardTitle>
                <div className="icon-gradient-success h-8 w-8 rounded-md flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="kpi-value" data-testid="text-active-employees">
                  {isLoading ? <Skeleton className="h-8 w-12" /> : activeCount}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="premium-card hover:neon-border">
              <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Field Workers</CardTitle>
                <div className="icon-gradient-warning h-8 w-8 rounded-md flex items-center justify-center">
                  <HardHat className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="kpi-value" data-testid="text-field-employees">
                  {isLoading ? <Skeleton className="h-8 w-12" /> : fieldCount}
                </div>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={itemVariants}>
            <Card className="premium-card hover:neon-border">
              <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Managers</CardTitle>
                <div className="icon-gradient-accent h-8 w-8 rounded-md flex items-center justify-center">
                  <UserCog className="h-4 w-4" />
                </div>
              </CardHeader>
              <CardContent>
                <div className="kpi-value" data-testid="text-manager-count">
                  {isLoading ? <Skeleton className="h-8 w-12" /> : managerCount}
                </div>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.3 }}
        >
          <Card className="premium-card">
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="jt-section-header">Team Directory</span>
                  <CardTitle className="mt-1">Team Members</CardTitle>
                  <CardDescription>View and manage all employees</CardDescription>
                </div>
                <div className="glass-panel rounded-md p-1">
                  <div className="relative w-full sm:w-64">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      placeholder="Search employees..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 border-0 bg-transparent focus-visible:ring-1"
                      data-testid="input-search-employees"
                    />
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : filteredEmployees && filteredEmployees.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Employee</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Hourly Rate</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="w-24">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <motion.tbody
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                    className="[&_tr:last-child]:border-0"
                  >
                    {filteredEmployees.map((employee, index) => (
                      <motion.tr
                        key={employee.id}
                        variants={itemVariants}
                        className="cursor-pointer border-b border-border/50 transition-all duration-200 hover:bg-muted/30 hover:shadow-[0_0_20px_rgba(0,217,165,0.1)]"
                        data-testid={`row-employee-${employee.id}`}
                        onClick={() => setLocation(`/employees/${employee.id}`)}
                        >
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Avatar className={employee.status === "active" 
                                ? "ring-2 ring-primary/40 shadow-[0_0_12px_rgba(0,217,165,0.3)]" 
                                : "opacity-60 ring-1 ring-muted"
                              }>
                                <AvatarFallback className={employee.status === "active" 
                                  ? "bg-primary/10 text-primary font-medium" 
                                  : "bg-muted text-muted-foreground"
                                }>
                                  {getInitials(employee.firstName, employee.lastName)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="font-medium" data-testid={`text-employee-name-${employee.id}`}>
                                {employee.firstName} {employee.lastName}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1 text-sm text-muted-foreground">
                              {employee.email && (
                                <div className="flex items-center gap-1">
                                  <Mail className="h-3 w-3" />
                                  <span data-testid={`text-employee-email-${employee.id}`}>{employee.email}</span>
                                </div>
                              )}
                              {employee.phone && (
                                <div className="flex items-center gap-1">
                                  <Phone className="h-3 w-3" />
                                  <span data-testid={`text-employee-phone-${employee.id}`}>{employee.phone}</span>
                                </div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-col gap-1" data-testid={`text-employee-rate-${employee.id}`}>
                              {(() => {
                                const hourlyAllowancesTotal = getHourlyAllowancesTotal(employee.id);
                                const hourlyAllowances = getEmployeeAllowancesWithInfo(employee.id).filter(a => a.rateType === 'hourly');
                                const nonHourlyAllowances = getNonHourlyAllowances(employee.id);
                                const baseRate = employee.hourlyRate;
                                const loadedRate = employee.employmentType === "casual" && employee.leaveLoadingRate 
                                  ? baseRate * (1 + (employee.leaveLoadingRate / 100))
                                  : baseRate;
                                const totalHourlyRate = loadedRate + hourlyAllowancesTotal;

                                return (
                                  <>
                                    <div className="flex items-center gap-1 kpi-value text-lg">
                                      <DollarSign className="h-4 w-4 text-muted-foreground" />
                                      {totalHourlyRate.toFixed(2)}
                                      <span className="text-xs text-muted-foreground font-normal">/hr</span>
                                    </div>
                                    
                                    {(employee.employmentType === "casual" && employee.leaveLoadingRate) || hourlyAllowances.length > 0 ? (
                                      <div className="text-xs text-muted-foreground space-y-0.5">
                                        <div>${baseRate.toFixed(2)}{employee.employmentType === "casual" && employee.leaveLoadingRate ? ` + ${employee.leaveLoadingRate}% loading` : ''}</div>
                                        {hourlyAllowances.map(a => (
                                          <div key={a.id} className="text-emerald-600 dark:text-emerald-400">
                                            + ${a.rate.toFixed(2)}/hr {a.name}
                                          </div>
                                        ))}
                                      </div>
                                    ) : null}
                                    
                                    {nonHourlyAllowances.length > 0 && (
                                      <div className="text-xs text-muted-foreground border-t border-border/50 pt-1 mt-1 space-y-0.5">
                                        {nonHourlyAllowances.map(a => (
                                          <div key={a.id} className="text-blue-600 dark:text-blue-400">
                                            ${a.rate.toFixed(2)}/{a.rateType === 'daily' ? 'day' : a.rateType === 'weekly' ? 'week' : 'shift'} {a.name}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </>
                                );
                              })()}
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className={getRoleBadgeClass(employee.role)} data-testid={`badge-employee-role-${employee.id}`}>
                              <span className="flex items-center gap-1">
                                {getRoleIcon(employee.role)}
                                {getRoleLabel(employee.role)}
                              </span>
                            </span>
                          </TableCell>
                          <TableCell>
                            {employee.status === "active" ? (
                              <span className="jt-badge jt-badge-success" data-testid={`badge-employee-status-${employee.id}`}>
                                <span className="flex items-center gap-1">
                                  <CheckCircle2 className="h-3 w-3" />
                                  Active
                                </span>
                              </span>
                            ) : (
                              <span className="jt-badge jt-badge-neutral" data-testid={`badge-employee-status-${employee.id}`}>
                                <span className="flex items-center gap-1">
                                  <XCircle className="h-3 w-3" />
                                  Inactive
                                </span>
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center gap-1">
                              {employee.email && !employee.userId && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        inviteMutation.mutate(employee.id);
                                      }}
                                      disabled={invitingEmployeeId === employee.id}
                                      data-testid={`button-invite-employee-${employee.id}`}
                                    >
                                      {invitingEmployeeId === employee.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        <Send className="h-4 w-4 text-primary" />
                                      )}
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Invite to App</TooltipContent>
                                </Tooltip>
                              )}
                              {employee.email && employee.userId && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <Button
                                      size="icon"
                                      variant="ghost"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        inviteMutation.mutate(employee.id);
                                      }}
                                      disabled={invitingEmployeeId === employee.id}
                                      data-testid={`button-reinvite-employee-${employee.id}`}
                                    >
                                      {invitingEmployeeId === employee.id ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                      ) : (
                                        <RefreshCw className="h-4 w-4 text-muted-foreground" />
                                      )}
                                    </Button>
                                  </TooltipTrigger>
                                  <TooltipContent>Reset Password</TooltipContent>
                                </Tooltip>
                              )}
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenDialog(employee);
                                }}
                                data-testid={`button-edit-employee-${employee.id}`}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeletingEmployee(employee);
                                }}
                                data-testid={`button-delete-employee-${employee.id}`}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </TableCell>
                      </motion.tr>
                    ))}
                  </motion.tbody>
                </Table>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <div className="icon-gradient-muted h-16 w-16 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Users className="h-8 w-8" />
                  </div>
                  {searchQuery ? (
                    <>
                      <p className="font-medium">No employees found matching "{searchQuery}"</p>
                      <Button variant="ghost" onClick={() => setSearchQuery("")} className="mt-2" data-testid="button-clear-search">
                        Clear search
                      </Button>
                    </>
                  ) : (
                    <>
                      <p className="font-medium">No employees yet</p>
                      <p className="text-sm mt-1">Add your first employee to get started</p>
                      <Button onClick={() => handleOpenDialog()} className="mt-4 neon-glow" data-testid="button-add-first-employee">
                        <Plus className="h-4 w-4 mr-2" />
                        Add Employee
                      </Button>
                    </>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {editingEmployee ? (
                <>
                  <Edit className="h-5 w-5 text-primary" />
                  Edit Employee
                </>
              ) : (
                <>
                  <Plus className="h-5 w-5 text-primary" />
                  Add Employee
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              {editingEmployee
                ? "Update employee information"
                : "Add a new team member for time tracking"}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>First Name</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="John" data-testid="input-first-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Last Name</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder="Smith" data-testid="input-last-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input type="email" {...field} placeholder="john@example.com" className="pl-9" data-testid="input-email" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input {...field} placeholder="0400 000 000" className="pl-9" data-testid="input-phone" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="hourlyRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hourly Rate</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <DollarSign className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input type="number" step="0.01" min="0" {...field} placeholder="45.00" className="pl-9" data-testid="input-hourly-rate" />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="role"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Role</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-role">
                            <SelectValue placeholder="Select role" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="field_worker">
                            <span className="flex items-center gap-2">
                              <HardHat className="h-4 w-4" />
                              Field Worker
                            </span>
                          </SelectItem>
                          <SelectItem value="project_manager">
                            <span className="flex items-center gap-2">
                              <UserCog className="h-4 w-4" />
                              Project Manager
                            </span>
                          </SelectItem>
                          <SelectItem value="admin">
                            <span className="flex items-center gap-2">
                              <Shield className="h-4 w-4" />
                              Admin
                            </span>
                          </SelectItem>
                          <SelectItem value="director">
                            <span className="flex items-center gap-2">
                              <Shield className="h-4 w-4" />
                              Director
                            </span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="status"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Status</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-status">
                            <SelectValue placeholder="Select status" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="active">
                            <span className="flex items-center gap-2">
                              <CheckCircle2 className="h-4 w-4 text-success" />
                              Active
                            </span>
                          </SelectItem>
                          <SelectItem value="inactive">
                            <span className="flex items-center gap-2">
                              <XCircle className="h-4 w-4 text-muted-foreground" />
                              Inactive
                            </span>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="employmentType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Employment Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-employment-type">
                            <SelectValue placeholder="Select type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="full_time">Full Time</SelectItem>
                          <SelectItem value="part_time">Part Time</SelectItem>
                          <SelectItem value="casual">Casual</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {watchedEmploymentType === "casual" && (
                  <FormField
                    control={form.control}
                    name="leaveLoadingRate"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Leave Loading (%)</FormLabel>
                        <FormControl>
                          <Input 
                            type="number" 
                            step="0.1" 
                            min="0" 
                            max="100"
                            placeholder="25"
                            {...field} 
                            data-testid="input-leave-loading" 
                          />
                        </FormControl>
                        <FormDescription className="text-xs">
                          Added to hourly rate
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>

              <FormField
                control={form.control}
                name="hasFuelCard"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-start space-x-3 space-y-0 rounded-md border p-4">
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="checkbox-fuel-card"
                      />
                    </FormControl>
                    <div className="space-y-1 leading-none">
                      <FormLabel className="flex items-center gap-2">
                        <Fuel className="h-4 w-4 text-muted-foreground" />
                        Has Fuel Card
                      </FormLabel>
                      <FormDescription className="text-xs">
                        Employee has a company fuel card assigned
                      </FormDescription>
                    </div>
                  </FormItem>
                )}
              />

              {/* Create User Account button - show when editing employee with email but no linked user */}
              {editingEmployee && editingEmployee.email && !editingEmployee.userId && (
                <div className="rounded-md border border-primary/30 bg-primary/5 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-sm font-medium">No Login Account</p>
                      <p className="text-xs text-muted-foreground">
                        This employee doesn't have a login account yet. Create one to allow them to access the system.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="default"
                      size="sm"
                      disabled={inviteMutation.isPending && invitingEmployeeId === editingEmployee.id}
                      onClick={() => {
                        inviteMutation.mutate(editingEmployee.id);
                      }}
                      data-testid="button-create-user-account"
                    >
                      {inviteMutation.isPending && invitingEmployeeId === editingEmployee.id ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          Creating...
                        </>
                      ) : (
                        <>
                          <Users className="h-4 w-4 mr-2" />
                          Create Account
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )}

              {/* Show linked user status */}
              {editingEmployee && editingEmployee.userId && (
                <div className="rounded-md border border-success/30 bg-success/5 p-4">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-success" />
                    <p className="text-sm font-medium text-success">Login Account Linked</p>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    This employee has a linked user account and can log in to the system.
                  </p>
                </div>
              )}

              <DialogFooter className="gap-2 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  className="neon-glow"
                  data-testid="button-submit"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Saving..."
                    : editingEmployee
                    ? "Update Employee"
                    : "Add Employee"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingEmployee} onOpenChange={() => setDeletingEmployee(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              Delete Employee
            </AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {deletingEmployee?.firstName} {deletingEmployee?.lastName}?
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingEmployee && deleteMutation.mutate(deletingEmployee.id)}
              className="bg-destructive text-destructive-foreground"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {showImportWizard && (
        <ImportWizard
          entityType="employees"
          onClose={() => setShowImportWizard(false)}
          onSuccess={() => {
            setShowImportWizard(false);
            queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
          }}
        />
      )}
    </div>
  );
}
