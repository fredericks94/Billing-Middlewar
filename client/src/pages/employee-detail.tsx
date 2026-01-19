import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { fadeInUp, tabContentVariant, staggerContainer, listItemVariant } from "@/lib/motion";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  DollarSign,
  Clock,
  Edit,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Shield,
  Calendar,
  Briefcase,
  HardHat,
  Building2,
  UserCog,
  Gift,
  AlertCircle,
  Wrench,
  ExternalLink,
  Key,
  Eye,
  EyeOff,
  Send,
  Lock,
  Wallet,
  ArrowUpRight,
  ArrowDownRight
} from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { Employee, EmployeeAllowance, AllowanceType, EmployeeStrike, JobDefect, TimeEntry, InsertEmployee, InsertEmployeeAllowance, InsertEmployeeStrike, EmployeeTransaction } from "@shared/schema";

const employeeFormSchema = z.object({
  firstName: z.string().min(1, "First name is required"),
  lastName: z.string().min(1, "Last name is required"),
  email: z.string().email("Invalid email").or(z.literal("")).optional(),
  phone: z.string().optional(),
  hourlyRate: z.coerce.number().min(0, "Hourly rate must be positive"),
  role: z.enum(["field_worker", "project_manager", "admin", "director"]),
  status: z.enum(["active", "inactive"]),
  employmentType: z.enum(["casual", "full_time", "part_time"]),
  leaveLoadingRate: z.coerce.number().min(0).max(100).optional(),
});

type EmployeeFormData = z.infer<typeof employeeFormSchema>;

const allowanceFormSchema = z.object({
  allowanceTypeId: z.coerce.number().min(1, "Please select an allowance type"),
  rate: z.coerce.number().min(0, "Rate must be positive"),
  rateType: z.enum(["hourly", "daily", "weekly", "per_shift", "per_km", "fixed"]),
});

type AllowanceFormData = z.infer<typeof allowanceFormSchema>;

const strikeFormSchema = z.object({
  description: z.string().min(1, "Description is required"),
  actionType: z.enum(["verbal_warning", "written_warning", "final_warning", "strike"]),
  incidentDate: z.string().min(1, "Incident date is required"),
  points: z.coerce.number().min(1).default(1),
  notes: z.string().optional(),
});

type StrikeFormData = z.infer<typeof strikeFormSchema>;

