import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Users, Plus, Search, Edit, Trash2, HardHat, Building2, UserCog, DollarSign, Phone, Mail, CheckCircle2, XCircle, Eye, Shield } from "lucide-react";
import type { Employee, InsertEmployee } from "@shared/schema";

const employeeFormSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email").or(z.literal("")).optional(),
  phone: z.string().optional(),
  hourlyRate: z.coerce.number().min(0, "Hourly rate must be positive"),
  role: z.enum(["field_worker", "project_manager", "admin", "director"]),
  status: z.enum(["active", "inactive"]),
});

type EmployeeFormData = z.infer<typeof employeeFormSchema>;

function getRoleBadgeClass(role: string): string {
  switch (role) {
    case "director":
      return "badge-gradient-success";
    case "admin":
      return "badge-gradient-success";
    case "project_manager":
      return "badge-gradient-primary";
    default:
      return "badge-gradient-warning";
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

  const { data: employees, isLoading } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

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
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: InsertEmployee) => {
      const response = await apiRequest("POST", "/api/employees", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Employee created",
        description: "New employee has been added successfully.",
      });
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
      });
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: EmployeeFormData) => {
    const payload: InsertEmployee = {
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email || null,
      phone: data.phone || null,
      hourlyRate: data.hourlyRate,
      role: data.role,
      status: data.status,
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
  const fieldCount = employees?.filter((e) => e.role === "field").length || 0;
  const managerCount = employees?.filter((e) => e.role === "manager").length || 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Employees</h1>
          <p className="text-muted-foreground">Manage your team members for time tracking</p>
        </div>
        <Button onClick={() => handleOpenDialog()} data-testid="button-add-employee">
          <Plus className="h-4 w-4 mr-2" />
          Add Employee
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="card-lift stat-card stat-card-primary">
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

        <Card className="card-lift stat-card stat-card-success">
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

        <Card className="card-lift stat-card stat-card-warning">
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

        <Card className="card-lift stat-card stat-card-accent">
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
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <CardTitle>Team Members</CardTitle>
              <CardDescription>View and manage all employees</CardDescription>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search employees..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-employees"
              />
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
              <TableBody>
                {filteredEmployees.map((employee) => (
                  <TableRow
                    key={employee.id}
                    className="cursor-pointer hover-elevate"
                    data-testid={`row-employee-${employee.id}`}
                    onClick={() => setLocation(`/employees/${employee.id}`)}
                  >
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar className={employee.status === "active" ? "ring-2 ring-success/30" : "opacity-60"}>
                          <AvatarFallback className={employee.status === "active" ? "gradient-success-subtle text-success" : "bg-muted text-muted-foreground"}>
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
                      <div className="flex items-center gap-1 kpi-value text-lg" data-testid={`text-employee-rate-${employee.id}`}>
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                        {employee.hourlyRate.toFixed(2)}
                        <span className="text-xs text-muted-foreground font-normal">/hr</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge className={`${getRoleBadgeClass(employee.role)} no-default-hover-elevate no-default-active-elevate`} data-testid={`badge-employee-role-${employee.id}`}>
                        <span className="flex items-center gap-1">
                          {getRoleIcon(employee.role)}
                          {getRoleLabel(employee.role)}
                        </span>
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {employee.status === "active" ? (
                        <Badge className="badge-gradient-success no-default-hover-elevate no-default-active-elevate" data-testid={`badge-employee-status-${employee.id}`}>
                          <span className="flex items-center gap-1">
                            <CheckCircle2 className="h-3 w-3" />
                            Active
                          </span>
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="opacity-60" data-testid={`badge-employee-status-${employee.id}`}>
                          <span className="flex items-center gap-1">
                            <XCircle className="h-3 w-3" />
                            Inactive
                          </span>
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1">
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
                  </TableRow>
                ))}
              </TableBody>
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
                  <Button onClick={() => handleOpenDialog()} className="mt-4" data-testid="button-add-first-employee">
                    <Plus className="h-4 w-4 mr-2" />
                    Add Employee
                  </Button>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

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
    </div>
  );
}
