import { useMemo, useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  ArrowLeft,
  Star,
  MapPin,
  Building2,
  Clock,
  FileText,
  DollarSign,
  Calendar,
  User,
  MessageSquare,
  Upload,
  CheckSquare,
  ListTodo,
  ClipboardList,
  Timer,
  ChevronDown,
  ChevronRight,
  Send,
  Filter,
  Package,
  Receipt,
  AlertCircle,
  TrendingUp,
  Percent,
  CreditCard,
  Wallet,
  CircleDollarSign,
  StickyNote,
  MapPinned,
  Cloud,
  Sun,
  Users,
  Truck,
  Image,
  Play,
  Square,
  ExternalLink,
  Ruler,
  Calculator,
  Plus,
  FolderOpen,
  Pencil
} from "lucide-react";
import type { JobtreadJob, FavoriteJob, TimeEntry, Employee, ProcessedEmail, JobBudget, PurchaseOrder, JobOrder } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";
import { DailyLogDrawer } from "@/components/job-workflows/daily-log-drawer";
import { JobWorkflowDrawer } from "@/components/job-workflows/job-workflow-drawer";
import { QuoteDrawer } from "@/components/job-workflows/quote-drawer";
import { BudgetDrawer } from "@/components/job-workflows/budget-drawer";
import { DocumentsDrawer } from "@/components/job-workflows/documents-drawer";
import { TakeoffDrawer } from "@/components/job-workflows/takeoff-drawer";
import { PurchaseOrderDrawer } from "@/components/job-workflows/purchase-order-drawer";
import { WorkOrderDrawer } from "@/components/job-workflows/work-order-drawer";
import { TaskDrawer } from "@/components/job-workflows/task-drawer";
import { MessageDrawer } from "@/components/job-workflows/message-drawer";
import { JobDashboardDrawer } from "@/components/job-workflows/job-dashboard-drawer";

function getStatusBadgeVariant(status: string | null): "default" | "secondary" | "outline" {
  if (!status) return "outline";
  const s = status.toLowerCase();
  if (s === "active" || s === "in progress") return "default";
  if (s === "completed" || s === "closed") return "secondary";
  return "outline";
}