function getInitials(firstName: string, lastName: string): string {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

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

function getActionTypeBadgeVariant(actionType: string): "default" | "secondary" | "destructive" | "outline" {
  switch (actionType) {
    case "verbal_warning":
      return "secondary";
    case "written_warning":
      return "default";
    case "final_warning":
      return "destructive";
    case "strike":
      return "destructive";
    default:
      return "outline";
  }
}

function getActionTypeLabel(actionType: string): string {
  switch (actionType) {
    case "verbal_warning":
      return "Verbal Warning";
    case "written_warning":
      return "Written Warning";
    case "final_warning":
      return "Final Warning";
    case "strike":
      return "Strike";
    default:
      return actionType;
  }
}

function getSeverityBadgeVariant(severity: string): "default" | "secondary" | "destructive" | "outline" {
  switch (severity) {
    case "minor":
      return "outline";
    case "moderate":
      return "secondary";
    case "major":
      return "default";
    case "critical":
      return "destructive";
    default:
      return "outline";
  }
}

function getStatusBadgeVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "reported":
      return "outline";
    case "assigned":
    case "in_progress":
      return "default";
    case "fixed":
      return "secondary";
    case "verified":
    case "closed":
      return "secondary";
    default:
      return "outline";
  }
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function AccountTab({ employee }: { employee: Employee }) {
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [sendEmail, setSendEmail] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: passwordStatus, isLoading: passwordStatusLoading } = useQuery<{
    hasPassword: boolean;
    hasEmail: boolean;
    userId: string | null;
  }>({
    queryKey: ["/api/employees", employee.id, "has-password"],
  });

  const handleSetPassword = async () => {
    if (!password || password.length < 8) {
      toast({
        variant: "destructive",
        title: "Password too short",
        description: "Password must be at least 8 characters",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`/api/employees/${employee.id}/set-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password, sendEmail }),
      });

      const data = await response.json();

      if (response.ok) {
        toast({
          title: "Password set successfully",
          description: sendEmail 
            ? "Login details have been emailed to the employee" 
            : "Password has been set",
        });
        setPassword("");
        queryClient.invalidateQueries({ queryKey: ["/api/employees", employee.id, "has-password"] });
      } else {
        toast({
          variant: "destructive",
          title: "Failed to set password",
          description: data.error || "An error occurred",
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to set password. Please try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const generateRandomPassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    let result = "";
    for (let i = 0; i < 12; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setPassword(result);
    setShowPassword(true);
  };

  if (passwordStatusLoading) {
    return (
      <Card>
        <CardContent className="p-6">
          <Skeleton className="h-32 w-full" />
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            Login Credentials
          </CardTitle>
          <CardDescription>
            Manage login access for this employee
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center gap-4 p-4 rounded-lg bg-muted/50">
            <div className="flex-1">
              <div className="text-sm font-medium">Account Status</div>
              <div className="text-sm text-muted-foreground mt-1">
                {!passwordStatus?.hasEmail ? (
                  <div className="flex items-center gap-2 text-amber-600">
                    <AlertCircle className="h-4 w-4" />
                    No email address - add one to enable login
                  </div>
                ) : passwordStatus?.hasPassword ? (
                  <div className="flex items-center gap-2 text-green-600">
                    <CheckCircle2 className="h-4 w-4" />
                    Password is set - employee can log in
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-amber-600">
                    <AlertCircle className="h-4 w-4" />
                    No password set - employee cannot log in yet
                  </div>
                )}
              </div>
            </div>
          </div>

          {passwordStatus?.hasEmail && (
            <>
              <Separator />
              <div className="space-y-4">
                <div className="text-sm font-medium">
                  {passwordStatus?.hasPassword ? "Reset Password" : "Set Initial Password"}
                </div>
                <div className="flex gap-2">
                  <div className="flex-1 relative">
                    <Input
                      type={showPassword ? "text" : "password"}
                      placeholder="Enter password (min 8 characters)"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pr-10"
                      data-testid="input-employee-password"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3"
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={generateRandomPassword}
                    data-testid="button-generate-password"
                  >
                    Generate
                  </Button>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="sendEmail"
                    checked={sendEmail}
                    onCheckedChange={(checked) => setSendEmail(checked === true)}
                    data-testid="checkbox-send-email"
                  />
                  <label
                    htmlFor="sendEmail"
                    className="text-sm text-muted-foreground cursor-pointer"
                  >
                    Email login details to {employee.email}
                  </label>
                </div>

                <Button
                  onClick={handleSetPassword}
                  disabled={isSubmitting || !password || password.length < 8}
                  className="w-full sm:w-auto"
                  data-testid="button-set-password"
                >
                  {isSubmitting ? (
                    "Setting password..."
                  ) : (
                    <>
                      {sendEmail ? <Send className="h-4 w-4 mr-2" /> : <Key className="h-4 w-4 mr-2" />}
                      {passwordStatus?.hasPassword ? "Reset Password" : "Set Password"}
                      {sendEmail && " & Email"}
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function BalanceTab({ employee }: { employee: Employee }) {
  const { toast } = useToast();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [transactionType, setTransactionType] = useState<"charge" | "payment">("charge");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");

  const { data: transactions = [], isLoading } = useQuery<EmployeeTransaction[]>({
    queryKey: ["/api/employees", employee.id, "transactions"],
  });

  const addTransactionMutation = useMutation({
    mutationFn: async (data: { amount: number; description: string; transactionType: string }) => {
      const response = await fetch(`/api/employees/${employee.id}/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!response.ok) throw new Error("Failed to add transaction");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees", employee.id, "transactions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/employees", employee.id] });
      toast({ title: "Transaction added successfully" });
      setShowAddDialog(false);
      setAmount("");
      setDescription("");
    },
    onError: () => {
      toast({ title: "Failed to add transaction", variant: "destructive" });
    },
  });

  const handleAddTransaction = () => {
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast({ title: "Please enter a valid amount", variant: "destructive" });
      return;
    }
    if (!description.trim()) {
      toast({ title: "Please enter a description", variant: "destructive" });
      return;
    }
    const finalAmount = transactionType === "payment" ? -numAmount : numAmount;
    addTransactionMutation.mutate({
      amount: finalAmount,
      description: description.trim(),
      transactionType,
    });
  };

  const balance = employee.balance || 0;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Wallet className="h-5 w-5" />
                Balance Owed
              </CardTitle>
              <CardDescription>
                Track money this employee owes or is owed
              </CardDescription>
            </div>
            <Button onClick={() => setShowAddDialog(true)} data-testid="button-add-transaction">
              <Plus className="h-4 w-4 mr-2" />
              Add Transaction
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center p-6 rounded-lg bg-muted/50">
            <div className="text-center">
              <div className="text-sm text-muted-foreground mb-1">Current Balance</div>
              <div className={`text-4xl font-bold ${balance > 0 ? 'text-red-500' : balance < 0 ? 'text-green-500' : 'text-muted-foreground'}`} data-testid="text-employee-balance">
                {formatCurrency(Math.abs(balance))}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                {balance > 0 ? "Employee owes you" : balance < 0 ? "You owe employee" : "No balance"}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Transaction History</CardTitle>
          <CardDescription>All charges and payments for this employee</CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : transactions.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((transaction) => (
                  <TableRow key={transaction.id} data-testid={`row-transaction-${transaction.id}`}>
                    <TableCell className="text-muted-foreground">
                      {formatDate(transaction.createdAt)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={transaction.amount > 0 ? "destructive" : "secondary"} className="flex items-center gap-1 w-fit">
                        {transaction.amount > 0 ? (
                          <ArrowUpRight className="h-3 w-3" />
                        ) : (
                          <ArrowDownRight className="h-3 w-3" />
                        )}
                        {transaction.amount > 0 ? "Charge" : "Payment"}
                      </Badge>
                    </TableCell>
                    <TableCell>{transaction.description}</TableCell>
                    <TableCell className={`text-right font-medium ${transaction.amount > 0 ? 'text-red-500' : 'text-green-500'}`}>
                      {transaction.amount > 0 ? '+' : ''}{formatCurrency(transaction.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Wallet className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No transactions yet</p>
              <p className="text-sm">Add a transaction to track money owed</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Transaction</DialogTitle>
            <DialogDescription>
              Add a charge (employee owes you) or payment (employee paid back)
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Transaction Type</label>
              <Select value={transactionType} onValueChange={(v) => setTransactionType(v as "charge" | "payment")}>
                <SelectTrigger data-testid="select-transaction-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="charge">Charge (Employee owes you)</SelectItem>
                  <SelectItem value="payment">Payment (Employee paid back)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Amount ($)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                data-testid="input-transaction-amount"
              />
            </div>
            <div>
              <label className="text-sm font-medium mb-2 block">Description</label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Fuel for personal use, Loan repayment..."
                data-testid="input-transaction-description"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleAddTransaction}
              disabled={addTransactionMutation.isPending}
              data-testid="button-submit-transaction"
            >
              {addTransactionMutation.isPending ? "Adding..." : "Add Transaction"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const employeeId = parseInt(id || "0");
  const { toast } = useToast();
  
  const [activeTab, setActiveTab] = useState("basic");
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isAllowanceDialogOpen, setIsAllowanceDialogOpen] = useState(false);
  const [isStrikeDialogOpen, setIsStrikeDialogOpen] = useState(false);
  const [deletingAllowanceId, setDeletingAllowanceId] = useState<number | null>(null);

  const { data: employee, isLoading: employeeLoading } = useQuery<Employee>({
    queryKey: ["/api/employees", employeeId],
    enabled: employeeId > 0,
  });

  const { data: allowances, isLoading: allowancesLoading } = useQuery<EmployeeAllowance[]>({
    queryKey: ["/api/employees", employeeId, "allowances"],
    enabled: employeeId > 0,
  });

  const { data: allowanceTypes } = useQuery<AllowanceType[]>({
    queryKey: ["/api/allowance-types"],
  });

  const { data: strikes, isLoading: strikesLoading } = useQuery<EmployeeStrike[]>({
    queryKey: ["/api/employees", employeeId, "strikes"],
    enabled: employeeId > 0,
  });

  const { data: defects, isLoading: defectsLoading } = useQuery<JobDefect[]>({
    queryKey: ["/api/employees", employeeId, "defects"],
    enabled: employeeId > 0,
  });

  const { data: timeEntries } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries", { employeeId }],
    enabled: employeeId > 0,
  });

  const employeeForm = useForm<EmployeeFormData>({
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
    },
  });

  const watchedEmploymentType = employeeForm.watch("employmentType");

  const allowanceForm = useForm<AllowanceFormData>({
    resolver: zodResolver(allowanceFormSchema),
    defaultValues: {
      allowanceTypeId: 0,
      rate: 0,
      rateType: "hourly",
    },
  });

  const strikeForm = useForm<StrikeFormData>({
    resolver: zodResolver(strikeFormSchema),
    defaultValues: {
      description: "",
      actionType: "verbal_warning",
      incidentDate: new Date().toISOString().split("T")[0],
      points: 1,
      notes: "",
    },
  });

  const updateEmployeeMutation = useMutation({
    mutationFn: async (data: Partial<InsertEmployee>) => {
      const response = await apiRequest("PATCH", `/api/employees/${employeeId}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees", employeeId] });
      queryClient.invalidateQueries({ queryKey: ["/api/employees"] });
      setIsEditDialogOpen(false);
      toast({ title: "Employee updated", description: "Employee details have been saved." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update employee.", variant: "destructive" });
    },
  });

  const createAllowanceMutation = useMutation({
    mutationFn: async (data: InsertEmployeeAllowance) => {
      const response = await apiRequest("POST", `/api/employees/${employeeId}/allowances`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees", employeeId, "allowances"] });
      setIsAllowanceDialogOpen(false);
      allowanceForm.reset();
      toast({ title: "Allowance added", description: "New allowance has been added to the employee." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to add allowance.", variant: "destructive" });
    },
  });

  const deleteAllowanceMutation = useMutation({
    mutationFn: async (allowanceId: number) => {
      await apiRequest("DELETE", `/api/employee-allowances/${allowanceId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees", employeeId, "allowances"] });
      setDeletingAllowanceId(null);
      toast({ title: "Allowance removed", description: "Allowance has been removed from the employee." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to remove allowance.", variant: "destructive" });
    },
  });

  const createStrikeMutation = useMutation({
    mutationFn: async (data: InsertEmployeeStrike) => {
      const response = await apiRequest("POST", `/api/employees/${employeeId}/strikes`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees", employeeId, "strikes"] });
      setIsStrikeDialogOpen(false);
      strikeForm.reset();
      toast({ title: "Strike recorded", description: "Discipline record has been added." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to add strike.", variant: "destructive" });
    },
  });

  const handleOpenEditDialog = () => {
    if (employee) {
      employeeForm.reset({
        firstName: employee.firstName,
        lastName: employee.lastName,
        email: employee.email || "",
        phone: employee.phone || "",
        hourlyRate: employee.hourlyRate,
        role: employee.role as "field_worker" | "project_manager" | "admin" | "director",
        status: employee.status as "active" | "inactive",
        employmentType: (employee.employmentType || "full_time") as "casual" | "full_time" | "part_time",
        leaveLoadingRate: employee.leaveLoadingRate ?? 25,
      });
    }
    setIsEditDialogOpen(true);
  };

  const handleSubmitEmployee = (data: EmployeeFormData) => {
    updateEmployeeMutation.mutate({
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email || null,
      phone: data.phone || null,
      hourlyRate: data.hourlyRate,
      role: data.role,
      status: data.status,
      employmentType: data.employmentType,
      leaveLoadingRate: data.employmentType === "casual" ? data.leaveLoadingRate : null,
    });
  };

  const handleSubmitAllowance = (data: AllowanceFormData) => {
    createAllowanceMutation.mutate({
      employeeId,
      allowanceTypeId: data.allowanceTypeId,
      rate: data.rate,
      rateType: data.rateType,
    });
  };

  const handleSubmitStrike = (data: StrikeFormData) => {
    createStrikeMutation.mutate({
      employeeId,
      description: data.description,
      actionType: data.actionType,
      incidentDate: new Date(data.incidentDate),
      points: data.points,
      notes: data.notes || null,
    });
  };

  const totalStrikePoints = strikes?.reduce((sum, strike) => sum + (strike.points || 0), 0) || 0;

  const calculateWeeklyHours = (): number => {
    if (!timeEntries) return 0;
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay() + 1);
    startOfWeek.setHours(0, 0, 0, 0);
    
    return timeEntries
      .filter(entry => new Date(entry.clockIn) >= startOfWeek)
      .reduce((sum, entry) => sum + (entry.totalHours || 0), 0);
  };

  const calculateMonthlyHours = (): number => {
    if (!timeEntries) return 0;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    
    return timeEntries
      .filter(entry => new Date(entry.clockIn) >= startOfMonth)
      .reduce((sum, entry) => sum + (entry.totalHours || 0), 0);
  };

  if (employeeLoading) {
    return (
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <Skeleton className="h-8 w-32" />
        <Card>
          <CardHeader>
            <div className="flex items-center gap-4">
              <Skeleton className="h-16 w-16 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-48" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
          </CardHeader>
        </Card>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="p-6 max-w-5xl mx-auto">
        <Card>
          <CardContent className="py-12 text-center">
            <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h2 className="text-xl font-semibold mb-2">Employee Not Found</h2>
            <p className="text-muted-foreground mb-4">The employee you're looking for doesn't exist.</p>
            <Link href="/employees">
              <Button>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Back to Employees
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <motion.div
      className="p-6 max-w-5xl mx-auto space-y-6"
      initial="initial"
      animate="animate"
      variants={staggerContainer}
    >
      <motion.div variants={fadeInUp}>
        <Link href="/employees">
          <Button variant="ghost" size="sm" data-testid="button-back-employees">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Employees
          </Button>
        </Link>
      </motion.div>

      <motion.div variants={fadeInUp}>
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16">
                  <AvatarFallback className="bg-primary/10 text-primary text-xl font-semibold">
                    {getInitials(employee.firstName, employee.lastName)}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <h1 className="text-2xl font-semibold" data-testid="text-employee-name">
                    {employee.firstName} {employee.lastName}
                  </h1>
                  <div className="flex items-center gap-2 mt-1">
                    <Badge className={getRoleBadgeClass(employee.role)} data-testid="badge-employee-role">
                      {getRoleIcon(employee.role)}
                      <span className="ml-1">{getRoleLabel(employee.role)}</span>
                    </Badge>
                    <Badge variant={employee.status === "active" ? "default" : "secondary"} data-testid="badge-employee-status">
                      {employee.status === "active" ? (
                        <CheckCircle2 className="h-3 w-3 mr-1" />
                      ) : (
                        <XCircle className="h-3 w-3 mr-1" />
                      )}
                      {employee.status}
                    </Badge>
                    <Badge 
                      variant="outline" 
                      className={employee.employmentType === "casual" ? "border-orange-500 text-orange-600" : ""}
                      data-testid="badge-employment-type"
                    >
                      {employee.employmentType === "full_time" ? "Full Time" : 
                       employee.employmentType === "part_time" ? "Part Time" : 
                       employee.employmentType === "casual" ? "Casual" : "Full Time"}
                      {employee.employmentType === "casual" && employee.leaveLoadingRate && (
                        <span className="ml-1 text-xs opacity-75">+{employee.leaveLoadingRate}% LL</span>
                      )}
                    </Badge>
                  </div>
                </div>
              </div>
              <Button onClick={handleOpenEditDialog} data-testid="button-edit-employee">
                <Edit className="h-4 w-4 mr-2" />
                Edit Profile
              </Button>
            </div>
          </CardHeader>
        </Card>
      </motion.div>

      <motion.div variants={fadeInUp}>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="basic" data-testid="tab-basic-info">
              <User className="h-4 w-4 mr-2" />
              Basic Info
            </TabsTrigger>
            <TabsTrigger value="allowances" data-testid="tab-allowances">
              <Gift className="h-4 w-4 mr-2" />
              Allowances
            </TabsTrigger>
            <TabsTrigger value="strikes" data-testid="tab-strikes">
              <AlertTriangle className="h-4 w-4 mr-2" />
              Strikes
            </TabsTrigger>
            <TabsTrigger value="defects" data-testid="tab-defects">
              <Wrench className="h-4 w-4 mr-2" />
              Defects
            </TabsTrigger>
            <TabsTrigger value="account" data-testid="tab-account">
              <Key className="h-4 w-4 mr-2" />
              Account
            </TabsTrigger>
            <TabsTrigger value="balance" data-testid="tab-balance">
              <Wallet className="h-4 w-4 mr-2" />
              Balance
            </TabsTrigger>
          </TabsList>

          <AnimatePresence mode="wait">
            <TabsContent value="basic" className="mt-6">
              <motion.div
                key="basic"
                variants={tabContentVariant}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Contact Information</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center gap-3">
                        <Mail className="h-4 w-4 text-muted-foreground" />
                        <span data-testid="text-employee-email">{employee.email || "No email"}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Phone className="h-4 w-4 text-muted-foreground" />
                        <span data-testid="text-employee-phone">{employee.phone || "No phone"}</span>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">Employment Details</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="flex items-center gap-3">
                        <Briefcase className="h-4 w-4 text-muted-foreground" />
                        <span>Role: {getRoleLabel(employee.role)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <DollarSign className="h-4 w-4 text-muted-foreground" />
                        <span data-testid="text-employee-rate">Hourly Rate: {formatCurrency(employee.hourlyRate)}</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Calendar className="h-4 w-4 text-muted-foreground" />
                        <span>Hired: {formatDate(employee.createdAt)}</span>
                      </div>
                    </CardContent>
                  </Card>

                  <Card className="md:col-span-2">
                    <CardHeader>
                      <CardTitle className="text-base">Hours Summary</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-6">
                        <div className="text-center p-4 bg-muted/50 rounded-lg">
                          <Clock className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
                          <div className="text-2xl font-bold" data-testid="text-weekly-hours">
                            {calculateWeeklyHours().toFixed(1)}
                          </div>
                          <div className="text-sm text-muted-foreground">Hours This Week</div>
                        </div>
                        <div className="text-center p-4 bg-muted/50 rounded-lg">
                          <Clock className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
                          <div className="text-2xl font-bold" data-testid="text-monthly-hours">
                            {calculateMonthlyHours().toFixed(1)}
                          </div>
                          <div className="text-sm text-muted-foreground">Hours This Month</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </motion.div>
            </TabsContent>

            <TabsContent value="allowances" className="mt-6">
              <motion.div
                key="allowances"
                variants={tabContentVariant}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <CardTitle>Employee Allowances</CardTitle>
                        <CardDescription>Configure allowances for this employee</CardDescription>
                      </div>
                      <Button onClick={() => setIsAllowanceDialogOpen(true)} data-testid="button-add-allowance">
                        <Plus className="h-4 w-4 mr-2" />
                        Add Allowance
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {allowancesLoading ? (
                      <div className="space-y-2">
                        <Skeleton className="h-12 w-full" />
                        <Skeleton className="h-12 w-full" />
                      </div>
                    ) : allowances && allowances.length > 0 ? (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Allowance Type</TableHead>
                            <TableHead>Rate</TableHead>
                            <TableHead>Rate Type</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="w-16"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {allowances.map((allowance) => {
                            const allowanceType = allowanceTypes?.find(t => t.id === allowance.allowanceTypeId);
                            return (
                              <TableRow key={allowance.id} data-testid={`row-allowance-${allowance.id}`}>
                                <TableCell className="font-medium">
                                  {allowanceType?.name || `Type #${allowance.allowanceTypeId}`}
                                </TableCell>
                                <TableCell>{formatCurrency(allowance.rate)}</TableCell>
                                <TableCell className="capitalize">{allowance.rateType.replace("_", " ")}</TableCell>
                                <TableCell>
                                  <Badge variant={allowance.isActive ? "default" : "secondary"}>
                                    {allowance.isActive ? "Active" : "Inactive"}
                                  </Badge>
                                </TableCell>
                                <TableCell>
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => setDeletingAllowanceId(allowance.id)}
                                    data-testid={`button-delete-allowance-${allowance.id}`}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    ) : (
                      <div className="text-center py-8 text-muted-foreground">
                        <Gift className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>No allowances configured</p>
                        <p className="text-sm">Add allowances to track employee benefits</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            </TabsContent>

            <TabsContent value="strikes" className="mt-6">
              <motion.div
                key="strikes"
                variants={tabContentVariant}
                initial="initial"
                animate="animate"
                exit="exit"
                className="space-y-6"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <div className="text-3xl font-bold text-destructive" data-testid="text-total-points">
                          {totalStrikePoints}
                        </div>
                        <div className="text-sm text-muted-foreground">Total Points</div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <div className="text-3xl font-bold" data-testid="text-total-strikes">
                          {strikes?.length || 0}
                        </div>
                        <div className="text-sm text-muted-foreground">Total Records</div>
                      </div>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="pt-6">
                      <div className="text-center">
                        <div className="text-3xl font-bold text-amber-500" data-testid="text-unacknowledged">
                          {strikes?.filter(s => !s.acknowledged).length || 0}
                        </div>
                        <div className="text-sm text-muted-foreground">Unacknowledged</div>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <CardTitle>Discipline Records</CardTitle>
                        <CardDescription>Track warnings, strikes, and disciplinary actions</CardDescription>
                      </div>
                      <Button onClick={() => setIsStrikeDialogOpen(true)} data-testid="button-add-strike">
                        <Plus className="h-4 w-4 mr-2" />
                        Add Record
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    {strikesLoading ? (
                      <div className="space-y-2">
                        <Skeleton className="h-16 w-full" />
                        <Skeleton className="h-16 w-full" />
                      </div>
                    ) : strikes && strikes.length > 0 ? (
                      <div className="space-y-4">
                        {strikes.map((strike) => (
                          <div
                            key={strike.id}
                            className="flex items-start gap-4 p-4 border rounded-lg"
                            data-testid={`card-strike-${strike.id}`}
                          >
                            <div className="flex-shrink-0">
                              <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center">
                                <AlertTriangle className="h-5 w-5 text-destructive" />
                              </div>
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap mb-1">
                                <Badge variant={getActionTypeBadgeVariant(strike.actionType)}>
                                  {getActionTypeLabel(strike.actionType)}
                                </Badge>
                                <Badge variant="outline">{strike.points || 1} pts</Badge>
                                {strike.acknowledged ? (
                                  <Badge variant="secondary">
                                    <CheckCircle2 className="h-3 w-3 mr-1" />
                                    Acknowledged
                                  </Badge>
                                ) : (
                                  <Badge variant="outline" className="text-amber-600 border-amber-600">
                                    <AlertCircle className="h-3 w-3 mr-1" />
                                    Pending
                                  </Badge>
                                )}
                              </div>
                              <p className="text-sm font-medium" data-testid={`text-strike-desc-${strike.id}`}>
                                {strike.description}
                              </p>
                              <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                                <span>{formatDate(strike.incidentDate)}</span>
                                {strike.jobName && <span>Job: {strike.jobName}</span>}
                              </div>
                              {strike.notes && (
                                <p className="text-sm text-muted-foreground mt-2">{strike.notes}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-center py-8 text-muted-foreground">
                        <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>No discipline records</p>
                        <p className="text-sm">This employee has a clean record</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            </TabsContent>

            <TabsContent value="defects" className="mt-6">
              <motion.div
                key="defects"
                variants={tabContentVariant}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <Card>
                  <CardHeader>
                    <CardTitle>Attributed Defects</CardTitle>
                    <CardDescription>Defects where this employee is responsible</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {defectsLoading ? (
                      <div className="space-y-2">
                        <Skeleton className="h-16 w-full" />
                        <Skeleton className="h-16 w-full" />
                      </div>
                    ) : defects && defects.length > 0 ? (
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Title</TableHead>
                            <TableHead>Job</TableHead>
                            <TableHead>Severity</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead>Cost</TableHead>
                            <TableHead className="w-16"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {defects.map((defect) => (
                            <TableRow key={defect.id} data-testid={`row-defect-${defect.id}`}>
                              <TableCell className="font-medium" data-testid={`text-defect-title-${defect.id}`}>
                                {defect.title}
                              </TableCell>
                              <TableCell>{defect.jobName || "-"}</TableCell>
                              <TableCell>
                                <Badge variant={getSeverityBadgeVariant(defect.severity)}>
                                  {defect.severity}
                                </Badge>
                              </TableCell>
                              <TableCell>
                                <Badge variant={getStatusBadgeVariant(defect.status)}>
                                  {defect.status.replace("_", " ")}
                                </Badge>
                              </TableCell>
                              <TableCell>{formatCurrency(defect.totalCost)}</TableCell>
                              <TableCell>
                                <Link href={`/defects/${defect.id}`}>
                                  <Button size="icon" variant="ghost" data-testid={`button-view-defect-${defect.id}`}>
                                    <ExternalLink className="h-4 w-4" />
                                  </Button>
                                </Link>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <div className="text-center py-8 text-muted-foreground">
                        <CheckCircle2 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>No defects attributed</p>
                        <p className="text-sm">This employee has no linked defects</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </motion.div>
            </TabsContent>

            <TabsContent value="account" className="mt-6">
              <motion.div
                key="account"
                variants={tabContentVariant}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <AccountTab employee={employee} />
              </motion.div>
            </TabsContent>

            <TabsContent value="balance" className="mt-6">
              <motion.div
                key="balance"
                variants={tabContentVariant}
                initial="initial"
                animate="animate"
                exit="exit"
              >
                <BalanceTab employee={employee} />
              </motion.div>
            </TabsContent>
          </AnimatePresence>
        </Tabs>
      </motion.div>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Employee</DialogTitle>
            <DialogDescription>Update employee information</DialogDescription>
          </DialogHeader>
          <Form {...employeeForm}>
            <form onSubmit={employeeForm.handleSubmit(handleSubmitEmployee)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={employeeForm.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>First Name</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-first-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={employeeForm.control}
                  name="lastName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Last Name</FormLabel>
                      <FormControl>
                        <Input {...field} data-testid="input-last-name" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <FormField
                control={employeeForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} data-testid="input-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={employeeForm.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-phone" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={employeeForm.control}
                name="hourlyRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hourly Rate ($)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} data-testid="input-hourly-rate" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={employeeForm.control}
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
                          <SelectItem value="field_worker">Field Worker</SelectItem>
                          <SelectItem value="project_manager">Project Manager</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="director">Director</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={employeeForm.control}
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
                          <SelectItem value="active">Active</SelectItem>
                          <SelectItem value="inactive">Inactive</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={employeeForm.control}
                  name="employmentType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Employment Type</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-employment-type">
                            <SelectValue placeholder="Select employment type" />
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
                    control={employeeForm.control}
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
                          Typically 25% for casuals
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={updateEmployeeMutation.isPending} data-testid="button-save-employee">
                  {updateEmployeeMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isAllowanceDialogOpen} onOpenChange={setIsAllowanceDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Allowance</DialogTitle>
            <DialogDescription>Configure a new allowance for this employee</DialogDescription>
          </DialogHeader>
          <Form {...allowanceForm}>
            <form onSubmit={allowanceForm.handleSubmit(handleSubmitAllowance)} className="space-y-4">
              <FormField
                control={allowanceForm.control}
                name="allowanceTypeId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Allowance Type</FormLabel>
                    <Select 
                      onValueChange={(value) => {
                        field.onChange(value);
                        // Auto-fill rate and rateType from selected allowance type
                        const selectedType = allowanceTypes?.find(t => t.id.toString() === value);
                        if (selectedType) {
                          allowanceForm.setValue("rate", Number(selectedType.defaultRate) || 0);
                          // Use the defaultRateType from the allowance type
                          const validRateTypes = ["hourly", "daily", "weekly", "per_shift", "per_km", "fixed"] as const;
                          const rateType = validRateTypes.includes(selectedType.defaultRateType as any) 
                            ? selectedType.defaultRateType as typeof validRateTypes[number]
                            : "hourly";
                          allowanceForm.setValue("rateType", rateType);
                        }
                      }} 
                      value={field.value?.toString()}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-allowance-type">
                          <SelectValue placeholder="Select allowance type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {allowanceTypes?.map((type) => (
                          <SelectItem key={type.id} value={type.id.toString()}>
                            {type.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={allowanceForm.control}
                name="rate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rate ($)</FormLabel>
                    <FormControl>
                      <Input type="number" step="0.01" {...field} data-testid="input-allowance-rate" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={allowanceForm.control}
                name="rateType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Rate Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-rate-type">
                          <SelectValue placeholder="Select rate type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="hourly">Hourly</SelectItem>
                        <SelectItem value="daily">Daily</SelectItem>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="per_shift">Per Shift</SelectItem>
                        <SelectItem value="per_km">Per Kilometre</SelectItem>
                        <SelectItem value="fixed">Fixed Amount</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsAllowanceDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createAllowanceMutation.isPending} data-testid="button-save-allowance">
                  {createAllowanceMutation.isPending ? "Adding..." : "Add Allowance"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isStrikeDialogOpen} onOpenChange={setIsStrikeDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Discipline Record</DialogTitle>
            <DialogDescription>Record a warning or strike for this employee</DialogDescription>
          </DialogHeader>
          <Form {...strikeForm}>
            <form onSubmit={strikeForm.handleSubmit(handleSubmitStrike)} className="space-y-4">
              <FormField
                control={strikeForm.control}
                name="actionType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Action Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-action-type">
                          <SelectValue placeholder="Select action type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="verbal_warning">Verbal Warning</SelectItem>
                        <SelectItem value="written_warning">Written Warning</SelectItem>
                        <SelectItem value="final_warning">Final Warning</SelectItem>
                        <SelectItem value="strike">Strike</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={strikeForm.control}
                name="incidentDate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Incident Date</FormLabel>
                    <FormControl>
                      <Input type="date" {...field} data-testid="input-incident-date" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={strikeForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea {...field} placeholder="Describe the incident..." data-testid="input-strike-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={strikeForm.control}
                name="points"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Points</FormLabel>
                    <FormControl>
                      <Input type="number" min="1" {...field} data-testid="input-strike-points" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={strikeForm.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes (Optional)</FormLabel>
                    <FormControl>
                      <Textarea {...field} placeholder="Additional notes..." data-testid="input-strike-notes" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsStrikeDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createStrikeMutation.isPending} data-testid="button-save-strike">
                  {createStrikeMutation.isPending ? "Saving..." : "Add Record"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deletingAllowanceId !== null} onOpenChange={() => setDeletingAllowanceId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Allowance</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this allowance? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingAllowanceId && deleteAllowanceMutation.mutate(deletingAllowanceId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-allowance"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
