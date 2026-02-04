import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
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
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Calculator, 
  Plus, 
  Pencil, 
  Trash2, 
  DollarSign,
  Users,
  Building2,
  Car,
  Wrench,
  Shield,
  FileText,
  Percent,
  Clock,
  TrendingUp,
  Settings,
  Target,
  ArrowLeft
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { getEffectiveHourlyRate } from "@/lib/utils";
import type { BusinessCostingSettings, OverheadItem, InsertOverheadItem, Employee, EmployeeAllowance, LaborRate } from "@shared/schema";
import { Checkbox } from "@/components/ui/checkbox";

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
};

const formatPercent = (value: number) => {
  return `${value.toFixed(1)}%`;
};

const overheadFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  category: z.enum(["premises", "vehicles", "equipment", "insurance", "admin", "other"]),
  amount: z.coerce.number().min(0, "Amount must be positive"),
  frequency: z.enum(["monthly", "quarterly", "annually"]),
  notes: z.string().optional(),
});

type OverheadFormData = z.infer<typeof overheadFormSchema>;

const laborRateFormSchema = z.object({
  laborType: z.string().min(1, "Labor type is required"),
  description: z.string().optional(),
  hourlyRate: z.coerce.number().min(0, "Rate must be positive"),
  costGroupPath: z.string().optional(),
  costCode: z.string().optional(),
  isDefault: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

type LaborRateFormData = z.infer<typeof laborRateFormSchema>;

function getCategoryIcon(category: string) {
  switch (category) {
    case "premises": return <Building2 className="h-4 w-4" />;
    case "vehicles": return <Car className="h-4 w-4" />;
    case "equipment": return <Wrench className="h-4 w-4" />;
    case "insurance": return <Shield className="h-4 w-4" />;
    case "admin": return <FileText className="h-4 w-4" />;
    default: return <DollarSign className="h-4 w-4" />;
  }
}

function getCategoryLabel(category: string) {
  const labels: Record<string, string> = {
    premises: "Premises",
    vehicles: "Vehicles",
    equipment: "Equipment",
    insurance: "Insurance",
    admin: "Admin",
    other: "Other",
  };
  return labels[category] || category;
}

function getCategoryBadgeClass(category: string) {
  switch (category) {
    case "premises": return "badge-gradient-primary";
    case "vehicles": return "badge-gradient-accent";
    case "equipment": return "badge-gradient-warning";
    case "insurance": return "badge-gradient-success";
    case "admin": return "badge-gradient-muted";
    default: return "badge-gradient-muted";
  }
}

function calculateAnnualAmount(amount: number, frequency: string): number {
  switch (frequency) {
    case "monthly": return amount * 12;
    case "quarterly": return amount * 4;
    case "annually": return amount;
    default: return amount * 12;
  }
}

export default function CostingPage() {
  const { toast } = useToast();
  const [isOverheadDialogOpen, setIsOverheadDialogOpen] = useState(false);
  const [editingOverhead, setEditingOverhead] = useState<OverheadItem | null>(null);
  const [deletingOverhead, setDeletingOverhead] = useState<OverheadItem | null>(null);
  const [isLaborRateDialogOpen, setIsLaborRateDialogOpen] = useState(false);
  const [editingLaborRate, setEditingLaborRate] = useState<LaborRate | null>(null);
  const [deletingLaborRate, setDeletingLaborRate] = useState<LaborRate | null>(null);
  const [activeTab, setActiveTab] = useState("calculator");

  const { data: settings, isLoading: settingsLoading } = useQuery<BusinessCostingSettings>({
    queryKey: ["/api/costing/settings"],
  });

  const { data: overheads, isLoading: overheadsLoading } = useQuery<OverheadItem[]>({
    queryKey: ["/api/costing/overheads"],
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const { data: employeeAllowances } = useQuery<EmployeeAllowance[]>({
    queryKey: ["/api/employee-allowances"],
  });

  const { data: laborRates, isLoading: laborRatesLoading } = useQuery<LaborRate[]>({
    queryKey: ["/api/labor-rates"],
  });

  const overheadForm = useForm<OverheadFormData>({
    resolver: zodResolver(overheadFormSchema),
    defaultValues: {
      name: "",
      category: "other",
      amount: 0,
      frequency: "monthly",
      notes: "",
    },
  });

  const laborRateForm = useForm<LaborRateFormData>({
    resolver: zodResolver(laborRateFormSchema),
    defaultValues: {
      laborType: "",
      description: "",
      hourlyRate: 0,
      costGroupPath: "",
      costCode: "",
      isDefault: false,
      isActive: true,
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: Partial<BusinessCostingSettings>) => {
      const response = await apiRequest("PATCH", "/api/costing/settings", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/costing/settings"] });
      toast({ title: "Settings updated", description: "Costing settings have been saved." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update settings.", variant: "destructive" });
    },
  });

  const createOverheadMutation = useMutation({
    mutationFn: async (data: Partial<InsertOverheadItem>) => {
      const response = await apiRequest("POST", "/api/costing/overheads", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/costing/overheads"] });
      setIsOverheadDialogOpen(false);
      overheadForm.reset();
      toast({ title: "Overhead added", description: "New overhead item has been created." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to create overhead item.", variant: "destructive" });
    },
  });

  const updateOverheadMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertOverheadItem> }) => {
      const response = await apiRequest("PATCH", `/api/costing/overheads/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/costing/overheads"] });
      setIsOverheadDialogOpen(false);
      setEditingOverhead(null);
      overheadForm.reset();
      toast({ title: "Overhead updated", description: "Overhead item has been updated." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update overhead item.", variant: "destructive" });
    },
  });

  const deleteOverheadMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/costing/overheads/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/costing/overheads"] });
      setDeletingOverhead(null);
      toast({ title: "Overhead deleted", description: "Overhead item has been removed." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to delete overhead item.", variant: "destructive" });
    },
  });

  const handleOpenOverheadDialog = (overhead?: OverheadItem) => {
    if (overhead) {
      setEditingOverhead(overhead);
      overheadForm.reset({
        name: overhead.name,
        category: overhead.category as OverheadFormData["category"],
        amount: overhead.amount,
        frequency: overhead.frequency as OverheadFormData["frequency"],
        notes: overhead.notes || "",
      });
    } else {
      setEditingOverhead(null);
      overheadForm.reset({
        name: "",
        category: "other",
        amount: 0,
        frequency: "monthly",
        notes: "",
      });
    }
    setIsOverheadDialogOpen(true);
  };

  const handleSubmitOverhead = (data: OverheadFormData) => {
    const annualAmount = calculateAnnualAmount(data.amount, data.frequency);
    const payload: Partial<InsertOverheadItem> = {
      name: data.name,
      category: data.category,
      amount: data.amount,
      frequency: data.frequency,
      annualAmount,
      notes: data.notes || null,
    };

    if (editingOverhead) {
      updateOverheadMutation.mutate({ id: editingOverhead.id, data: payload });
    } else {
      createOverheadMutation.mutate(payload);
    }
  };

  const handleSettingChange = (field: keyof BusinessCostingSettings, value: number) => {
    updateSettingsMutation.mutate({ [field]: value });
  };

  const createLaborRateMutation = useMutation({
    mutationFn: async (data: LaborRateFormData) => {
      const response = await apiRequest("POST", "/api/labor-rates", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/labor-rates"] });
      setIsLaborRateDialogOpen(false);
      laborRateForm.reset();
      toast({ title: "Labor rate added", description: "New labor rate has been created." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to create labor rate.", variant: "destructive" });
    },
  });

  const updateLaborRateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: LaborRateFormData }) => {
      const response = await apiRequest("PATCH", `/api/labor-rates/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/labor-rates"] });
      setIsLaborRateDialogOpen(false);
      setEditingLaborRate(null);
      laborRateForm.reset();
      toast({ title: "Labor rate updated", description: "Labor rate has been updated." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to update labor rate.", variant: "destructive" });
    },
  });

  const deleteLaborRateMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/labor-rates/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/labor-rates"] });
      setDeletingLaborRate(null);
      toast({ title: "Labor rate deleted", description: "Labor rate has been removed." });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message || "Failed to delete labor rate.", variant: "destructive" });
    },
  });

  const handleOpenLaborRateDialog = (rate?: LaborRate) => {
    if (rate) {
      setEditingLaborRate(rate);
      laborRateForm.reset({
        laborType: rate.laborType,
        description: rate.description || "",
        hourlyRate: rate.hourlyRate,
        costGroupPath: rate.costGroupPath || "",
        costCode: rate.costCode || "",
        isDefault: rate.isDefault,
        isActive: rate.isActive,
      });
    } else {
      setEditingLaborRate(null);
      laborRateForm.reset({
        laborType: "",
        description: "",
        hourlyRate: 0,
        costGroupPath: "",
        costCode: "",
        isDefault: false,
        isActive: true,
      });
    }
    setIsLaborRateDialogOpen(true);
  };

  const handleSubmitLaborRate = (data: LaborRateFormData) => {
    if (editingLaborRate) {
      updateLaborRateMutation.mutate({ id: editingLaborRate.id, data });
    } else {
      createLaborRateMutation.mutate(data);
    }
  };

  const handleToggleLaborRateActive = (rate: LaborRate, isActive: boolean) => {
    updateLaborRateMutation.mutate({
      id: rate.id,
      data: {
        laborType: rate.laborType,
        description: rate.description || "",
        hourlyRate: rate.hourlyRate,
        costGroupPath: rate.costGroupPath || "",
        costCode: rate.costCode || "",
        isDefault: rate.isDefault,
        isActive,
      },
    });
  };

  // Calculate on-cost percentage based on employment type
  const getEmployeeOnCostPct = (employmentType: string | null | undefined, settings: BusinessCostingSettings) => {
    // Universal on-costs apply to all employees
    const universalOnCosts = 
      (settings.superannuationPct || 0) +
      (settings.workersCompPct || 0) +
      (settings.payrollTaxPct || 0) +
      (settings.otherOnCostsPct || 0);
    
    // Leave entitlements (annual leave, sick leave, public holidays)
    const leaveEntitlements = 
      (settings.leaveLoadingPct || 0) + // Annual leave provision
      (settings.sickLeavePct || 0) +
      (settings.publicHolidaysPct || 0);
    
    // Full-time: always gets leave entitlements
    if (employmentType === "full_time") {
      return universalOnCosts + leaveEntitlements;
    }
    
    // Part-time: gets leave entitlements if partTimeAccruesLeave is true (Australian default)
    if (employmentType === "part_time") {
      if (settings.partTimeAccruesLeave !== false) {
        return universalOnCosts + leaveEntitlements;
      }
      return universalOnCosts;
    }
    
    // Casual: only universal on-costs (leave loading already in hourly rate)
    return universalOnCosts;
  };

  const calculations = useMemo(() => {
    if (!settings) return null;

    // Universal on-costs (apply to all employees)
    const universalOnCostsPct = 
      (settings.superannuationPct || 0) +
      (settings.workersCompPct || 0) +
      (settings.payrollTaxPct || 0) +
      (settings.otherOnCostsPct || 0);
    
    // Leave entitlements
    const leaveEntitlementsPct = 
      (settings.leaveLoadingPct || 0) + // Annual leave provision
      (settings.sickLeavePct || 0) +
      (settings.publicHolidaysPct || 0);
    
    // Total for full-time employees (always get leave)
    const fullTimeOnCostsPct = universalOnCostsPct + leaveEntitlementsPct;
    
    // Total for part-time employees (depends on partTimeAccruesLeave setting)
    const partTimeOnCostsPct = settings.partTimeAccruesLeave !== false
      ? universalOnCostsPct + leaveEntitlementsPct
      : universalOnCostsPct;

    const activeEmployees = employees?.filter(e => e.status === "active") || [];
    // Count active field workers (field_worker role) for billable hours calculation
    const activeFieldWorkers = employees?.filter(e => e.status === "active" && e.role === "field_worker") || [];
    const numFieldWorkers = activeFieldWorkers.length > 0 ? activeFieldWorkers.length : (settings.numFieldWorkers || 1);
    
    // Calculate effective hourly rate including casual leave loading
    const getEmpEffectiveRate = (e: Employee) => getEffectiveHourlyRate(e.hourlyRate || 0, e.employmentType, e.leaveLoadingRate);
    
    // Calculate weighted average on-cost percentage based on employee mix
    const workersForCalc = activeFieldWorkers.length > 0 ? activeFieldWorkers : activeEmployees;
    const weightedOnCostsPct = workersForCalc.length > 0
      ? workersForCalc.reduce((sum, e) => sum + getEmployeeOnCostPct(e.employmentType, settings), 0) / workersForCalc.length
      : fullTimeOnCostsPct; // Default to full-time if no employees
    
    const avgHourlyRate = activeFieldWorkers.length > 0
      ? activeFieldWorkers.reduce((sum, e) => sum + getEmpEffectiveRate(e), 0) / activeFieldWorkers.length
      : (activeEmployees.length > 0 
        ? activeEmployees.reduce((sum, e) => sum + getEmpEffectiveRate(e), 0) / activeEmployees.length
        : 45);

    // Calculate average hourly allowances for field workers
    const fieldWorkerIds = new Set(activeFieldWorkers.map(e => e.id));
    const fieldWorkerAllowances = (employeeAllowances || []).filter(a => 
      fieldWorkerIds.has(a.employeeId) && a.isActive
    );
    
    // Sum up hourly allowances per employee, then average
    const allowancesByEmployee: Record<number, number> = {};
    for (const allowance of fieldWorkerAllowances) {
      const employeeId = allowance.employeeId;
      if (!allowancesByEmployee[employeeId]) {
        allowancesByEmployee[employeeId] = 0;
      }
      // Only count hourly allowances directly, other types need conversion
      if (allowance.rateType === 'hourly') {
        allowancesByEmployee[employeeId] += allowance.rate;
      } else if (allowance.rateType === 'daily') {
        // Convert daily to hourly (assume 8 hour day)
        allowancesByEmployee[employeeId] += allowance.rate / 8;
      } else if (allowance.rateType === 'weekly') {
        // Convert weekly to hourly (assume 38 hour week)
        allowancesByEmployee[employeeId] += allowance.rate / 38;
      }
    }
    
    const totalHourlyAllowances = Object.values(allowancesByEmployee).reduce((sum, v) => sum + v, 0);
    const avgHourlyAllowances = numFieldWorkers > 0 ? totalHourlyAllowances / numFieldWorkers : 0;

    const baseEmployeeCostPerHour = avgHourlyRate * (1 + weightedOnCostsPct / 100);
    const employeeCostPerHour = baseEmployeeCostPerHour + avgHourlyAllowances;

    const billableHoursPerYear = 
      (settings.weeksPerYear || 48) * 
      (settings.hoursPerWeek || 38) * 
      ((settings.utilizationPct || 75) / 100);

    const totalBillableHours = billableHoursPerYear * numFieldWorkers;

    const totalAnnualOverheads = overheads?.reduce((sum, o) => sum + (o.annualAmount || 0), 0) || 0;

    const overheadCostPerHour = totalBillableHours > 0 
      ? totalAnnualOverheads / totalBillableHours 
      : 0;

    const totalCostPerHour = employeeCostPerHour + overheadCostPerHour;

    const targetMargin = (settings.targetProfitMarginPct || 20) / 100;
    const chargeOutRate = totalCostPerHour / (1 - targetMargin);

    const grossProfit = chargeOutRate - totalCostPerHour;

    return {
      totalOnCostsPct: weightedOnCostsPct,
      universalOnCostsPct,
      leaveEntitlementsPct,
      fullTimeOnCostsPct,
      partTimeOnCostsPct,
      avgHourlyRate,
      avgHourlyAllowances,
      baseEmployeeCostPerHour,
      employeeCostPerHour,
      billableHoursPerYear,
      totalBillableHours,
      totalAnnualOverheads,
      overheadCostPerHour,
      totalCostPerHour,
      chargeOutRate,
      grossProfit,
      numFieldWorkers,
    };
  }, [settings, overheads, employees, employeeAllowances]);

  const overheadsByCategory = useMemo(() => {
    if (!overheads) return {};
    return overheads.reduce((acc, item) => {
      const cat = item.category || "other";
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(item);
      return acc;
    }, {} as Record<string, OverheadItem[]>);
  }, [overheads]);

  const isLoading = settingsLoading || overheadsLoading;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in gradient-mesh min-h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/financial">
            <Button variant="ghost" size="icon" data-testid="button-back-to-financial">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-semibold" data-testid="text-page-title">Profitability</h1>
            <p className="text-sm text-muted-foreground">Calculate your true costs and charge-out rates</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="premium-card-elevated dark:glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Employee Cost/Hr</CardTitle>
            <div className="icon-gradient-warning rounded-md p-2 neon-glow-sm">
              <Users className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold neon-text" data-testid="text-employee-cost">
              {isLoading ? <Skeleton className="h-9 w-24" /> : formatCurrency(calculations?.employeeCostPerHour || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Inc. {formatPercent(calculations?.totalOnCostsPct || 0)} on-costs</p>
          </CardContent>
        </Card>

        <Card className="premium-card-elevated dark:glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Overhead Cost/Hr</CardTitle>
            <div className="icon-gradient-accent rounded-md p-2 neon-glow-sm">
              <Building2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold neon-text" data-testid="text-overhead-cost">
              {isLoading ? <Skeleton className="h-9 w-24" /> : formatCurrency(calculations?.overheadCostPerHour || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">{formatCurrency(calculations?.totalAnnualOverheads || 0)}/year</p>
          </CardContent>
        </Card>

        <Card className="premium-card-elevated dark:glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Charge-Out Rate</CardTitle>
            <div className="icon-gradient-primary rounded-md p-2 neon-glow-sm">
              <Target className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold neon-text" data-testid="text-charge-out-rate">
              {isLoading ? <Skeleton className="h-9 w-24" /> : formatCurrency(calculations?.chargeOutRate || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">At {settings?.targetProfitMarginPct || 20}% margin</p>
          </CardContent>
        </Card>

        <Card className="premium-card-elevated dark:glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Gross Profit/Hr</CardTitle>
            <div className="icon-gradient-success rounded-md p-2 neon-glow-sm">
              <TrendingUp className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold neon-text" data-testid="text-gross-profit">
              {isLoading ? <Skeleton className="h-9 w-24" /> : formatCurrency(calculations?.grossProfit || 0)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Per billable hour</p>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="grid w-full grid-cols-5">
          <TabsTrigger value="calculator" data-testid="tab-calculator">
            <Calculator className="h-4 w-4 mr-2" />
            Calculator
          </TabsTrigger>
          <TabsTrigger value="overheads" data-testid="tab-overheads">
            <Building2 className="h-4 w-4 mr-2" />
            Overheads
          </TabsTrigger>
          <TabsTrigger value="oncosts" data-testid="tab-oncosts">
            <Percent className="h-4 w-4 mr-2" />
            On-Costs
          </TabsTrigger>
          <TabsTrigger value="settings" data-testid="tab-settings">
            <Settings className="h-4 w-4 mr-2" />
            Settings
          </TabsTrigger>
          <TabsTrigger value="labor-rates" data-testid="tab-labor-rates">
            <Clock className="h-4 w-4 mr-2" />
            Labor Rates
          </TabsTrigger>
        </TabsList>

        <TabsContent value="calculator" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="premium-card dark:glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-primary neon-glow-sm" />
                  Employee Cost Breakdown
                </CardTitle>
                <CardDescription>Base wage plus employment on-costs</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {isLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-8 w-full" />)}
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between items-center py-2 border-b">
                      <span className="text-sm">Average Base Hourly Rate</span>
                      <span className="font-semibold" data-testid="text-base-rate">{formatCurrency(calculations?.avgHourlyRate || 0)}</span>
                    </div>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between items-center py-1">
                        <span className="text-muted-foreground">Superannuation ({settings?.superannuationPct || 0}%)</span>
                        <span>{formatCurrency((calculations?.avgHourlyRate || 0) * (settings?.superannuationPct || 0) / 100)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-muted-foreground">Workers Comp ({settings?.workersCompPct || 0}%)</span>
                        <span>{formatCurrency((calculations?.avgHourlyRate || 0) * (settings?.workersCompPct || 0) / 100)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-muted-foreground">Leave Loading ({settings?.leaveLoadingPct || 0}%)</span>
                        <span>{formatCurrency((calculations?.avgHourlyRate || 0) * (settings?.leaveLoadingPct || 0) / 100)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-muted-foreground">Sick Leave ({settings?.sickLeavePct || 0}%)</span>
                        <span>{formatCurrency((calculations?.avgHourlyRate || 0) * (settings?.sickLeavePct || 0) / 100)}</span>
                      </div>
                      <div className="flex justify-between items-center py-1">
                        <span className="text-muted-foreground">Public Holidays ({settings?.publicHolidaysPct || 0}%)</span>
                        <span>{formatCurrency((calculations?.avgHourlyRate || 0) * (settings?.publicHolidaysPct || 0) / 100)}</span>
                      </div>
                      {(settings?.otherOnCostsPct || 0) > 0 && (
                        <div className="flex justify-between items-center py-1">
                          <span className="text-muted-foreground">Other ({settings?.otherOnCostsPct || 0}%)</span>
                          <span>{formatCurrency((calculations?.avgHourlyRate || 0) * (settings?.otherOnCostsPct || 0) / 100)}</span>
                        </div>
                      )}
                    </div>
                    <Separator />
                    <div className="flex justify-between items-center py-2 border-b">
                      <span className="text-sm">Base + On-Costs</span>
                      <span className="font-medium">{formatCurrency(calculations?.baseEmployeeCostPerHour || 0)}</span>
                    </div>
                    {(calculations?.avgHourlyAllowances || 0) > 0 && (
                      <div className="flex justify-between items-center py-2 border-b">
                        <span className="text-sm text-muted-foreground">+ Avg. Allowances/Hr</span>
                        <span className="font-medium text-accent" data-testid="text-avg-allowances">{formatCurrency(calculations?.avgHourlyAllowances || 0)}</span>
                      </div>
                    )}
                    <div className="flex justify-between items-center py-2">
                      <span className="font-semibold">Total Employee Cost per Hour</span>
                      <span className="text-xl font-bold text-primary" data-testid="text-total-employee-cost">{formatCurrency(calculations?.employeeCostPerHour || 0)}</span>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="premium-card dark:glass-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="h-5 w-5 text-primary neon-glow-sm" />
                  Charge-Out Rate Calculator
                </CardTitle>
                <CardDescription>What you need to charge for your target margin</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {isLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-8 w-full" />)}
                  </div>
                ) : (
                  <>
                    <div className="space-y-3">
                      <div className="flex justify-between items-center py-2 border-b">
                        <span className="text-sm">Employee Cost per Hour</span>
                        <span className="font-medium">{formatCurrency(calculations?.employeeCostPerHour || 0)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b">
                        <span className="text-sm">Overhead Cost per Hour</span>
                        <span className="font-medium">{formatCurrency(calculations?.overheadCostPerHour || 0)}</span>
                      </div>
                      <div className="flex justify-between items-center py-2 border-b bg-muted/30 -mx-6 px-6">
                        <span className="font-semibold">Total Cost per Hour</span>
                        <span className="font-bold">{formatCurrency(calculations?.totalCostPerHour || 0)}</span>
                      </div>
                    </div>
                    <div className="pt-2">
                      <div className="flex items-center justify-between mb-3">
                        <span className="text-sm">Target Profit Margin</span>
                        <div className="flex items-center gap-2">
                          <Input
                            type="number"
                            value={settings?.targetProfitMarginPct || 20}
                            onChange={(e) => handleSettingChange("targetProfitMarginPct", parseFloat(e.target.value) || 0)}
                            className="w-20 text-right"
                            min={0}
                            max={100}
                            data-testid="input-target-margin"
                          />
                          <span className="text-muted-foreground">%</span>
                        </div>
                      </div>
                    </div>
                    <Separator />
                    <div className="bg-primary/10 rounded-lg p-4 -mx-2">
                      <div className="flex justify-between items-center">
                        <span className="font-semibold">Required Charge-Out Rate</span>
                        <span className="text-2xl font-bold text-primary" data-testid="text-required-rate">{formatCurrency(calculations?.chargeOutRate || 0)}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-2">
                        Formula: Total Cost / (1 - Margin) = {formatCurrency(calculations?.totalCostPerHour || 0)} / {(1 - (settings?.targetProfitMarginPct || 20) / 100).toFixed(2)}
                      </p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          <Card className="premium-card dark:glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5 text-primary neon-glow-sm" />
                Billable Hours Summary
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="text-center p-4 bg-muted/30 rounded-lg">
                  <div className="text-2xl font-bold" data-testid="text-weeks-per-year">{settings?.weeksPerYear || 48}</div>
                  <div className="text-xs text-muted-foreground">Weeks per Year</div>
                </div>
                <div className="text-center p-4 bg-muted/30 rounded-lg">
                  <div className="text-2xl font-bold" data-testid="text-hours-per-week">{settings?.hoursPerWeek || 38}</div>
                  <div className="text-xs text-muted-foreground">Hours per Week</div>
                </div>
                <div className="text-center p-4 bg-muted/30 rounded-lg">
                  <div className="text-2xl font-bold" data-testid="text-utilization">{settings?.utilizationPct || 75}%</div>
                  <div className="text-xs text-muted-foreground">Utilization Rate</div>
                </div>
                <div className="text-center p-4 bg-primary/10 rounded-lg">
                  <div className="text-2xl font-bold text-primary" data-testid="text-billable-hours">{Math.round(calculations?.billableHoursPerYear || 0)}</div>
                  <div className="text-xs text-muted-foreground">Billable Hours/Worker/Year</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="premium-card dark:glass-card">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-primary neon-glow-sm" />
                Per-Employee Cost Breakdown
              </CardTitle>
              <CardDescription>True hourly cost for each employee including all on-costs</CardDescription>
            </CardHeader>
            <CardContent>
              {!employees || employees.filter(e => e.status === "active" && e.role === "field_worker").length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="h-12 w-12 mx-auto mb-3 opacity-50" />
                  <p>No active field workers found. Add field workers to see per-employee costs.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead className="text-right">Base Rate</TableHead>
                        <TableHead className="text-right">Effective Rate</TableHead>
                        <TableHead className="text-right">On-Costs</TableHead>
                        <TableHead className="text-right">True Cost/Hr</TableHead>
                        <TableHead className="text-right">Overhead/Hr</TableHead>
                        <TableHead className="text-right">Total Cost/Hr</TableHead>
                        <TableHead className="text-right">Charge-Out Rate</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {employees?.filter(e => e.status === "active" && e.role === "field_worker").map((emp) => {
                        const baseRate = emp.hourlyRate || 0;
                        const effectiveRate = getEffectiveHourlyRate(baseRate, emp.employmentType, emp.leaveLoadingRate);
                        const isCasual = emp.employmentType === "casual";
                        const isFullTime = emp.employmentType === "full_time";
                        const isPartTime = emp.employmentType === "part_time";
                        const leaveLoading = isCasual && emp.leaveLoadingRate ? emp.leaveLoadingRate : 0;
                        // Calculate on-cost % based on employment type
                        const empOnCostPct = settings ? getEmployeeOnCostPct(emp.employmentType, settings) : 0;
                        const onCostAmount = effectiveRate * (empOnCostPct / 100);
                        const trueCost = effectiveRate + onCostAmount;
                        const overheadPerHr = calculations?.overheadCostPerHour || 0;
                        const totalCost = trueCost + overheadPerHr;
                        const targetMargin = (settings?.targetProfitMarginPct || 20) / 100;
                        const chargeOut = totalCost / (1 - targetMargin);
                        return (
                          <TableRow key={emp.id} data-testid={`row-employee-cost-${emp.id}`}>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium">{emp.firstName} {emp.lastName}</span>
                                {isCasual && (
                                  <Badge variant="outline" className="text-xs border-orange-500 text-orange-600">
                                    Casual +{leaveLoading}%
                                  </Badge>
                                )}
                                {isFullTime && (
                                  <Badge variant="outline" className="text-xs border-green-500 text-green-600">
                                    Full-time
                                  </Badge>
                                )}
                                {isPartTime && (
                                  <Badge variant="outline" className="text-xs border-blue-500 text-blue-600">
                                    Part-time
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-right">{formatCurrency(baseRate)}</TableCell>
                            <TableCell className="text-right">
                              {isCasual ? (
                                <span className="text-orange-600 font-medium">{formatCurrency(effectiveRate)}</span>
                              ) : (
                                <span className="text-muted-foreground">{formatCurrency(effectiveRate)}</span>
                              )}
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex flex-col items-end">
                                <span className="text-muted-foreground">+{formatCurrency(onCostAmount)}</span>
                                <span className="text-xs text-muted-foreground">({formatPercent(empOnCostPct)})</span>
                              </div>
                            </TableCell>
                            <TableCell className="text-right font-medium">{formatCurrency(trueCost)}</TableCell>
                            <TableCell className="text-right text-muted-foreground">+{formatCurrency(overheadPerHr)}</TableCell>
                            <TableCell className="text-right font-semibold">{formatCurrency(totalCost)}</TableCell>
                            <TableCell className="text-right">
                              <span className="font-bold text-primary">{formatCurrency(chargeOut)}</span>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="overheads" className="space-y-4">
          <Card className="premium-card dark:glass-card">
            <CardHeader className="border-b">
              <div className="flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
                <div>
                  <CardTitle>Business Overheads</CardTitle>
                  <CardDescription>Monthly, quarterly, and annual business running costs</CardDescription>
                </div>
                <Button onClick={() => handleOpenOverheadDialog()} className="btn-primary-glow" data-testid="button-add-overhead">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Overhead
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {overheadsLoading ? (
                <div className="p-6 space-y-4">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              ) : !overheads || overheads.length === 0 ? (
                <div className="p-12 text-center" data-testid="empty-overheads">
                  <Building2 className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No overheads yet</h3>
                  <p className="text-sm text-muted-foreground mb-4">Add your business running costs to calculate accurate charge-out rates.</p>
                  <Button onClick={() => handleOpenOverheadDialog()} className="btn-primary-glow" data-testid="button-create-first-overhead">
                    <Plus className="h-4 w-4 mr-2" />
                    Add First Overhead
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Name</TableHead>
                        <TableHead className="hidden sm:table-cell">Category</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead className="hidden md:table-cell">Frequency</TableHead>
                        <TableHead className="text-right">Annual</TableHead>
                        <TableHead className="w-24 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {overheads.map((item) => (
                        <TableRow key={item.id} data-testid={`row-overhead-${item.id}`}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              {getCategoryIcon(item.category)}
                              <span className="font-medium" data-testid={`text-overhead-name-${item.id}`}>{item.name}</span>
                            </div>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <Badge className={getCategoryBadgeClass(item.category)} data-testid={`badge-category-${item.id}`}>
                              {getCategoryLabel(item.category)}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right" data-testid={`text-overhead-amount-${item.id}`}>
                            {formatCurrency(item.amount)}
                          </TableCell>
                          <TableCell className="hidden md:table-cell capitalize">
                            {item.frequency}
                          </TableCell>
                          <TableCell className="text-right font-medium" data-testid={`text-overhead-annual-${item.id}`}>
                            {formatCurrency(item.annualAmount)}
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleOpenOverheadDialog(item)}
                                data-testid={`button-edit-overhead-${item.id}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeletingOverhead(item)}
                                data-testid={`button-delete-overhead-${item.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="bg-muted/30">
                        <TableCell colSpan={4} className="font-semibold">Total Annual Overheads</TableCell>
                        <TableCell className="text-right font-bold text-lg" data-testid="text-total-overheads">
                          {formatCurrency(calculations?.totalAnnualOverheads || 0)}
                        </TableCell>
                        <TableCell />
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {overheads && overheads.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {["premises", "vehicles", "equipment", "insurance", "admin", "other"].map((cat) => {
                const items = overheadsByCategory[cat] || [];
                const total = items.reduce((sum, i) => sum + (i.annualAmount || 0), 0);
                return (
                  <Card key={cat} className="premium-card-elevated dark:glass-card">
                    <CardContent className="pt-4">
                      <div className="flex items-center gap-2 mb-2">
                        {getCategoryIcon(cat)}
                        <span className="text-sm font-medium">{getCategoryLabel(cat)}</span>
                      </div>
                      <div className="text-xl font-bold neon-text" data-testid={`text-category-total-${cat}`}>
                        {formatCurrency(total)}
                      </div>
                      <div className="text-xs text-muted-foreground">{items.length} items</div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="oncosts" className="space-y-4">
          <Card className="premium-card dark:glass-card">
            <CardHeader>
              <CardTitle>Employee On-Costs</CardTitle>
              <CardDescription>Configure the percentage on-costs applied to base wages</CardDescription>
            </CardHeader>
            <CardContent>
              {settingsLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3, 4, 5, 6].map(i => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Superannuation</label>
                        <p className="text-xs text-muted-foreground">Current rate is 11.5%</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={settings?.superannuationPct || 0}
                          onChange={(e) => handleSettingChange("superannuationPct", parseFloat(e.target.value) || 0)}
                          className="w-20 text-right"
                          step="0.1"
                          min="0"
                          max="100"
                          data-testid="input-super"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Workers Compensation</label>
                        <p className="text-xs text-muted-foreground">Industry-specific rate</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={settings?.workersCompPct || 0}
                          onChange={(e) => handleSettingChange("workersCompPct", parseFloat(e.target.value) || 0)}
                          className="w-20 text-right"
                          step="0.1"
                          min="0"
                          max="100"
                          data-testid="input-workers-comp"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Payroll Tax</label>
                        <p className="text-xs text-muted-foreground">If over threshold</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={settings?.payrollTaxPct || 0}
                          onChange={(e) => handleSettingChange("payrollTaxPct", parseFloat(e.target.value) || 0)}
                          className="w-20 text-right"
                          step="0.1"
                          min="0"
                          max="100"
                          data-testid="input-payroll-tax"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="mb-3 p-2 bg-green-500/10 border border-green-500/20 rounded-md">
                      <p className="text-xs text-green-700 dark:text-green-400 font-medium">Full-time employees only</p>
                    </div>
                    
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Annual Leave Provision</label>
                        <p className="text-xs text-muted-foreground">4 weeks/year (Full-time only)</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={settings?.leaveLoadingPct || 0}
                          onChange={(e) => handleSettingChange("leaveLoadingPct", parseFloat(e.target.value) || 0)}
                          className="w-20 text-right"
                          step="0.1"
                          min="0"
                          max="100"
                          data-testid="input-leave-loading"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Sick Leave Provision</label>
                        <p className="text-xs text-muted-foreground">10 days/year (Full-time only)</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={settings?.sickLeavePct || 0}
                          onChange={(e) => handleSettingChange("sickLeavePct", parseFloat(e.target.value) || 0)}
                          className="w-20 text-right"
                          step="0.1"
                          min="0"
                          max="100"
                          data-testid="input-sick-leave"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Public Holidays</label>
                        <p className="text-xs text-muted-foreground">~10 days/year (Full-time only)</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={settings?.publicHolidaysPct || 0}
                          onChange={(e) => handleSettingChange("publicHolidaysPct", parseFloat(e.target.value) || 0)}
                          className="w-20 text-right"
                          step="0.1"
                          min="0"
                          max="100"
                          data-testid="input-public-holidays"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Other On-Costs</label>
                        <p className="text-xs text-muted-foreground">Training, uniforms (All employees)</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={settings?.otherOnCostsPct || 0}
                          onChange={(e) => handleSettingChange("otherOnCostsPct", parseFloat(e.target.value) || 0)}
                          className="w-20 text-right"
                          step="0.1"
                          min="0"
                          max="100"
                          data-testid="input-other-oncosts"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <Separator className="my-6" />
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
                <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-3 text-center">
                  <div className="text-lg font-bold text-green-600">{formatPercent(calculations?.fullTimeOnCostsPct || 0)}</div>
                  <div className="text-xs font-medium text-green-700 dark:text-green-400">Full-time On-Costs</div>
                  <div className="text-xs text-muted-foreground mt-1">Super + Workers Comp + Leave</div>
                </div>
                <div className="bg-orange-500/10 border border-orange-500/20 rounded-lg p-3 text-center">
                  <div className="text-lg font-bold text-orange-600">{formatPercent(calculations?.universalOnCostsPct || 0)}</div>
                  <div className="text-xs font-medium text-orange-700 dark:text-orange-400">Casual On-Costs</div>
                  <div className="text-xs text-muted-foreground mt-1">Leave loading in hourly rate</div>
                </div>
                <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-center">
                  <div className="text-lg font-bold text-blue-600">{formatPercent(calculations?.partTimeOnCostsPct || 0)}</div>
                  <div className="text-xs font-medium text-blue-700 dark:text-blue-400">Part-time On-Costs</div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {settings?.partTimeAccruesLeave !== false ? "Pro-rata leave" : "No leave entitlements"}
                  </div>
                </div>
              </div>

              <Separator className="my-6" />

              <div className="bg-primary/10 rounded-lg p-4">
                <div className="flex justify-between items-center">
                  <span className="font-semibold">Weighted Average On-Costs</span>
                  <span className="text-2xl font-bold text-primary" data-testid="text-total-oncosts">
                    {formatPercent(calculations?.totalOnCostsPct || 0)}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Based on your current employee mix. Casual leave loading is already included in their effective hourly rate.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <Card className="premium-card dark:glass-card">
            <CardHeader>
              <CardTitle>Billable Hours Configuration</CardTitle>
              <CardDescription>Configure how billable hours are calculated for overhead distribution</CardDescription>
            </CardHeader>
            <CardContent>
              {settingsLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-12 w-full" />)}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Weeks per Year</label>
                        <p className="text-xs text-muted-foreground">Excluding annual leave</p>
                      </div>
                      <Input
                        type="number"
                        value={settings?.weeksPerYear || 48}
                        onChange={(e) => handleSettingChange("weeksPerYear", parseInt(e.target.value) || 48)}
                        className="w-20 text-right"
                        min="1"
                        max="52"
                        data-testid="input-weeks-per-year"
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Hours per Week</label>
                        <p className="text-xs text-muted-foreground">Standard work week</p>
                      </div>
                      <Input
                        type="number"
                        value={settings?.hoursPerWeek || 38}
                        onChange={(e) => handleSettingChange("hoursPerWeek", parseInt(e.target.value) || 38)}
                        className="w-20 text-right"
                        min="1"
                        max="60"
                        data-testid="input-hours-per-week"
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Utilization Rate</label>
                        <p className="text-xs text-muted-foreground">% of time that's billable</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Input
                          type="number"
                          value={settings?.utilizationPct || 75}
                          onChange={(e) => handleSettingChange("utilizationPct", parseFloat(e.target.value) || 75)}
                          className="w-20 text-right"
                          min="1"
                          max="100"
                          data-testid="input-utilization"
                        />
                        <span className="text-muted-foreground">%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <label className="text-sm font-medium">Number of Field Workers</label>
                        <p className="text-xs text-muted-foreground">Auto-counted from active employees</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-2xl font-bold text-primary" data-testid="text-num-workers">
                          {calculations?.numFieldWorkers || 1}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <Separator className="my-6" />

              <div className="space-y-4">
                <h4 className="text-sm font-semibold">Employment Type Settings</h4>
                <div className="flex items-center justify-between rounded-lg border p-4">
                  <div className="space-y-0.5">
                    <label className="text-sm font-medium">Part-time accrues leave</label>
                    <p className="text-xs text-muted-foreground">
                      Part-time employees receive pro-rata annual leave, sick leave, and public holidays (Australian default)
                    </p>
                  </div>
                  <Switch 
                    checked={settings?.partTimeAccruesLeave !== false}
                    onCheckedChange={(checked) => updateSettingsMutation.mutate({ partTimeAccruesLeave: checked })}
                    data-testid="switch-part-time-leave"
                  />
                </div>
                <p className="text-xs text-muted-foreground bg-muted/50 rounded-lg p-3">
                  <strong>Note:</strong> Casual employees receive 25% leave loading in their hourly rate instead of leave entitlements. 
                  This is configured per-employee in their profile.
                </p>
              </div>

              <Separator className="my-6" />

              <div className="bg-muted/30 rounded-lg p-4">
                <div className="grid grid-cols-2 gap-4 text-center">
                  <div>
                    <div className="text-2xl font-bold" data-testid="text-billable-per-worker">
                      {Math.round(calculations?.billableHoursPerYear || 0)}
                    </div>
                    <div className="text-xs text-muted-foreground">Billable Hours/Worker/Year</div>
                  </div>
                  <div>
                    <div className="text-2xl font-bold text-primary" data-testid="text-total-billable">
                      {Math.round(calculations?.totalBillableHours || 0)}
                    </div>
                    <div className="text-xs text-muted-foreground">Total Billable Hours/Year</div>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="labor-rates" className="space-y-4">
          <Card className="premium-card dark:glass-card">
            <CardHeader className="border-b">
              <div className="flex flex-col sm:flex-row gap-4 sm:items-center justify-between">
                <div>
                  <CardTitle>Labor Rates</CardTitle>
                  <CardDescription>Manage hourly charge-out rates for different labor types</CardDescription>
                </div>
                <Button onClick={() => handleOpenLaborRateDialog()} className="btn-primary-glow" data-testid="button-add-labor-rate">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Labor Rate
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {laborRatesLoading ? (
                <div className="p-6 space-y-4">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              ) : !laborRates || laborRates.length === 0 ? (
                <div className="p-12 text-center" data-testid="empty-labor-rates">
                  <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No labor rates yet</h3>
                  <p className="text-sm text-muted-foreground mb-4">Add labor rates to define hourly charge-out rates for different work types.</p>
                  <Button onClick={() => handleOpenLaborRateDialog()} className="btn-primary-glow" data-testid="button-create-first-labor-rate">
                    <Plus className="h-4 w-4 mr-2" />
                    Add First Labor Rate
                  </Button>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Labor Type</TableHead>
                        <TableHead className="hidden sm:table-cell">Description</TableHead>
                        <TableHead className="text-right">Hourly Rate</TableHead>
                        <TableHead className="hidden md:table-cell">Cost Group Path</TableHead>
                        <TableHead className="hidden lg:table-cell">Cost Code</TableHead>
                        <TableHead className="text-center">Default</TableHead>
                        <TableHead className="text-center">Active</TableHead>
                        <TableHead className="w-24 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {laborRates.map((rate) => (
                        <TableRow key={rate.id} data-testid={`row-labor-rate-${rate.id}`}>
                          <TableCell>
                            <span className="font-medium" data-testid={`text-labor-type-${rate.id}`}>{rate.laborType}</span>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell text-muted-foreground" data-testid={`text-description-${rate.id}`}>
                            {rate.description || "—"}
                          </TableCell>
                          <TableCell className="text-right font-medium" data-testid={`text-hourly-rate-${rate.id}`}>
                            {formatCurrency(rate.hourlyRate)}
                          </TableCell>
                          <TableCell className="hidden md:table-cell text-muted-foreground text-sm" data-testid={`text-cost-group-path-${rate.id}`}>
                            {rate.costGroupPath || "—"}
                          </TableCell>
                          <TableCell className="hidden lg:table-cell text-muted-foreground" data-testid={`text-cost-code-${rate.id}`}>
                            {rate.costCode || "—"}
                          </TableCell>
                          <TableCell className="text-center">
                            {rate.isDefault && (
                              <Badge variant="secondary" data-testid={`badge-default-${rate.id}`}>Default</Badge>
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            <Switch
                              checked={rate.isActive}
                              onCheckedChange={(checked) => handleToggleLaborRateActive(rate, checked)}
                              data-testid={`switch-active-${rate.id}`}
                            />
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleOpenLaborRateDialog(rate)}
                                data-testid={`button-edit-labor-rate-${rate.id}`}
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setDeletingLaborRate(rate)}
                                data-testid={`button-delete-labor-rate-${rate.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={isOverheadDialogOpen} onOpenChange={setIsOverheadDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingOverhead ? "Edit Overhead" : "Add Overhead"}</DialogTitle>
            <DialogDescription>
              {editingOverhead ? "Update the overhead item details." : "Add a new business overhead cost."}
            </DialogDescription>
          </DialogHeader>
          <Form {...overheadForm}>
            <form onSubmit={overheadForm.handleSubmit(handleSubmitOverhead)} className="space-y-4">
              <FormField
                control={overheadForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Office Rent" {...field} data-testid="input-overhead-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={overheadForm.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger data-testid="select-overhead-category">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="premises">Premises</SelectItem>
                          <SelectItem value="vehicles">Vehicles</SelectItem>
                          <SelectItem value="equipment">Equipment</SelectItem>
                          <SelectItem value="insurance">Insurance</SelectItem>
                          <SelectItem value="admin">Admin</SelectItem>
                          <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={overheadForm.control}
                  name="frequency"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Frequency</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger data-testid="select-overhead-frequency">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="monthly">Monthly</SelectItem>
                          <SelectItem value="quarterly">Quarterly</SelectItem>
                          <SelectItem value="annually">Annually</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={overheadForm.control}
                name="amount"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Amount ($)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        placeholder="0.00" 
                        step="0.01"
                        min="0"
                        {...field} 
                        data-testid="input-overhead-amount" 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={overheadForm.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes (optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Additional details..." {...field} data-testid="input-overhead-notes" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsOverheadDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createOverheadMutation.isPending || updateOverheadMutation.isPending}
                  data-testid="button-save-overhead"
                >
                  {(createOverheadMutation.isPending || updateOverheadMutation.isPending) ? "Saving..." : "Save"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingOverhead} onOpenChange={() => setDeletingOverhead(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Overhead</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingOverhead?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingOverhead && deleteOverheadMutation.mutate(deletingOverhead.id)}
              className="bg-destructive text-destructive-foreground"
              data-testid="button-confirm-delete"
            >
              {deleteOverheadMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={isLaborRateDialogOpen} onOpenChange={setIsLaborRateDialogOpen} data-testid="dialog-labor-rate">
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingLaborRate ? "Edit Labor Rate" : "Add Labor Rate"}</DialogTitle>
            <DialogDescription>
              {editingLaborRate ? "Update the labor rate details." : "Add a new hourly charge-out rate."}
            </DialogDescription>
          </DialogHeader>
          <Form {...laborRateForm}>
            <form onSubmit={laborRateForm.handleSubmit(handleSubmitLaborRate)} className="space-y-4">
              <FormField
                control={laborRateForm.control}
                name="laborType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Labor Type</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., Plastering - Hanging" {...field} data-testid="input-labor-type" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={laborRateForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description (optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="Additional details..." {...field} data-testid="input-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={laborRateForm.control}
                name="hourlyRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Hourly Rate ($)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        placeholder="0.00" 
                        step="0.01"
                        min="0"
                        {...field} 
                        data-testid="input-hourly-rate" 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={laborRateForm.control}
                  name="costGroupPath"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cost Group Path (optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Labour; Hangers" {...field} data-testid="input-cost-group-path" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={laborRateForm.control}
                  name="costCode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cost Code (optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., 550" {...field} data-testid="input-cost-code" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="flex items-center gap-6">
                <FormField
                  control={laborRateForm.control}
                  name="isDefault"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center gap-2 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="checkbox-is-default"
                        />
                      </FormControl>
                      <FormLabel className="font-normal">Default rate</FormLabel>
                    </FormItem>
                  )}
                />

                <FormField
                  control={laborRateForm.control}
                  name="isActive"
                  render={({ field }) => (
                    <FormItem className="flex flex-row items-center gap-2 space-y-0">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={field.onChange}
                          data-testid="checkbox-is-active"
                        />
                      </FormControl>
                      <FormLabel className="font-normal">Active</FormLabel>
                    </FormItem>
                  )}
                />
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsLaborRateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createLaborRateMutation.isPending || updateLaborRateMutation.isPending}
                  data-testid="button-save-labor-rate"
                >
                  {(createLaborRateMutation.isPending || updateLaborRateMutation.isPending) ? "Saving..." : "Save"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingLaborRate} onOpenChange={() => setDeletingLaborRate(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Labor Rate</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingLaborRate?.laborType}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingLaborRate && deleteLaborRateMutation.mutate(deletingLaborRate.id)}
              className="bg-destructive text-destructive-foreground"
              data-testid="button-confirm-delete-labor-rate"
            >
              {deleteLaborRateMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