function formatTimeDisplay(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("en-AU", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDateDisplay(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatDateShort(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatCurrencyCompact(amount: number | null | undefined): string {
  if (amount == null) return "$0";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

type ActivityItem = {
  id: string;
  type: "time_entry" | "invoice" | "expense" | "work_order" | "purchase_order" | "document" | "daily_log" | "payment";
  title: string;
  description: string;
  amount?: number;
  timestamp: Date;
  user?: string;
  status?: string;
  images?: string[];
};

function ActivityIcon({ type }: { type: ActivityItem["type"] }) {
  const iconClass = "h-4 w-4";
  switch (type) {
    case "time_entry":
      return <Clock className={iconClass} />;
    case "invoice":
    case "expense":
      return <Receipt className={iconClass} />;
    case "work_order":
      return <ClipboardList className={iconClass} />;
    case "purchase_order":
      return <Package className={iconClass} />;
    case "document":
      return <FileText className={iconClass} />;
    case "daily_log":
      return <StickyNote className={iconClass} />;
    case "payment":
      return <CreditCard className={iconClass} />;
    default:
      return <FileText className={iconClass} />;
  }
}

function ActivityItemCard({ item }: { item: ActivityItem }) {
  const isExpense = item.type === "invoice" || item.type === "expense";
  const isTimeEntry = item.type === "time_entry";
  
  return (
    <div className="flex gap-3 py-3" data-testid={`activity-item-${item.id}`}>
      <div className="flex-shrink-0 w-8 h-8 rounded-full bg-muted flex items-center justify-center">
        <ActivityIcon type={item.type} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" data-testid={`activity-title-${item.id}`}>
              {item.title}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5" data-testid={`activity-description-${item.id}`}>
              {item.description}
            </p>
            {item.user && (
              <p className="text-xs text-muted-foreground mt-1">
                by {item.user}
              </p>
            )}
          </div>
          <div className="flex-shrink-0 text-right">
            {item.amount !== undefined && (
              <p className={`text-sm font-semibold ${isExpense ? "text-destructive" : ""}`} data-testid={`activity-amount-${item.id}`}>
                {isExpense ? `-${formatCurrency(item.amount)}` : formatCurrency(item.amount)}
              </p>
            )}
            <p className="text-xs text-muted-foreground mt-0.5">
              {formatTimeDisplay(item.timestamp)}
            </p>
          </div>
        </div>
        {isTimeEntry && item.status && (
          <div className="flex items-center gap-2 mt-2">
            <Badge variant="outline" className="text-xs">
              {item.status === "clock_in" ? (
                <><Play className="h-3 w-3 mr-1" /> Clocked In</>
              ) : (
                <><Square className="h-3 w-3 mr-1" /> Clocked Out</>
              )}
            </Badge>
          </div>
        )}
        {item.images && item.images.length > 0 && (
          <div className="flex gap-1 mt-2 flex-wrap">
            {item.images.slice(0, 6).map((img, idx) => (
              <div key={idx} className="w-16 h-16 bg-muted rounded-md overflow-hidden flex items-center justify-center">
                <Image className="h-6 w-6 text-muted-foreground" />
              </div>
            ))}
            {item.images.length > 6 && (
              <div className="w-16 h-16 bg-muted rounded-md flex items-center justify-center text-xs text-muted-foreground">
                +{item.images.length - 6} more
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function DateSeparator({ date }: { date: string }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <Separator className="flex-1" />
      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {date}
      </span>
      <Separator className="flex-1" />
    </div>
  );
}

function FinancialMetricCard({ 
  label, 
  value, 
  variant = "default",
  testId 
}: { 
  label: string; 
  value: string; 
  variant?: "default" | "positive" | "negative";
  testId: string;
}) {
  const valueColor = variant === "positive" ? "text-green-600 dark:text-green-400" : 
                     variant === "negative" ? "text-destructive" : "";
  return (
    <div className="flex flex-col" data-testid={testId}>
      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        {label}
      </span>
      <span className={`text-lg font-bold ${valueColor}`}>
        {value}
      </span>
    </div>
  );
}

export default function JobDetailsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, setLocation] = useLocation();
  const params = useParams<{ jobtreadId: string }>();
  const jobtreadId = params.jobtreadId;

  const [leftPanelOpen, setLeftPanelOpen] = useState(true);
  const [accessOpen, setAccessOpen] = useState(true);
  const [vendorsOpen, setVendorsOpen] = useState(true);
  const [messageSubject, setMessageSubject] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [jobNotes, setJobNotes] = useState("");
  const [entryCode, setEntryCode] = useState("");
  
  const [dailyLogDrawerOpen, setDailyLogDrawerOpen] = useState(false);
  const [takeoffDrawerOpen, setTakeoffDrawerOpen] = useState(false);
  const [quoteDrawerOpen, setQuoteDrawerOpen] = useState(false);
  const [budgetDrawerOpen, setBudgetDrawerOpen] = useState(false);
  const [poDrawerOpen, setPoDrawerOpen] = useState(false);
  const [woDrawerOpen, setWoDrawerOpen] = useState(false);
  const [taskDrawerOpen, setTaskDrawerOpen] = useState(false);
  const [messageDrawerOpen, setMessageDrawerOpen] = useState(false);
  const [documentsDrawerOpen, setDocumentsDrawerOpen] = useState(false);
  const [dashboardDrawerOpen, setDashboardDrawerOpen] = useState(false);
  const [editDrawerOpen, setEditDrawerOpen] = useState(false);

  const { data: jobs, isLoading: jobsLoading } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const { data: favorites, isLoading: favoritesLoading } = useQuery<FavoriteJob[]>({
    queryKey: ["/api/jobs/favorites"],
    enabled: !!user,
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const { data: allTimeEntries, isLoading: timeEntriesLoading } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries"],
  });

  const { data: allEmails, isLoading: emailsLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails"],
  });

  const { data: jobBudget } = useQuery<JobBudget>({
    queryKey: ["/api/job-budgets/job", jobtreadId],
    queryFn: async () => {
      const res = await fetch(`/api/job-budgets/job/${encodeURIComponent(jobtreadId!)}`);
      if (!res.ok) {
        if (res.status === 404) return null;
        throw new Error("Failed to fetch budget");
      }
      return res.json();
    },
    enabled: !!jobtreadId,
  });

  const { data: purchaseOrders } = useQuery<PurchaseOrder[]>({
    queryKey: ["/api/purchase-orders"],
  });

  const { data: workOrders } = useQuery<JobOrder[]>({
    queryKey: ["/api/work-orders"],
  });

  const { data: vendors } = useQuery<{ jobtreadId: string; name: string }[]>({
    queryKey: ["/api/jobtread/cached-vendors"],
  });

  const job = useMemo(() => {
    if (!jobs || !jobtreadId) return null;
    return jobs.find(j => j.jobtreadId === jobtreadId) || null;
  }, [jobs, jobtreadId]);

  const isFavorite = useMemo(() => {
    if (!favorites || !jobtreadId) return false;
    return favorites.some(f => f.jobId === jobtreadId);
  }, [favorites, jobtreadId]);

  const linkedInvoices = useMemo(() => {
    if (!allEmails || !jobtreadId) return [];
    return allEmails.filter(email => email.jobtreadJobId === jobtreadId);
  }, [allEmails, jobtreadId]);

  const jobTimeEntries = useMemo(() => {
    if (!allTimeEntries || !jobtreadId) return [];
    return allTimeEntries.filter(entry => entry.jobId === jobtreadId);
  }, [allTimeEntries, jobtreadId]);

  const jobPurchaseOrders = useMemo(() => {
    if (!purchaseOrders || !jobtreadId) return [];
    return purchaseOrders.filter(po => po.jobId === jobtreadId);
  }, [purchaseOrders, jobtreadId]);

  const jobWorkOrders = useMemo(() => {
    if (!workOrders || !jobtreadId) return [];
    return workOrders.filter(wo => wo.jobId === jobtreadId);
  }, [workOrders, jobtreadId]);

  const employeeMap = useMemo(() => {
    if (!employees) return new Map<number, Employee>();
    return new Map(employees.map((e) => [e.id, e]));
  }, [employees]);

  const getEmployeeName = (employeeId: number): string => {
    const employee = employeeMap.get(employeeId);
    if (!employee) return `Employee #${employeeId}`;
    return `${employee.firstName} ${employee.lastName}`;
  };

  const getHourlyRate = (employeeId: number): number => {
    const employee = employeeMap.get(employeeId);
    return employee?.hourlyRate || 0;
  };

  const linkedVendors = useMemo(() => {
    if (!vendors || !linkedInvoices) return [];
    const vendorIds = new Set(linkedInvoices.map(inv => inv.jobtreadVendorId).filter(Boolean));
    return vendors.filter(v => vendorIds.has(v.jobtreadId));
  }, [vendors, linkedInvoices]);

  const costSummary = useMemo(() => {
    const laborCost = jobTimeEntries.reduce((sum, entry) => {
      const hours = entry.totalHours || 0;
      const rate = getHourlyRate(entry.employeeId);
      return sum + (hours * rate);
    }, 0);

    const materialCost = linkedInvoices
      .filter(inv => inv.status === "approved")
      .reduce((sum, inv) => sum + (inv.total || 0), 0);

    return {
      laborCost,
      materialCost,
      totalCost: laborCost + materialCost,
    };
  }, [jobTimeEntries, linkedInvoices, employeeMap]);

  const financialMetrics = useMemo(() => {
    const approvedPrice = jobBudget?.totalBudget || 0;
    const collected = linkedInvoices
      .filter(inv => inv.paymentStatus === "paid")
      .reduce((sum, inv) => sum + (inv.paidAmount || inv.total || 0), 0);
    const remainingBalance = approvedPrice - collected;
    const costToComplete = (jobBudget?.materialsBudget || 0) + (jobBudget?.laborBudget || 0) - costSummary.totalCost;
    const projectedProfit = approvedPrice - costSummary.totalCost;
    const projectedMargin = approvedPrice > 0 ? (projectedProfit / approvedPrice) * 100 : 0;

    return {
      approvedPrice,
      collected,
      remainingBalance,
      costToComplete: Math.max(0, costToComplete),
      projectedProfit,
      projectedMargin,
    };
  }, [jobBudget, linkedInvoices, costSummary]);

  const pendingCounts = useMemo(() => {
    return {
      pendingVendorOrders: jobPurchaseOrders.filter(po => po.status === "pending" || po.status === "ordered").length,
      billsToReview: linkedInvoices.filter(inv => inv.status === "pending" || inv.status === "draft").length,
      pastDueTasks: 0,
    };
  }, [jobPurchaseOrders, linkedInvoices]);

  const activityFeed = useMemo((): ActivityItem[] => {
    const items: ActivityItem[] = [];

    jobTimeEntries.forEach(entry => {
      if (entry.clockIn) {
        items.push({
          id: `time-in-${entry.id}`,
          type: "time_entry",
          title: `Clocked In (${(entry as any).entryType || "Standard"})`,
          description: getEmployeeName(entry.employeeId),
          timestamp: new Date(entry.clockIn),
          user: getEmployeeName(entry.employeeId),
          status: "clock_in",
        });
      }
      if (entry.clockOut) {
        items.push({
          id: `time-out-${entry.id}`,
          type: "time_entry",
          title: `Clocked Out (${(entry as any).entryType || "Standard"})`,
          description: `${getEmployeeName(entry.employeeId)} - ${entry.totalHours?.toFixed(2) || 0} hrs`,
          timestamp: new Date(entry.clockOut),
          user: getEmployeeName(entry.employeeId),
          status: "clock_out",
        });
      }
    });

    linkedInvoices.forEach(inv => {
      items.push({
        id: `invoice-${inv.id}`,
        type: "expense",
        title: `${inv.vendorName || "Vendor"} Expense ${inv.invoiceNumber || ""}`,
        description: `Invoice ${inv.status || "pending"}`,
        amount: inv.total || 0,
        timestamp: inv.receivedAt ? new Date(inv.receivedAt) : new Date(inv.createdAt),
        user: inv.approvedBy || undefined,
      });

      if (inv.paymentStatus === "paid" && inv.paidDate) {
        items.push({
          id: `payment-${inv.id}`,
          type: "payment",
          title: `Payment applied to ${inv.vendorName || "Vendor"} Expense ${inv.invoiceNumber || ""}`,
          description: `Payment confirmed`,
          amount: inv.paidAmount || inv.total || 0,
          timestamp: new Date(inv.paidDate),
        });
      }
    });

    jobPurchaseOrders.forEach(po => {
      items.push({
        id: `po-${po.id}`,
        type: "purchase_order",
        title: `${po.vendorName || "Vendor"} Purchase Order`,
        description: `PO #${po.poNumber || po.id} - ${po.status || "pending"}`,
        amount: (po as any).totalAmount || po.subtotal || 0,
        timestamp: new Date(po.createdAt),
      });
    });

    jobWorkOrders.forEach(wo => {
      items.push({
        id: `wo-${wo.id}`,
        type: "work_order",
        title: `Work Order ${wo.orderNumber || wo.id}`,
        description: wo.title || "Work order created",
        timestamp: new Date(wo.createdAt),
      });
    });

    return items.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  }, [jobTimeEntries, linkedInvoices, jobPurchaseOrders, jobWorkOrders, employeeMap]);

  const groupedActivities = useMemo(() => {
    const groups: { date: string; dateKey: string; items: ActivityItem[] }[] = [];
    let currentDateKey = "";
    
    activityFeed.forEach(item => {
      const dateKey = item.timestamp.toDateString();
      if (dateKey !== currentDateKey) {
        currentDateKey = dateKey;
        groups.push({
          date: formatDateShort(item.timestamp),
          dateKey,
          items: [item],
        });
      } else {
        groups[groups.length - 1].items.push(item);
      }
    });
    
    return groups;
  }, [activityFeed]);

  const addFavoriteMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await apiRequest("POST", `/api/jobs/${encodeURIComponent(jobId)}/favorite`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs/favorites"] });
      toast({
        title: "Added to Favorites",
        description: "Job has been added to your favorites.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add favorite.",
        variant: "destructive",
      });
    },
  });

  const removeFavoriteMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await apiRequest("DELETE", `/api/jobs/${encodeURIComponent(jobId)}/favorite`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs/favorites"] });
      toast({
        title: "Removed from Favorites",
        description: "Job has been removed from your favorites.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove favorite.",
        variant: "destructive",
      });
    },
  });

  const updateJobSettingsMutation = useMutation({
    mutationFn: async (settings: { travelApplies?: boolean; geofenceRadiusMeters?: number }) => {
      const res = await apiRequest("PATCH", `/api/jobtread/jobs/${encodeURIComponent(jobtreadId!)}/settings`, settings);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      toast({
        title: "Settings Updated",
        description: "Job settings have been saved.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update settings.",
        variant: "destructive",
      });
    },
  });

  const geocodeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/jobtread/jobs/${encodeURIComponent(jobtreadId!)}/geocode`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      toast({
        title: "Geofence Set",
        description: "Geofence coordinates have been set from the job address.",
      });
    },
    onError: (error) => {
      toast({
        title: "Geocoding Failed",
        description: error.message || "Could not get coordinates for the address.",
        variant: "destructive",
      });
    },
  });

  const geocodeJobAddress = () => {
    if (!jobtreadId || !job?.address) return;
    geocodeMutation.mutate();
  };

  const editJobSchema = z.object({
    name: z.string().min(1, "Job name is required"),
    number: z.string().optional(),
    status: z.enum(["Lead", "Needs Estimate", "Quoted", "Sold", "Complete"]).optional().nullable(),
    customerName: z.string().optional(),
    customerEmail: z.string().email("Invalid email").optional().or(z.literal("")),
    customerPhone: z.string().optional(),
    address: z.string().optional(),
    travelApplies: z.boolean(),
    geofenceRadiusMeters: z.coerce.number().int().min(10).max(5000),
  });

  type EditJobFormData = z.infer<typeof editJobSchema>;

  const editJobForm = useForm<EditJobFormData>({
    resolver: zodResolver(editJobSchema),
    defaultValues: {
      name: "",
      number: "",
      status: null,
      customerName: "",
      customerEmail: "",
      customerPhone: "",
      address: "",
      travelApplies: true,
      geofenceRadiusMeters: 100,
    },
  });

  useEffect(() => {
    if (job && editDrawerOpen) {
      editJobForm.reset({
        name: job.name || "",
        number: job.number || "",
        status: (job.status as "Lead" | "Needs Estimate" | "Quoted" | "Sold" | "Complete" | null) || null,
        customerName: job.customerName || "",
        customerEmail: job.customerEmail || "",
        customerPhone: job.customerPhone || "",
        address: job.address || "",
        travelApplies: job.travelApplies ?? true,
        geofenceRadiusMeters: job.geofenceRadiusMeters || 100,
      });
    }
  }, [job, editDrawerOpen]);

  const updateJobMutation = useMutation({
    mutationFn: async (data: EditJobFormData) => {
      const res = await apiRequest("PATCH", `/api/jobtread/jobs/${encodeURIComponent(jobtreadId!)}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      setEditDrawerOpen(false);
      toast({
        title: "Job Updated",
        description: "Job details have been saved successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update job.",
        variant: "destructive",
      });
    },
  });

  const handleEditJobSubmit = (data: EditJobFormData) => {
    updateJobMutation.mutate(data);
  };

  const toggleFavorite = () => {
    if (!jobtreadId) return;
    if (isFavorite) {
      removeFavoriteMutation.mutate(jobtreadId);
    } else {
      addFavoriteMutation.mutate(jobtreadId);
    }
  };

  const handleSendMessage = () => {
    if (!messageBody.trim()) return;
    toast({
      title: "Message Sent",
      description: "Your message has been added to the activity feed.",
    });
    setMessageSubject("");
    setMessageBody("");
  };

  const isLoading = jobsLoading || favoritesLoading;
  const isToggling = addFavoriteMutation.isPending || removeFavoriteMutation.isPending;

  if (isLoading) {
    return (
      <div className="flex flex-col h-full">
        <div className="p-4 border-b">
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="flex flex-1 overflow-hidden">
          <div className="w-64 border-r p-4 space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
          <div className="flex-1 p-4">
            <Skeleton className="h-full w-full" />
          </div>
          <div className="w-72 border-l p-4 space-y-4">
            <Skeleton className="h-32 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <Building2 className="h-8 w-8 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold mb-2" data-testid="text-not-found">
            Job Not Found
          </h2>
          <p className="text-muted-foreground max-w-md mb-4">
            The job you're looking for doesn't exist or may have been removed.
          </p>
          <Button asChild data-testid="button-back-to-jobs">
            <Link href="/jobs">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Jobs
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full animate-fade-in">
      <div className="border-b bg-background sticky top-0 z-10">
        <div className="flex items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <Button variant="ghost" size="icon" asChild data-testid="button-back">
              <Link href="/jobs">
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </Button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="jt-breadcrumb" data-testid="text-job-number">
                  {job.number ? `JOB ${job.number}` : "JOB"}
                </span>
                <span className="text-muted-foreground">/</span>
                <span className="text-sm text-muted-foreground truncate" data-testid="text-job-address">
                  {job.address || job.name}
                </span>
              </div>
              <h1 className="text-lg font-semibold truncate" data-testid="text-job-name">
                {job.name}
              </h1>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 flex-wrap">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setEditDrawerOpen(true)}
              data-testid="button-edit-job"
            >
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              variant={isFavorite ? "default" : "ghost"}
              size="icon"
              onClick={toggleFavorite}
              disabled={isToggling || !user}
              className={`toggle-elevate ${isFavorite ? 'toggle-elevated' : ''}`}
              data-testid="button-toggle-favorite"
            >
              <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
            </Button>
            <Separator orientation="vertical" className="h-6 hidden sm:block" />
            <div className="hidden sm:flex items-center gap-1 flex-wrap">
              <Button variant="ghost" size="sm" data-testid="button-add-message" onClick={() => setMessageDrawerOpen(true)}>
                <MessageSquare className="h-4 w-4 mr-1" />
                Message
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-add-document" onClick={() => setLocation("/upload-invoice")}>
                <Upload className="h-4 w-4 mr-1" />
                Document
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-add-task" onClick={() => setTaskDrawerOpen(true)}>
                <CheckSquare className="h-4 w-4 mr-1" />
                Task
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-add-todo" onClick={() => setTaskDrawerOpen(true)}>
                <ListTodo className="h-4 w-4 mr-1" />
                To-Do
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-add-daily-log" onClick={() => setDailyLogDrawerOpen(true)}>
                <ClipboardList className="h-4 w-4 mr-1" />
                Daily Log
              </Button>
              <Button variant="ghost" size="sm" data-testid="button-add-time-entry" onClick={() => setLocation("/time-clock")}>
                <Timer className="h-4 w-4 mr-1" />
                Time Entry
              </Button>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-4 px-4 py-3 border-t bg-muted/30 overflow-x-auto">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => setDashboardDrawerOpen(true)}
            data-testid="button-open-dashboard"
            className="flex-shrink-0"
          >
            <TrendingUp className="h-4 w-4 mr-1" />
            Dashboard
          </Button>
          <Separator orientation="vertical" className="h-8" />
          <FinancialMetricCard 
            label="Approved Price" 
            value={formatCurrencyCompact(financialMetrics.approvedPrice)} 
            testId="metric-approved-price"
          />
          <FinancialMetricCard 
            label="Collected" 
            value={formatCurrencyCompact(financialMetrics.collected)} 
            variant="positive"
            testId="metric-collected"
          />
          <FinancialMetricCard 
            label="Remaining Balance" 
            value={formatCurrencyCompact(financialMetrics.remainingBalance)} 
            testId="metric-remaining"
          />
          <FinancialMetricCard 
            label="Cost to Complete" 
            value={formatCurrencyCompact(financialMetrics.costToComplete)} 
            testId="metric-cost-to-complete"
          />
          <FinancialMetricCard 
            label="Projected Profit" 
            value={formatCurrencyCompact(financialMetrics.projectedProfit)} 
            variant={financialMetrics.projectedProfit >= 0 ? "positive" : "negative"}
            testId="metric-projected-profit"
          />
          <FinancialMetricCard 
            label="Projected Margin" 
            value={`${financialMetrics.projectedMargin.toFixed(1)}%`} 
            variant={financialMetrics.projectedMargin >= 0 ? "positive" : "negative"}
            testId="metric-projected-margin"
          />
        </div>
      </div>

      <Tabs defaultValue="overview" className="flex-1 flex flex-col overflow-hidden">
        <div className="px-4 py-2 border-b">
          <TabsList data-testid="tabs-job-navigation">
            <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
            <TabsTrigger value="takeoffs" data-testid="tab-takeoffs">Takeoffs</TabsTrigger>
            <TabsTrigger value="estimating" data-testid="tab-estimating">Estimating</TabsTrigger>
            <TabsTrigger value="budget" data-testid="tab-budget">Budget</TabsTrigger>
            <TabsTrigger value="orders" data-testid="tab-orders">Orders</TabsTrigger>
            <TabsTrigger value="documents" data-testid="tab-documents">Documents</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="overview" className="flex-1 overflow-hidden mt-0">
          <div className="flex flex-1 h-full overflow-hidden">
        <div className={`border-r bg-background transition-all duration-300 ${leftPanelOpen ? 'w-64' : 'w-12'} flex-shrink-0 hidden lg:block`}>
          <ScrollArea className="h-full">
            <div className="p-3 space-y-4">
              <Collapsible open={leftPanelOpen} onOpenChange={setLeftPanelOpen}>
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="w-full justify-between" data-testid="button-toggle-left-panel">
                    {leftPanelOpen && <span className="text-sm font-medium">Job {job.number || ""}</span>}
                    {leftPanelOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent className="space-y-4 mt-3">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">Status</span>
                      <Badge variant={getStatusBadgeVariant(job.status)} data-testid="badge-job-status">
                        {job.status || "Unknown"}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-muted-foreground">Job Type</span>
                      <Badge variant="outline" data-testid="badge-job-type">Domestic</Badge>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Checkbox id="finalized-admin" data-testid="checkbox-finalized-admin" />
                      <label htmlFor="finalized-admin" className="text-xs cursor-pointer">
                        Finalized job admin
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox id="final-invoice" data-testid="checkbox-final-invoice" />
                      <label htmlFor="final-invoice" className="text-xs cursor-pointer">
                        Final invoice paid
                      </label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Checkbox id="scope-works" data-testid="checkbox-scope-works" />
                      <label htmlFor="scope-works" className="text-xs cursor-pointer">
                        Scope of works
                      </label>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">START</span>
                      <span className="font-medium" data-testid="text-start-date">-</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">END</span>
                      <span className="font-medium" data-testid="text-end-date">-</span>
                    </div>
                  </div>

                  <Separator />

                  <Collapsible open={accessOpen} onOpenChange={setAccessOpen}>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="sm" className="w-full justify-between p-0 h-auto" data-testid="button-toggle-access">
                        <span className="jt-section-header">JOB ACCESS</span>
                        {accessOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="mt-3 space-y-3">
                      <div>
                        <span className="text-xs text-muted-foreground uppercase tracking-wide">Customer</span>
                        <div className="flex items-center gap-2 mt-1.5">
                          <Avatar className="h-7 w-7">
                            <AvatarFallback className="text-xs bg-primary/10 text-primary">
                              {getInitials(job.customerName || "C")}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-sm truncate" data-testid="text-customer-name">
                            {job.customerName || "No customer"}
                          </span>
                        </div>
                      </div>
                      <div>
                        <span className="text-xs text-muted-foreground uppercase tracking-wide">Internal</span>
                        <div className="space-y-1.5 mt-1.5">
                          {employees && employees.slice(0, 3).map(emp => (
                            <div key={emp.id} className="flex items-center gap-2">
                              <Avatar className="h-7 w-7">
                                <AvatarFallback className="text-xs">
                                  {getInitials(`${emp.firstName} ${emp.lastName}`)}
                                </AvatarFallback>
                              </Avatar>
                              <div className="min-w-0">
                                <span className="text-sm truncate block">{emp.firstName} {emp.lastName}</span>
                                <span className="text-xs text-muted-foreground">{emp.role || "Team Member"}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </CollapsibleContent>
                  </Collapsible>

                  <Separator />

                  <Collapsible open={vendorsOpen} onOpenChange={setVendorsOpen}>
                    <CollapsibleTrigger asChild>
                      <Button variant="ghost" size="sm" className="w-full justify-between p-0 h-auto" data-testid="button-toggle-vendors">
                        <span className="jt-section-header">VENDORS</span>
                        {vendorsOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                      </Button>
                    </CollapsibleTrigger>
                    <CollapsibleContent className="mt-3 space-y-2">
                      {linkedVendors.length > 0 ? (
                        linkedVendors.map(vendor => (
                          <div key={vendor.jobtreadId} className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded bg-accent/10 flex items-center justify-center">
                              <Truck className="h-3 w-3 text-accent" />
                            </div>
                            <span className="text-sm truncate" data-testid={`text-vendor-${vendor.jobtreadId}`}>
                              {vendor.name}
                            </span>
                          </div>
                        ))
                      ) : (
                        <p className="text-xs text-muted-foreground">No vendors linked</p>
                      )}
                    </CollapsibleContent>
                  </Collapsible>
                </CollapsibleContent>
              </Collapsible>
            </div>
          </ScrollArea>
        </div>

        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <div className="p-4 border-b space-y-3">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="text-xs">
                <ExternalLink className="h-3 w-3 mr-1" />
                Internal Rules
              </Badge>
              <Button variant="ghost" size="sm" className="text-xs h-7" data-testid="button-add-rule">
                + Add
              </Button>
            </div>
            <div className="space-y-2">
              <Input 
                placeholder="Subject" 
                value={messageSubject}
                onChange={(e) => setMessageSubject(e.target.value)}
                className="text-sm"
                data-testid="input-message-subject"
              />
              <Textarea 
                placeholder="Message"
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                rows={3}
                className="resize-none text-sm"
                data-testid="input-message-body"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="icon" data-testid="button-attach-file">
                    <Upload className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" data-testid="button-attach-image">
                    <Image className="h-4 w-4" />
                  </Button>
                </div>
                <Button 
                  onClick={handleSendMessage} 
                  disabled={!messageBody.trim()}
                  data-testid="button-send-message"
                >
                  <Send className="h-4 w-4 mr-2" />
                  Send
                </Button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 px-4 py-2 border-b">
            <span className="jt-section-header">ACTIVITY</span>
            <Button variant="ghost" size="sm" className="h-7" data-testid="button-filter-activity">
              <Filter className="h-3 w-3 mr-1" />
              Filters
            </Button>
          </div>

          <ScrollArea className="flex-1">
            <div className="p-4">
              {timeEntriesLoading || emailsLoading ? (
                <div className="space-y-4">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex gap-3">
                      <Skeleton className="h-8 w-8 rounded-full" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-48" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : activityFeed.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-3">
                    <Clock className="h-6 w-6 text-muted-foreground" />
                  </div>
                  <p className="text-muted-foreground" data-testid="text-no-activity">
                    No activity for this job yet
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {groupedActivities.map(group => (
                    <div key={group.dateKey}>
                      <DateSeparator date={group.date} />
                      <div className="divide-y">
                        {group.items.map(item => (
                          <ActivityItemCard key={item.id} item={item} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        </div>

        <div className="w-72 border-l bg-background flex-shrink-0 hidden lg:block">
          <ScrollArea className="h-full">
            <div className="p-4 space-y-4">
              <div>
                <span className="jt-section-header">JOB CREATED</span>
                <p className="text-sm mt-1" data-testid="text-job-created">
                  {job.createdAt ? formatDateDisplay(job.createdAt) : "-"}
                </p>
              </div>

              <Separator />

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Package className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Pending Vendor Orders</span>
                  </div>
                  <Badge variant="outline" data-testid="badge-pending-orders">
                    {pendingCounts.pendingVendorOrders}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Bills to Review</span>
                  </div>
                  <Badge variant={pendingCounts.billsToReview > 0 ? "destructive" : "outline"} data-testid="badge-bills-review">
                    {pendingCounts.billsToReview}
                  </Badge>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm">Past Due Tasks</span>
                  </div>
                  <Badge variant="outline" data-testid="badge-past-due">
                    {pendingCounts.pastDueTasks}
                  </Badge>
                </div>
              </div>

              <Separator />

              <div>
                <span className="jt-section-header">LOCATION</span>
                <div className="mt-2 rounded-md overflow-hidden border bg-muted/50 h-40 flex items-center justify-center">
                  <div className="text-center">
                    <MapPinned className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                    <p className="text-xs text-muted-foreground px-4">
                      {job.address || "No address specified"}
                    </p>
                  </div>
                </div>
                <Button variant="ghost" className="text-xs p-0 h-auto mt-1" data-testid="link-view-map">
                  View larger map
                </Button>
              </div>

              <Separator />

              <div>
                <span className="jt-section-header">WEATHER</span>
                <div className="flex items-center gap-3 mt-2">
                  <Sun className="h-6 w-6 text-yellow-500" />
                  <div>
                    <p className="text-sm font-medium">Sunny</p>
                    <p className="text-xs text-muted-foreground">25°C / 15°C</p>
                  </div>
                </div>
              </div>

              <Separator />

              <div>
                <span className="jt-section-header">ENTRY CODE</span>
                <Input 
                  placeholder="Entry code"
                  value={entryCode}
                  onChange={(e) => setEntryCode(e.target.value)}
                  className="mt-2 text-sm"
                  data-testid="input-entry-code"
                />
              </div>

              <Separator />

              <div>
                <span className="jt-section-header">NOTES</span>
                <Textarea 
                  placeholder="Add notes about this job..."
                  value={jobNotes}
                  onChange={(e) => setJobNotes(e.target.value)}
                  rows={4}
                  className="mt-2 resize-none text-sm"
                  data-testid="input-job-notes"
                />
              </div>

              <Separator />

              <div>
                <span className="jt-section-header">GEOFENCING & TRAVEL</span>
                <div className="mt-3 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-muted-foreground" />
                      <Label htmlFor="travel-applies" className="text-sm cursor-pointer">
                        Travel tracking applies
                      </Label>
                    </div>
                    <Checkbox
                      id="travel-applies"
                      checked={job.travelApplies ?? true}
                      onCheckedChange={(checked) => {
                        updateJobSettingsMutation.mutate({ travelApplies: !!checked });
                      }}
                      disabled={updateJobSettingsMutation.isPending}
                      data-testid="checkbox-travel-applies"
                    />
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <MapPinned className="h-4 w-4 text-muted-foreground" />
                      <Label className="text-sm">Geofence Radius</Label>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={50}
                        max={5000}
                        value={job.geofenceRadiusMeters ?? 100}
                        onChange={(e) => {
                          const val = parseInt(e.target.value) || 100;
                          updateJobSettingsMutation.mutate({ geofenceRadiusMeters: val });
                        }}
                        className="w-24 text-sm"
                        data-testid="input-geofence-radius"
                      />
                      <span className="text-sm text-muted-foreground">meters</span>
                    </div>
                  </div>

                  <div className="p-3 bg-muted/50 rounded-md">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <AlertCircle className="h-3 w-3" />
                      <span>
                        {(job.geofenceLat && job.geofenceLng)
                          ? `Geofence set at ${job.geofenceLat.toFixed(6)}, ${job.geofenceLng.toFixed(6)}`
                          : "No geofence coordinates set"
                        }
                      </span>
                    </div>
                    {job.address && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="mt-2 w-full"
                        onClick={() => geocodeJobAddress()}
                        disabled={geocodeMutation.isPending}
                        data-testid="button-set-geofence"
                      >
                        {geocodeMutation.isPending ? "Setting..." : "Set Geofence from Address"}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </ScrollArea>
        </div>
        </div>
        </TabsContent>

        <TabsContent value="takeoffs" className="flex-1 overflow-auto mt-0">
          <div className="flex flex-col items-center justify-center py-16 text-center" data-testid="tab-content-takeoffs">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Ruler className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Digital Takeoffs</h3>
            <p className="text-muted-foreground max-w-md mb-6">
              Upload and measure job plans. Take accurate measurements directly from your digital blueprints.
            </p>
            <Button data-testid="button-upload-plans" onClick={() => setTakeoffDrawerOpen(true)}>
              <Upload className="h-4 w-4 mr-2" />
              Upload Plans
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="estimating" className="flex-1 overflow-auto mt-0">
          <div className="flex flex-col items-center justify-center py-16 text-center" data-testid="tab-content-estimating">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <Calculator className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-2">Job Estimating</h3>
            <p className="text-muted-foreground max-w-md mb-6">
              Build quotes for this job. Create detailed estimates with materials, labor, and markup.
            </p>
            <Button data-testid="button-create-quote" onClick={() => setQuoteDrawerOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Create Quote
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="budget" className="flex-1 overflow-auto mt-0">
          <div className="p-6" data-testid="tab-content-budget">
            {jobBudget ? (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">Budget Overview</h3>
                  <Button variant="outline" data-testid="button-edit-budget" onClick={() => setBudgetDrawerOpen(true)}>
                    Edit Budget
                  </Button>
                </div>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">Total Budget</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold" data-testid="text-total-budget">
                        {formatCurrency(jobBudget.totalBudget)}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">Labor Budget</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold" data-testid="text-labor-budget">
                        {formatCurrency(jobBudget.laborBudget)}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">Materials Budget</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold" data-testid="text-materials-budget">
                        {formatCurrency(jobBudget.materialsBudget)}
                      </p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">Spent to Date</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-2xl font-bold" data-testid="text-spent-to-date">
                        {formatCurrency(costSummary.totalCost)}
                      </p>
                    </CardContent>
                  </Card>
                </div>
                {jobBudget.notes && (
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground">Budget Notes</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm" data-testid="text-budget-notes">{jobBudget.notes}</p>
                    </CardContent>
                  </Card>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                  <CircleDollarSign className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="text-lg font-semibold mb-2">No Budget Set</h3>
                <p className="text-muted-foreground max-w-md mb-6">
                  Create a budget to track costs and profitability for this job.
                </p>
                <Button data-testid="button-create-budget" onClick={() => setBudgetDrawerOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Create Budget
                </Button>
              </div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="orders" className="flex-1 overflow-auto mt-0">
          <div className="p-6 space-y-6" data-testid="tab-content-orders">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Purchase Orders</h3>
                <Button data-testid="button-add-purchase-order" onClick={() => setPoDrawerOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add PO
                </Button>
              </div>
              {jobPurchaseOrders.length > 0 ? (
                <div className="space-y-2">
                  {jobPurchaseOrders.map((po) => (
                    <Card key={po.id} className="hover-elevate" data-testid={`card-po-${po.id}`}>
                      <CardContent className="flex items-center justify-between py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center">
                            <Package className="h-5 w-5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="font-medium" data-testid={`text-po-number-${po.id}`}>
                              PO #{po.poNumber || po.id}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {po.vendorName || "Unknown Vendor"}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold" data-testid={`text-po-amount-${po.id}`}>
                            {formatCurrency((po as any).totalAmount || po.subtotal)}
                          </p>
                          <Badge variant={po.status === "approved" ? "default" : "outline"} data-testid={`badge-po-status-${po.id}`}>
                            {po.status || "Pending"}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                    <Package className="h-8 w-8 text-muted-foreground mb-2" />
                    <p className="text-muted-foreground" data-testid="text-no-purchase-orders">
                      No purchase orders for this job
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>

            <Separator />

            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Work Orders</h3>
                <Button data-testid="button-add-work-order" onClick={() => setWoDrawerOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add WO
                </Button>
              </div>
              {jobWorkOrders.length > 0 ? (
                <div className="space-y-2">
                  {jobWorkOrders.map((wo) => (
                    <Card key={wo.id} className="hover-elevate" data-testid={`card-wo-${wo.id}`}>
                      <CardContent className="flex items-center justify-between py-4">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center">
                            <ClipboardList className="h-5 w-5 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="font-medium" data-testid={`text-wo-number-${wo.id}`}>
                              WO #{wo.orderNumber || wo.id}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {wo.title || "Work Order"}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <Badge variant={wo.status === "completed" ? "default" : "outline"} data-testid={`badge-wo-status-${wo.id}`}>
                            {wo.status || "Pending"}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-8 text-center">
                    <ClipboardList className="h-8 w-8 text-muted-foreground mb-2" />
                    <p className="text-muted-foreground" data-testid="text-no-work-orders">
                      No work orders for this job
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="documents" className="flex-1 overflow-auto mt-0">
          <div className="p-6" data-testid="tab-content-documents">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-semibold">Documents</h3>
                <p className="text-sm text-muted-foreground">Plans, photos, and files for this job</p>
              </div>
              <Button data-testid="button-open-documents" onClick={() => setDocumentsDrawerOpen(true)}>
                <FolderOpen className="h-4 w-4 mr-2" />
                Manage Documents
              </Button>
            </div>
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                <FolderOpen className="h-12 w-12 text-muted-foreground/50 mb-4" />
                <p className="text-muted-foreground mb-4">
                  Upload and organize job documents, plans, and photos
                </p>
                <Button variant="outline" onClick={() => setDocumentsDrawerOpen(true)} data-testid="button-upload-documents">
                  <Plus className="h-4 w-4 mr-2" />
                  Add Documents
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {job && (
        <>
          <DailyLogDrawer
            open={dailyLogDrawerOpen}
            onOpenChange={setDailyLogDrawerOpen}
            jobId={job.id}
            jobName={job.name || "Job"}
          />
          <TakeoffDrawer
            open={takeoffDrawerOpen}
            onOpenChange={setTakeoffDrawerOpen}
            jobId={job.id}
            jobName={job.name || "Job"}
            jobtreadId={job.jobtreadId || undefined}
          />
          <QuoteDrawer
            open={quoteDrawerOpen}
            onOpenChange={setQuoteDrawerOpen}
            jobId={job.id}
            jobName={job.name || "Job"}
            customerName={job.customerName || undefined}
          />
          <BudgetDrawer
            open={budgetDrawerOpen}
            onOpenChange={setBudgetDrawerOpen}
            jobId={job.jobtreadId || String(job.id)}
            jobName={job.name || "Job"}
          />
          <PurchaseOrderDrawer
            open={poDrawerOpen}
            onOpenChange={setPoDrawerOpen}
            jobId={job.id}
            jobName={job.name || "Job"}
          />
          <WorkOrderDrawer
            open={woDrawerOpen}
            onOpenChange={setWoDrawerOpen}
            jobId={job.id}
            jobName={job.name || "Job"}
          />
          <TaskDrawer
            open={taskDrawerOpen}
            onOpenChange={setTaskDrawerOpen}
            jobId={job.id}
            jobName={job.name || "Job"}
          />
          <MessageDrawer
            open={messageDrawerOpen}
            onOpenChange={setMessageDrawerOpen}
            jobId={job.id}
            jobName={job.name || "Job"}
          />
          <DocumentsDrawer
            open={documentsDrawerOpen}
            onOpenChange={setDocumentsDrawerOpen}
            jobId={job.jobtreadId || String(job.id)}
            jobName={job.name || "Job"}
          />
          <JobDashboardDrawer
            open={dashboardDrawerOpen}
            onOpenChange={setDashboardDrawerOpen}
            jobId={job.id}
            jobtreadId={job.jobtreadId || undefined}
            jobName={job.name || "Job"}
          />
        </>
      )}

      <Sheet open={editDrawerOpen} onOpenChange={setEditDrawerOpen}>
        <SheetContent className="sm:max-w-md overflow-y-auto" data-testid="sheet-edit-job">
          <SheetHeader>
            <SheetTitle>Edit Job</SheetTitle>
            <SheetDescription>
              Update job details and settings
            </SheetDescription>
          </SheetHeader>
          <Form {...editJobForm}>
            <form onSubmit={editJobForm.handleSubmit(handleEditJobSubmit)} className="space-y-4 py-4">
              <FormField
                control={editJobForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job Name *</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter job name" 
                        {...field} 
                        data-testid="input-job-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editJobForm.control}
                name="number"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Job Number</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter job number" 
                        {...field} 
                        value={field.value || ""}
                        data-testid="input-job-number"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editJobForm.control}
                name="status"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Status</FormLabel>
                    <Select 
                      onValueChange={field.onChange} 
                      value={field.value || ""}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-job-status">
                          <SelectValue placeholder="Select status" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="Lead" data-testid="select-item-lead">Lead</SelectItem>
                        <SelectItem value="Needs Estimate" data-testid="select-item-needs-estimate">Needs Estimate</SelectItem>
                        <SelectItem value="Quoted" data-testid="select-item-quoted">Quoted</SelectItem>
                        <SelectItem value="Sold" data-testid="select-item-sold">Sold</SelectItem>
                        <SelectItem value="Complete" data-testid="select-item-complete">Complete</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editJobForm.control}
                name="customerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Name</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter customer name" 
                        {...field} 
                        value={field.value || ""}
                        data-testid="input-customer-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editJobForm.control}
                name="customerEmail"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Email</FormLabel>
                    <FormControl>
                      <Input 
                        type="email"
                        placeholder="Enter customer email" 
                        {...field} 
                        value={field.value || ""}
                        data-testid="input-customer-email"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editJobForm.control}
                name="customerPhone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Phone</FormLabel>
                    <FormControl>
                      <Input 
                        type="tel"
                        placeholder="Enter customer phone" 
                        {...field} 
                        value={field.value || ""}
                        data-testid="input-customer-phone"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editJobForm.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter job address" 
                        {...field} 
                        value={field.value || ""}
                        data-testid="input-job-address"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={editJobForm.control}
                name="travelApplies"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel>Travel Applies</FormLabel>
                      <p className="text-xs text-muted-foreground">
                        Track travel time for this job
                      </p>
                    </div>
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                        data-testid="switch-travel-applies"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <FormField
                control={editJobForm.control}
                name="geofenceRadiusMeters"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Geofence Radius (meters)</FormLabel>
                    <FormControl>
                      <Input 
                        type="number"
                        min={10}
                        max={5000}
                        placeholder="100" 
                        {...field}
                        data-testid="input-geofence-radius"
                      />
                    </FormControl>
                    <p className="text-xs text-muted-foreground">
                      Radius for on-site detection (10-5000m)
                    </p>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-2 pt-4">
                <Button 
                  type="button" 
                  variant="outline" 
                  className="flex-1"
                  onClick={() => setEditDrawerOpen(false)}
                  data-testid="button-cancel-edit"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  className="flex-1"
                  disabled={updateJobMutation.isPending}
                  data-testid="button-save-job"
                >
                  {updateJobMutation.isPending ? "Saving..." : "Save"}
                </Button>
              </div>
            </form>
          </Form>
        </SheetContent>
      </Sheet>
    </div>
  );
}
