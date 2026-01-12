import { useState, useMemo, memo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { AnimatedCounter, AnimatedCurrency } from "@/components/animated-counter";
import { staggerContainer, cardVariant } from "@/lib/motion";
import FieldWorkerDashboard from "./field-worker-dashboard";
import ProjectManagerDashboard from "./project-manager-dashboard";
import AdminDashboard from "./admin-dashboard";
import DirectorDashboard from "./director-dashboard";
import { useViewAsRole } from "@/contexts/view-as-role-context";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  FileText, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowRight,
  Mail,
  Briefcase,
  Receipt,
  ChevronRight,
  XCircle,
  RefreshCw,
  Upload,
  Eye,
  Loader2,
  Settings,
  ChevronUp,
  ChevronDown,
  CalendarClock,
  LayoutGrid,
  List,
  Minimize2,
  Brain,
} from "lucide-react";
import { SiXero } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import type { ProcessedEmail, DashboardSettings, LayoutMode, WidgetSize } from "@shared/schema";
import { cn } from "@/lib/utils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { getDueDateInfo, isDueSoon, isOverdue } from "@/lib/due-date-utils";

interface DashboardStats {
  totalProcessed: number;
  pendingReview: number;
  autoApproved: number;
  flagged: number;
}

interface IntegrationStatus {
  configured: boolean;
  connected: boolean;
  organizationName: string | null;
}

interface XeroStatus {
  connected: boolean;
  tenantName: string | null;
}

interface UserRoleData {
  role: "field_worker" | "project_manager" | "admin" | "director";
  permissions: string[];
  employeeId?: number;
}

const WIDGET_DEFINITIONS = [
  { id: "stats", label: "Overview Stats", description: "Pending, approved, flagged, and total counts" },
  { id: "quick-actions", label: "Quick Actions", description: "Sync emails, upload invoices, and more" },
  { id: "due-soon", label: "Due Soon", description: "Invoices due within 7 days or overdue" },
  { id: "pending-bills", label: "Pending Bills", description: "Bills awaiting review and approval" },
  { id: "integrations", label: "Integrations", description: "Status of connected services" },
  { id: "activity", label: "Recent Approvals", description: "Recently approved or rejected invoices" },
];

const DEFAULT_WIDGET_ORDER = ["stats", "quick-actions", "due-soon", "pending-bills", "integrations", "activity"];

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [customizeOpen, setCustomizeOpen] = useState(false);
  const [tempWidgetOrder, setTempWidgetOrder] = useState<string[]>([]);
  const [tempHiddenWidgets, setTempHiddenWidgets] = useState<string[]>([]);
  const [tempLayoutMode, setTempLayoutMode] = useState<LayoutMode>("grid");
  const [tempWidgetSizes, setTempWidgetSizes] = useState<Record<string, WidgetSize>>({});

  const { viewAsRole, setViewAsRole } = useViewAsRole();

  const { data: roleData, isLoading: roleLoading } = useQuery<UserRoleData>({
    queryKey: ["/api/dashboard/role"],
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const { data: dashboardSettings, isLoading: settingsLoading } = useQuery<DashboardSettings>({
    queryKey: ["/api/dashboard/settings"],
  });

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/stats"],
    staleTime: 30000, // 30 seconds
  });

  const { data: pendingEmails, isLoading: emailsLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails", "pending"],
    queryFn: async () => {
      const res = await fetch("/api/emails?status=pending");
      return res.json();
    },
    staleTime: 30000,
  });

  const { data: approvedEmails, isLoading: approvedLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails", "approved"],
    queryFn: async () => {
      const res = await fetch("/api/emails?status=approved");
      return res.json();
    },
    staleTime: 60000,
  });

  const { data: rejectedEmails } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails", "rejected"],
    queryFn: async () => {
      const res = await fetch("/api/emails?status=rejected");
      return res.json();
    },
    staleTime: 60000,
  });

  const { data: jobtreadStatus } = useQuery<IntegrationStatus>({
    queryKey: ["/api/jobtread/status"],
  });

  const { data: xeroStatus } = useQuery<XeroStatus>({
    queryKey: ["/api/xero/status"],
  });

  const syncEmailsMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/scheduler/sync-emails");
    },
    onSuccess: () => {
      toast({ title: "Email sync started", description: "Syncing emails in the background" });
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
    },
    onError: (error: Error) => {
      toast({ title: "Sync failed", description: error.message, variant: "destructive" });
    },
  });

  const syncJobtreadMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/scheduler/sync-jobtread");
    },
    onSuccess: () => {
      toast({ title: "Data sync started", description: "Syncing data in the background" });
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread"] });
    },
    onError: (error: Error) => {
      toast({ title: "Sync failed", description: error.message, variant: "destructive" });
    },
  });

  const saveSettingsMutation = useMutation({
    mutationFn: async (data: { 
      widgetOrder: string[]; 
      hiddenWidgets: string[]; 
      layoutMode: LayoutMode;
      widgetSizes: Record<string, WidgetSize>;
    }) => {
      return await apiRequest("PUT", "/api/dashboard/settings", data);
    },
    onSuccess: () => {
      toast({ title: "Dashboard saved", description: "Your preferences have been saved" });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/settings"] });
      setCustomizeOpen(false);
    },
    onError: (error: Error) => {
      toast({ title: "Save failed", description: error.message, variant: "destructive" });
    },
  });

  const widgetOrder = useMemo(() => {
    return dashboardSettings?.widgetOrder || DEFAULT_WIDGET_ORDER;
  }, [dashboardSettings]);

  const hiddenWidgets = useMemo(() => {
    return dashboardSettings?.hiddenWidgets || [];
  }, [dashboardSettings]);

  const layoutMode = useMemo<LayoutMode>(() => {
    return (dashboardSettings?.layoutMode as LayoutMode) || "grid";
  }, [dashboardSettings]);

  const widgetSizes = useMemo<Record<string, WidgetSize>>(() => {
    return (dashboardSettings?.widgetSizes as Record<string, WidgetSize>) || {};
  }, [dashboardSettings]);

  const openCustomizeDialog = () => {
    setTempWidgetOrder([...widgetOrder]);
    setTempHiddenWidgets([...hiddenWidgets]);
    setTempLayoutMode(layoutMode);
    setTempWidgetSizes({ ...widgetSizes });
    setCustomizeOpen(true);
  };

  const setWidgetSize = (widgetId: string, size: WidgetSize) => {
    setTempWidgetSizes(prev => ({ ...prev, [widgetId]: size }));
  };

  const toggleWidgetVisibility = (widgetId: string) => {
    setTempHiddenWidgets(prev => 
      prev.includes(widgetId) 
        ? prev.filter(id => id !== widgetId)
        : [...prev, widgetId]
    );
  };

  const moveWidget = (widgetId: string, direction: "up" | "down") => {
    setTempWidgetOrder(prev => {
      const index = prev.indexOf(widgetId);
      if (index === -1) return prev;
      
      const newOrder = [...prev];
      if (direction === "up" && index > 0) {
        [newOrder[index - 1], newOrder[index]] = [newOrder[index], newOrder[index - 1]];
      } else if (direction === "down" && index < prev.length - 1) {
        [newOrder[index], newOrder[index + 1]] = [newOrder[index + 1], newOrder[index]];
      }
      return newOrder;
    });
  };

  const handleSaveSettings = () => {
    saveSettingsMutation.mutate({
      widgetOrder: tempWidgetOrder,
      hiddenWidgets: tempHiddenWidgets,
      layoutMode: tempLayoutMode,
      widgetSizes: tempWidgetSizes,
    });
  };

  const formatCurrency = (amount: number | null) => {
    if (amount === null || amount === undefined) return "$0.00";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
    }).format(amount);
  };

  const totalPendingValue = pendingEmails?.reduce((sum, e) => sum + (e.total || 0), 0) || 0;
  const totalApprovedValue = approvedEmails?.reduce((sum, e) => sum + (e.total || 0), 0) || 0;

  const recentApprovals: Array<ProcessedEmail & { approvalStatus: "approved" | "rejected" }> = [
    ...(approvedEmails || []).map(e => ({ ...e, approvalStatus: "approved" as const })),
    ...(rejectedEmails || []).map(e => ({ ...e, approvalStatus: "rejected" as const })),
  ]
    .sort((a, b) => {
      const dateA = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
      const dateB = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
      return dateB - dateA;
    })
    .slice(0, 5);

  const dueSoonInvoices = useMemo(() => {
    if (!pendingEmails) return [];
    return pendingEmails
      .filter(email => isDueSoon(email.dueDate))
      .sort((a, b) => {
        const dueDateA = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        const dueDateB = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        return dueDateA - dueDateB;
      });
  }, [pendingEmails]);

  const overdueInvoices = useMemo(() => {
    if (!pendingEmails) return [];
    return pendingEmails
      .filter(email => isOverdue(email.dueDate))
      .sort((a, b) => {
        const dueDateA = a.dueDate ? new Date(a.dueDate).getTime() : 0;
        const dueDateB = b.dueDate ? new Date(b.dueDate).getTime() : 0;
        return dueDateA - dueDateB;
      });
  }, [pendingEmails]);

  const allDueDateAlerts = useMemo(() => {
    return [...overdueInvoices, ...dueSoonInvoices];
  }, [overdueInvoices, dueSoonInvoices]);

  if (roleLoading) {
    return (
      <div className="p-6">
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="border shadow-premium">
                <CardContent className="p-4">
                  <Skeleton className="h-4 w-24 mb-3" />
                  <Skeleton className="h-10 w-20" />
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // If no employee profile is linked, show a message
  if (!roleData?.employeeId) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[60vh]">
        <Card className="border max-w-md w-full">
          <CardContent className="p-8 text-center">
            <div className="mx-auto w-16 h-16 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center mb-4">
              <AlertTriangle className="h-8 w-8 text-amber-600 dark:text-amber-400" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Employee Profile Not Linked</h2>
            <p className="text-muted-foreground mb-6">
              Your user account is not linked to an employee profile. Please contact your administrator to set up your employee profile.
            </p>
            <div className="text-sm text-muted-foreground">
              <span className="font-medium">Logged in as:</span>{" "}
              <span className="text-foreground">{roleData?.role || "Unknown"}</span>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (viewAsRole === "field_worker") {
    return <FieldWorkerDashboard />;
  }

  if (viewAsRole === "project_manager") {
    return <ProjectManagerDashboard />;
  }

  if (viewAsRole === "director") {
    return <DirectorDashboard />;
  }

  if (viewAsRole === "admin") {
    return <AdminDashboard />;
  }

  const renderWidget = (widgetId: string, mode: LayoutMode = "grid") => {
    if (hiddenWidgets.includes(widgetId)) return null;

    const isCompact = mode === "compact";
    const cardPadding = isCompact ? "p-3" : "p-4";
    const sectionPadding = isCompact ? "pt-3" : "pt-6";
    const headerMargin = isCompact ? "mb-2" : "mb-4";
    const gapSize = isCompact ? "gap-2" : "gap-4";

    switch (widgetId) {
      case "stats":
        return (
          <div key="stats" className={cn("border-t", sectionPadding)}>
            <h2 className={cn("section-header-premium", headerMargin)} data-testid="section-overview">OVERVIEW</h2>
            
            {statsLoading ? (
              <div className={cn("grid md:grid-cols-2 lg:grid-cols-4", gapSize)}>
                {[1, 2, 3, 4].map((i) => (
                  <Card key={i} className={`border shadow-premium card-premium animate-fade-in-up opacity-0 stagger-${i}`}>
                    <CardContent className={cn(cardPadding, "space-y-3")}>
                      <div className="flex items-center justify-between gap-2">
                        <Skeleton className="h-4 w-24 skeleton-shimmer" />
                        <Skeleton className="h-10 w-10 rounded-lg skeleton-shimmer" />
                      </div>
                      <Skeleton className="h-10 w-20 skeleton-shimmer" />
                      <Skeleton className="h-4 w-28 skeleton-shimmer" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <motion.div variants={staggerContainer} initial="initial" animate="animate" className={cn("grid md:grid-cols-2 lg:grid-cols-4", gapSize)}>
                <motion.div variants={cardVariant} whileHover={{ scale: 1.02 }} transition={{ type: "spring", stiffness: 400 }}>
                  <Card className="border stat-card stat-card-primary card-lift premium-card-elevated shadow-premium gradient-card-primary dark:glass-card hover:neon-border group">
                    <CardContent className={cn(cardPadding, "space-y-3")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn("font-medium text-muted-foreground group-hover:text-foreground transition-colors", isCompact ? "text-xs" : "text-sm")}>Pending Review</span>
                        <div className={cn("rounded-lg icon-gradient-primary flex items-center justify-center neon-glow-sm group-hover:animate-glow-pulse", isCompact ? "h-8 w-8" : "h-10 w-10")}>
                          <Clock className={cn("text-white", isCompact ? "h-4 w-4" : "h-5 w-5")} />
                        </div>
                      </div>
                      <div className={cn("font-bold tracking-tight kpi-value neon-text", isCompact ? "text-xl" : "stat-value-premium")} data-testid="kpi-pending-count"><AnimatedCounter value={stats?.pendingReview || 0} /></div>
                      {!isCompact && <p className="text-sm text-primary/80 font-medium kpi-value" data-testid="kpi-pending-value"><AnimatedCurrency value={totalPendingValue} /></p>}
                    </CardContent>
                  </Card>
                </motion.div>

                <motion.div variants={cardVariant} whileHover={{ scale: 1.02 }} transition={{ type: "spring", stiffness: 400 }}>
                  <Card className="border stat-card stat-card-success card-lift premium-card-elevated shadow-premium gradient-success-subtle dark:glass-card hover:neon-border group">
                    <CardContent className={cn(cardPadding, "space-y-3")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn("font-medium text-muted-foreground group-hover:text-foreground transition-colors", isCompact ? "text-xs" : "text-sm")}>Approved</span>
                        <div className={cn("rounded-lg icon-gradient-success flex items-center justify-center transition-all group-hover:scale-110", isCompact ? "h-8 w-8" : "h-10 w-10")} style={{boxShadow: '0 0 12px rgba(34, 197, 94, 0.4)'}}>
                          <CheckCircle2 className={cn("text-white", isCompact ? "h-4 w-4" : "h-5 w-5")} />
                        </div>
                      </div>
                      <div className={cn("font-bold tracking-tight text-green-500 dark:text-green-400 kpi-value", isCompact ? "text-xl" : "stat-value-premium")} style={{textShadow: '0 0 10px rgba(34, 197, 94, 0.4)'}} data-testid="kpi-approved-count"><AnimatedCounter value={approvedEmails?.length || 0} /></div>
                      {!isCompact && <p className="text-sm text-green-500/80 dark:text-green-400/80 font-medium kpi-value" data-testid="kpi-approved-value"><AnimatedCurrency value={totalApprovedValue} /></p>}
                    </CardContent>
                  </Card>
                </motion.div>

                <motion.div variants={cardVariant} whileHover={{ scale: 1.02 }} transition={{ type: "spring", stiffness: 400 }}>
                  <Card className="border stat-card stat-card-warning card-lift premium-card-elevated shadow-premium gradient-warning-subtle dark:glass-card hover:neon-border group">
                    <CardContent className={cn(cardPadding, "space-y-3")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn("font-medium text-muted-foreground group-hover:text-foreground transition-colors", isCompact ? "text-xs" : "text-sm")}>Flagged</span>
                        <div className={cn("rounded-lg icon-gradient-warning flex items-center justify-center transition-all group-hover:scale-110 group-hover:animate-coral-glow-pulse", isCompact ? "h-8 w-8" : "h-10 w-10")} style={{boxShadow: '0 0 12px rgba(245, 158, 11, 0.4)'}}>
                          <AlertTriangle className={cn("text-white", isCompact ? "h-4 w-4" : "h-5 w-5")} />
                        </div>
                      </div>
                      <div className={cn("font-bold tracking-tight text-amber-500 dark:text-amber-400 kpi-value", isCompact ? "text-xl" : "stat-value-premium")} style={{textShadow: '0 0 10px rgba(245, 158, 11, 0.4)'}} data-testid="kpi-flagged-count"><AnimatedCounter value={stats?.flagged || 0} /></div>
                      {!isCompact && <p className="text-sm text-muted-foreground font-medium">Need attention</p>}
                    </CardContent>
                  </Card>
                </motion.div>

                <motion.div variants={cardVariant} whileHover={{ scale: 1.02 }} transition={{ type: "spring", stiffness: 400 }}>
                  <Card className="border stat-card stat-card-accent card-lift premium-card-elevated shadow-premium gradient-card-accent dark:glass-card hover:neon-border group">
                    <CardContent className={cn(cardPadding, "space-y-3")}>
                      <div className="flex items-center justify-between gap-2">
                        <span className={cn("font-medium text-muted-foreground group-hover:text-foreground transition-colors", isCompact ? "text-xs" : "text-sm")}>Total Processed</span>
                        <div className={cn("rounded-lg icon-gradient-accent flex items-center justify-center neon-glow-sm group-hover:animate-glow-pulse", isCompact ? "h-8 w-8" : "h-10 w-10")}>
                          <Receipt className={cn("text-white", isCompact ? "h-4 w-4" : "h-5 w-5")} />
                        </div>
                      </div>
                      <div className={cn("font-bold tracking-tight kpi-value neon-text", isCompact ? "text-xl" : "stat-value-premium")} data-testid="kpi-total-count"><AnimatedCounter value={stats?.totalProcessed || 0} /></div>
                      {!isCompact && <p className="text-sm text-muted-foreground font-medium">All time</p>}
                    </CardContent>
                  </Card>
                </motion.div>
              </motion.div>
            )}
          </div>
        );

      case "quick-actions":
        return (
          <div key="quick-actions" className={cn("border-t", sectionPadding)}>
            <h2 className={cn("section-header-premium", headerMargin)} data-testid="section-quick-actions">QUICK ACTIONS</h2>
            
            <div className="glass-panel rounded-md p-4">
              <motion.div variants={staggerContainer} initial="initial" animate="animate" className={cn("grid grid-cols-2 md:grid-cols-4", gapSize)}>
              <motion.div variants={cardVariant}>
                <Card 
                  className="border cursor-pointer quick-action-card card-lift premium-card shadow-premium dark:glass-card hover:neon-border"
                  onClick={() => syncEmailsMutation.mutate()}
                  data-testid="button-sync-emails"
                >
                  <CardContent className={cn("flex flex-col items-center text-center", cardPadding, isCompact ? "gap-2" : "gap-3")}>
                    <div className={cn("rounded-lg icon-gradient-primary flex items-center justify-center transition-transform duration-200 neon-glow-sm", isCompact ? "h-10 w-10" : "h-12 w-12")}>
                      {syncEmailsMutation.isPending ? (
                        <Loader2 className={cn("text-white animate-spin", isCompact ? "h-5 w-5" : "h-6 w-6")} />
                      ) : (
                        <Mail className={cn("text-white", isCompact ? "h-5 w-5" : "h-6 w-6")} />
                      )}
                    </div>
                    <span className={cn("font-semibold", isCompact ? "text-xs" : "text-sm")}>Sync Emails</span>
                  </CardContent>
                </Card>
              </motion.div>

              <motion.div variants={cardVariant}>
                <Card 
                  className="border cursor-pointer quick-action-card card-lift premium-card shadow-premium dark:glass-card hover:neon-border neon-glow"
                  onClick={() => setLocation("/upload-invoice")}
                  data-testid="button-upload-invoice"
                >
                  <CardContent className={cn("flex flex-col items-center text-center", cardPadding, isCompact ? "gap-2" : "gap-3")}>
                    <div className={cn("rounded-lg icon-gradient-accent flex items-center justify-center transition-transform duration-200 neon-glow-sm", isCompact ? "h-10 w-10" : "h-12 w-12")}>
                      <Upload className={cn("text-white", isCompact ? "h-5 w-5" : "h-6 w-6")} />
                    </div>
                    <span className={cn("font-semibold", isCompact ? "text-xs" : "text-sm")}>Upload Invoice</span>
                  </CardContent>
                </Card>
              </motion.div>

              <motion.div variants={cardVariant}>
                <Card 
                  className="border cursor-pointer quick-action-card card-lift premium-card shadow-premium dark:glass-card hover:neon-border"
                  onClick={() => setLocation("/review?status=pending")}
                  data-testid="button-view-pending"
                >
                  <CardContent className={cn("flex flex-col items-center text-center", cardPadding, isCompact ? "gap-2" : "gap-3")}>
                    <div className={cn("rounded-lg icon-gradient-success flex items-center justify-center transition-transform duration-200", isCompact ? "h-10 w-10" : "h-12 w-12")} style={{boxShadow: '0 0 10px rgba(34, 197, 94, 0.3)'}}>
                      <Eye className={cn("text-white", isCompact ? "h-5 w-5" : "h-6 w-6")} />
                    </div>
                    <span className={cn("font-semibold", isCompact ? "text-xs" : "text-sm")}>View Pending</span>
                  </CardContent>
                </Card>
              </motion.div>

              <motion.div variants={cardVariant}>
                <Card 
                  className="border cursor-pointer quick-action-card card-lift premium-card shadow-premium dark:glass-card hover:neon-border"
                  onClick={() => syncJobtreadMutation.mutate()}
                  data-testid="button-sync-data"
                >
                  <CardContent className={cn("flex flex-col items-center text-center", cardPadding, isCompact ? "gap-2" : "gap-3")}>
                    <div className={cn("rounded-lg icon-gradient-warning flex items-center justify-center transition-transform duration-200", isCompact ? "h-10 w-10" : "h-12 w-12")} style={{boxShadow: '0 0 10px rgba(245, 158, 11, 0.3)'}}>
                      {syncJobtreadMutation.isPending ? (
                        <Loader2 className={cn("text-white animate-spin", isCompact ? "h-5 w-5" : "h-6 w-6")} />
                      ) : (
                        <RefreshCw className={cn("text-white", isCompact ? "h-5 w-5" : "h-6 w-6")} />
                      )}
                    </div>
                    <span className={cn("font-semibold", isCompact ? "text-xs" : "text-sm")}>Sync Data</span>
                  </CardContent>
                </Card>
              </motion.div>
            </motion.div>
            </div>
          </div>
        );

      case "due-soon":
        return (
          <div key="due-soon" className={cn("border-t", sectionPadding)}>
            <div className={cn("flex items-center justify-between gap-2 flex-wrap", headerMargin)}>
              <h2 className="section-header-premium" data-testid="section-due-soon">DUE DATE ALERTS</h2>
              <Link href="/review?dueStatus=due-soon" className="jt-view-all" data-testid="link-view-due-soon">
                View All
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>

            {emailsLoading ? (
              <div className={cn("grid md:grid-cols-2", gapSize)}>
                {[1, 2].map((i) => (
                  <Card key={i} className={`border shadow-premium card-premium animate-fade-in-up opacity-0 stagger-${i}`}>
                    <CardContent className={cn(cardPadding, "space-y-3")}>
                      <div className="flex items-center justify-between gap-2">
                        <Skeleton className="h-4 w-32 skeleton-shimmer" />
                        <Skeleton className="h-10 w-10 rounded-lg skeleton-shimmer" />
                      </div>
                      <Skeleton className="h-10 w-24 skeleton-shimmer" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : allDueDateAlerts.length > 0 ? (
              <>
                <motion.div variants={staggerContainer} initial="initial" animate="animate" className={cn("grid md:grid-cols-2", gapSize, headerMargin)}>
                  <motion.div variants={cardVariant}>
                    <Card className="border stat-card stat-card-destructive card-lift card-premium shadow-premium gradient-destructive-subtle hover:neon-border">
                      <CardContent className={cn(cardPadding, "space-y-3")}>
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn("font-medium text-red-700 dark:text-red-400", isCompact ? "text-xs" : "text-sm")}>Overdue</span>
                          <div className={cn("rounded-lg bg-red-500 flex items-center justify-center", isCompact ? "h-8 w-8" : "h-10 w-10")} style={{ boxShadow: '0 4px 12px -2px hsl(0 71% 61% / 0.3)' }}>
                            <AlertTriangle className={cn("text-white", isCompact ? "h-4 w-4" : "h-5 w-5")} />
                          </div>
                        </div>
                        <div className={cn("font-bold tracking-tight text-red-600 dark:text-red-400 kpi-value", isCompact ? "text-xl" : "stat-value-premium")} data-testid="kpi-overdue-count"><AnimatedCounter value={overdueInvoices.length} /></div>
                        {!isCompact && <p className="text-sm text-red-600/70 dark:text-red-400/70 font-medium kpi-value" data-testid="kpi-overdue-value">
                          <AnimatedCurrency value={overdueInvoices.reduce((sum, e) => sum + (e.total || 0), 0)} />
                        </p>}
                      </CardContent>
                    </Card>
                  </motion.div>

                  <motion.div variants={cardVariant}>
                    <Card className="border stat-card stat-card-warning card-lift card-premium shadow-premium gradient-warning-subtle hover:neon-border">
                      <CardContent className={cn(cardPadding, "space-y-3")}>
                        <div className="flex items-center justify-between gap-2">
                          <span className={cn("font-medium text-yellow-700 dark:text-yellow-400", isCompact ? "text-xs" : "text-sm")}>Due Soon</span>
                          <div className={cn("rounded-lg icon-gradient-warning flex items-center justify-center", isCompact ? "h-8 w-8" : "h-10 w-10")}>
                            <CalendarClock className={cn("text-white", isCompact ? "h-4 w-4" : "h-5 w-5")} />
                          </div>
                        </div>
                        <div className={cn("font-bold tracking-tight text-yellow-600 dark:text-yellow-400 kpi-value", isCompact ? "text-xl" : "stat-value-premium")} data-testid="kpi-duesoon-count"><AnimatedCounter value={dueSoonInvoices.length} /></div>
                        {!isCompact && <p className="text-sm text-yellow-600/70 dark:text-yellow-400/70 font-medium kpi-value" data-testid="kpi-duesoon-value">
                          <AnimatedCurrency value={dueSoonInvoices.reduce((sum, e) => sum + (e.total || 0), 0)} />
                        </p>}
                      </CardContent>
                    </Card>
                  </motion.div>
                </motion.div>

                {!isCompact && (
                  <Card className="border">
                    <CardContent className="p-0">
                      <div className="divide-y">
                        <div className="grid grid-cols-12 gap-4 px-4 py-2 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                          <div className="col-span-1"></div>
                          <div className="col-span-3">Vendor</div>
                          <div className="col-span-3">Invoice #</div>
                          <div className="col-span-2 text-right">Amount</div>
                          <div className="col-span-2 text-center">Status</div>
                          <div className="col-span-1"></div>
                        </div>
                        {allDueDateAlerts.slice(0, 5).map((email) => {
                          const dueDateInfo = getDueDateInfo(email.dueDate);
                          return (
                            <Link key={email.id} href={`/review?id=${email.id}`}>
                              <div
                                className="grid grid-cols-12 gap-4 px-4 py-3 hover-elevate cursor-pointer items-center"
                                data-testid={`due-alert-${email.id}`}
                              >
                                <div className="col-span-1">
                                  {dueDateInfo.status === "overdue" ? (
                                    <AlertTriangle className="h-4 w-4 text-red-500" />
                                  ) : (
                                    <CalendarClock className="h-4 w-4 text-yellow-500" />
                                  )}
                                </div>
                                <div className="col-span-3 font-medium truncate">{email.vendorName || "Unknown"}</div>
                                <div className="col-span-3 text-sm text-muted-foreground truncate">
                                  {email.invoiceNumber || "N/A"}
                                </div>
                                <div className="col-span-2 text-right font-semibold kpi-value">{formatCurrency(email.total)}</div>
                                <div className="col-span-2 text-center">
                                  <Badge 
                                    variant="outline"
                                    className={cn(
                                      "text-xs",
                                      dueDateInfo.status === "overdue"
                                        ? "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20"
                                        : "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20"
                                    )}
                                  >
                                    {dueDateInfo.label}
                                  </Badge>
                                </div>
                                <div className="col-span-1 flex justify-end">
                                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </>
            ) : (
              <Card className="border">
                <CardContent className={cn("flex flex-col items-center justify-center text-center", isCompact ? "py-6" : "py-12")}>
                  <CheckCircle2 className={cn("text-green-500/30 mb-3", isCompact ? "h-8 w-8" : "h-12 w-12")} />
                  <p className={cn("text-muted-foreground font-medium", isCompact && "text-sm")}>No urgent invoices</p>
                  {!isCompact && <p className="text-sm text-muted-foreground/70">All invoices are within normal due date range</p>}
                </CardContent>
              </Card>
            )}
          </div>
        );

      case "pending-bills":
        return (
          <div key="pending-bills" className={cn("border-t", sectionPadding)}>
            <div className={cn("flex items-center justify-between gap-2 flex-wrap", headerMargin)}>
              <h2 className="section-header-premium" data-testid="section-pending">PENDING BILLS</h2>
              <Link href="/review" className="jt-view-all" data-testid="link-view-all-pending">
                View All
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            
            <Card className="border shadow-premium">
              <CardContent className="p-0">
                {emailsLoading ? (
                  <div className={cn("space-y-3", cardPadding)}>
                    {[1, 2, 3].map((i) => (
                      <div key={i} className={`flex items-center gap-4 animate-fade-in-up opacity-0 stagger-${i}`}>
                        <Skeleton className="h-4 w-32 skeleton-shimmer" />
                        <Skeleton className="h-4 w-24 skeleton-shimmer" />
                        <Skeleton className="h-4 w-20 skeleton-shimmer" />
                      </div>
                    ))}
                  </div>
                ) : pendingEmails && pendingEmails.length > 0 ? (
                  <div className="divide-y">
                    {!isCompact && (
                      <div className="grid grid-cols-12 gap-4 px-4 py-2 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                        <div className="col-span-4">Vendor</div>
                        <div className="col-span-3">Invoice #</div>
                        <div className="col-span-2 text-right">Amount</div>
                        <div className="col-span-2 text-center">Confidence</div>
                        <div className="col-span-1"></div>
                      </div>
                    )}
                    {pendingEmails.slice(0, isCompact ? 3 : 5).map((email) => (
                      <Link key={email.id} href={`/review?id=${email.id}`}>
                        <div
                          className={cn(
                            "hover-elevate cursor-pointer items-center",
                            isCompact 
                              ? "flex justify-between gap-2 px-3 py-2" 
                              : "grid grid-cols-12 gap-4 px-4 py-3"
                          )}
                          data-testid={`pending-bill-${email.id}`}
                        >
                          {isCompact ? (
                            <>
                              <span className="font-medium truncate text-sm">{email.vendorName || "Unknown"}</span>
                              <span className="font-semibold text-sm kpi-value">{formatCurrency(email.total)}</span>
                            </>
                          ) : (
                            <>
                              <div className="col-span-4 font-medium truncate">{email.vendorName || "Unknown Vendor"}</div>
                              <div className="col-span-3 text-sm text-muted-foreground truncate">
                                {email.invoiceNumber || "N/A"}
                              </div>
                              <div className="col-span-2 text-right font-semibold kpi-value">{formatCurrency(email.total)}</div>
                              <div className="col-span-2 text-center">
                                <Badge variant="secondary" className="text-xs">
                                  {Math.round((email.overallConfidence || 0) * 100)}%
                                </Badge>
                              </div>
                              <div className="col-span-1 flex justify-end">
                                <ChevronRight className="h-4 w-4 text-muted-foreground" />
                              </div>
                            </>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className={cn("flex flex-col items-center justify-center text-center", isCompact ? "py-6" : "py-12")}>
                    <CheckCircle2 className={cn("text-green-500/30 mb-3", isCompact ? "h-8 w-8" : "h-12 w-12")} />
                    <p className={cn("text-muted-foreground font-medium", isCompact && "text-sm")}>All caught up!</p>
                    {!isCompact && <p className="text-sm text-muted-foreground/70">No pending reviews</p>}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        );

      case "activity":
        return (
          <div key="activity" className={cn("border-t", sectionPadding)}>
            <h2 className={cn("section-header-premium", headerMargin)} data-testid="section-approvals">RECENT APPROVALS</h2>
            
            <Card className="border shadow-premium">
              <CardContent className="p-0">
                {approvedLoading ? (
                  <div className={cn("space-y-3", cardPadding)}>
                    {[1, 2, 3].map((i) => (
                      <div key={i} className={`flex items-center gap-4 animate-fade-in-up opacity-0 stagger-${i}`}>
                        <Skeleton className="h-4 w-32 skeleton-shimmer" />
                        <Skeleton className="h-4 w-24 skeleton-shimmer" />
                        <Skeleton className="h-4 w-20 skeleton-shimmer" />
                      </div>
                    ))}
                  </div>
                ) : recentApprovals.length > 0 ? (
                  <div className="divide-y">
                    {!isCompact && (
                      <div className="grid grid-cols-12 gap-4 px-4 py-2 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                        <div className="col-span-1"></div>
                        <div className="col-span-4">Vendor</div>
                        <div className="col-span-3">Invoice #</div>
                        <div className="col-span-2 text-right">Amount</div>
                        <div className="col-span-2 text-center">Status</div>
                      </div>
                    )}
                    {recentApprovals.slice(0, isCompact ? 3 : 5).map((invoice) => (
                      <div
                        key={invoice.id}
                        className={cn(
                          "items-center",
                          isCompact 
                            ? "flex justify-between gap-2 px-3 py-2" 
                            : "grid grid-cols-12 gap-4 px-4 py-3"
                        )}
                        data-testid={`approval-status-${invoice.id}`}
                      >
                        {isCompact ? (
                          <>
                            <div className="flex items-center gap-2">
                              {invoice.approvalStatus === "approved" ? (
                                <CheckCircle2 className="h-3 w-3 text-green-500" />
                              ) : (
                                <XCircle className="h-3 w-3 text-red-500" />
                              )}
                              <span className="font-medium truncate text-sm">{invoice.vendorName || "Unknown"}</span>
                            </div>
                            <span className="font-semibold text-sm kpi-value">{formatCurrency(invoice.total)}</span>
                          </>
                        ) : (
                          <>
                            <div className="col-span-1">
                              {invoice.approvalStatus === "approved" ? (
                                <CheckCircle2 className="h-4 w-4 text-green-500" />
                              ) : (
                                <XCircle className="h-4 w-4 text-red-500" />
                              )}
                            </div>
                            <div className="col-span-4 font-medium truncate">{invoice.vendorName || "Unknown"}</div>
                            <div className="col-span-3 text-sm text-muted-foreground truncate">
                              {invoice.invoiceNumber || "N/A"}
                            </div>
                            <div className="col-span-2 text-right font-semibold kpi-value">{formatCurrency(invoice.total)}</div>
                            <div className="col-span-2 text-center">
                              <Badge 
                                variant="outline" 
                                className={cn(
                                  "text-xs",
                                  invoice.approvalStatus === "approved"
                                    ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20"
                                    : "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20"
                                )}
                              >
                                {invoice.approvalStatus === "approved" ? "Approved" : "Rejected"}
                              </Badge>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className={cn("flex flex-col items-center justify-center text-center", isCompact ? "py-6" : "py-12")}>
                    <FileText className={cn("text-muted-foreground/30 mb-3", isCompact ? "h-8 w-8" : "h-12 w-12")} />
                    <p className={cn("text-muted-foreground", isCompact && "text-sm")}>No recent approvals</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        );

      case "integrations":
        return (
          <div key="integrations" className={cn("border-t", sectionPadding)}>
            <h2 className={cn("section-header-premium", headerMargin)} data-testid="section-integrations">INTEGRATIONS</h2>
            
            <motion.div variants={staggerContainer} initial="initial" animate="animate" className={cn("grid md:grid-cols-3", gapSize)}>
              <motion.div variants={cardVariant}>
                <Card className="border card-lift premium-card shadow-premium dark:glass-panel hover:neon-border">
                  <CardContent className={cardPadding}>
                    <div className={cn("flex items-center gap-3", isCompact ? "mb-2" : "mb-3")}>
                      <div className={cn("rounded-lg flex items-center justify-center", isCompact ? "h-8 w-8" : "h-10 w-10")} style={{ background: 'linear-gradient(135deg, #0078D4 0%, #0078D4aa 100%)', boxShadow: '0 4px 12px -2px rgba(0, 120, 212, 0.3)' }}>
                        <Mail className={cn("text-white", isCompact ? "h-4 w-4" : "h-5 w-5")} />
                      </div>
                      <div>
                        <p className={cn("font-semibold", isCompact && "text-sm")}>Outlook</p>
                        {!isCompact && <p className="text-xs text-muted-foreground">Email sync</p>}
                      </div>
                    </div>
                    <Badge className="badge-gradient-success text-xs neon-glow-sm">
                      Connected
                    </Badge>
                  </CardContent>
                </Card>
              </motion.div>

              <motion.div variants={cardVariant}>
                <Card className="border card-lift premium-card shadow-premium dark:glass-panel hover:neon-border">
                  <CardContent className={cardPadding}>
                    <div className={cn("flex items-center gap-3", isCompact ? "mb-2" : "mb-3")}>
                      <div className={cn("rounded-lg flex items-center justify-center", isCompact ? "h-8 w-8" : "h-10 w-10")} style={{ background: 'linear-gradient(135deg, #13B5EA 0%, #13B5EAaa 100%)', boxShadow: '0 4px 12px -2px rgba(19, 181, 234, 0.3)' }}>
                        <SiXero className={cn("text-white", isCompact ? "h-4 w-4" : "h-5 w-5")} />
                      </div>
                      <div>
                        <p className={cn("font-semibold", isCompact && "text-sm")}>Xero</p>
                        {!isCompact && <p className="text-xs text-muted-foreground">
                          {xeroStatus?.connected ? xeroStatus.tenantName || "Accounting" : "Accounting"}
                        </p>}
                      </div>
                    </div>
                    <Badge 
                      className={cn(
                        "text-xs",
                        xeroStatus?.connected 
                          ? "badge-gradient-success neon-glow-sm"
                          : "badge-gradient-warning"
                      )}
                    >
                      {xeroStatus?.connected ? "Connected" : "Setup Required"}
                    </Badge>
                  </CardContent>
                </Card>
              </motion.div>

              <motion.div variants={cardVariant}>
                <Card className="border card-lift premium-card shadow-premium dark:glass-panel hover:neon-border">
                  <CardContent className={cardPadding}>
                    <div className={cn("flex items-center gap-3", isCompact ? "mb-2" : "mb-3")}>
                      <div className={cn("rounded-lg flex items-center justify-center", isCompact ? "h-8 w-8" : "h-10 w-10")} style={{ background: 'linear-gradient(135deg, #8B5CF6 0%, #8B5CF6aa 100%)', boxShadow: '0 4px 12px -2px rgba(139, 92, 246, 0.3)' }}>
                        <Briefcase className={cn("text-white", isCompact ? "h-4 w-4" : "h-5 w-5")} />
                      </div>
                      <div>
                        <p className={cn("font-semibold", isCompact && "text-sm")}>CrewIQ</p>
                        {!isCompact && <p className="text-xs text-muted-foreground">
                          {jobtreadStatus?.connected ? jobtreadStatus.organizationName || "Jobs" : "Project management"}
                        </p>}
                      </div>
                    </div>
                    <Badge 
                      className={cn(
                        "text-xs",
                        jobtreadStatus?.connected 
                          ? "badge-gradient-success neon-glow-sm"
                          : "badge-gradient-warning"
                      )}
                    >
                      {jobtreadStatus?.connected ? "Connected" : "Setup Required"}
                    </Badge>
                  </CardContent>
                </Card>
              </motion.div>
            </motion.div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="jt-page min-h-full gradient-mesh relative">
      {/* Brain watermark background */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none flex items-center justify-center">
        <Brain className="w-[600px] h-[600px] text-primary opacity-[0.03] dark:opacity-[0.05]" strokeWidth={0.5} />
      </div>
      
      <div className="p-4 md:p-6 space-y-0 max-w-7xl mx-auto relative z-10">
        {/* Premium Header with Gradient Text */}
        <motion.div 
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="jt-page-header flex items-center justify-between gap-4 flex-wrap pb-6 border-0 px-0 bg-transparent"
        >
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-primary neon-text" data-testid="text-home-label">HOME</span>
            <h1 className="text-2xl md:text-3xl font-bold tracking-tight mt-1 bg-gradient-to-r from-foreground via-foreground to-primary bg-clip-text" data-testid="text-company-name">
              {jobtreadStatus?.organizationName || "CrewIQ"}
            </h1>
            <p className="text-sm text-muted-foreground mt-1">Welcome back to your dashboard</p>
          </div>
          <div className="flex items-center gap-2">
            <Select
              value={viewAsRole}
              onValueChange={(value) => setViewAsRole(value as "field_worker" | "project_manager" | "admin" | "director")}
            >
              <SelectTrigger 
                className="w-40 h-9"
                data-testid="select-dashboard-role"
              >
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="director">Director</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="project_manager">Project Manager</SelectItem>
                <SelectItem value="field_worker">Field Worker</SelectItem>
              </SelectContent>
            </Select>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => syncJobtreadMutation.mutate()}
              disabled={syncJobtreadMutation.isPending}
              data-testid="button-refresh-dashboard"
              className="hover-glow transition-all duration-200"
            >
              <RefreshCw className={cn("h-4 w-4", syncJobtreadMutation.isPending && "animate-spin")} />
            </Button>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={openCustomizeDialog}
              data-testid="button-customize-dashboard"
              className="hover-glow transition-all duration-200"
            >
              <Settings className="h-4 w-4" />
            </Button>
          </div>
        </motion.div>

      {settingsLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border-t pt-4">
              <Skeleton className="h-4 w-32 mb-4" />
              <Skeleton className="h-32 w-full" />
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-0 animate-fade-in">
          {widgetOrder.map(widgetId => {
            if (hiddenWidgets.includes(widgetId)) return null;
            return (
              <div key={widgetId}>
                {renderWidget(widgetId, layoutMode)}
              </div>
            );
          })}
        </div>
      )}

      <Dialog open={customizeOpen} onOpenChange={setCustomizeOpen}>
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Customize Dashboard</DialogTitle>
            <DialogDescription>
              Choose layout mode, widget visibility, and arrangement.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-6 py-4">
            <div className="space-y-3">
              <Label className="text-sm font-medium">Layout Mode</Label>
              <RadioGroup 
                value={tempLayoutMode} 
                onValueChange={(value) => setTempLayoutMode(value as LayoutMode)}
                className="flex gap-2 flex-wrap"
                data-testid="radio-layout-mode"
              >
                <Label 
                  htmlFor="layout-grid"
                  className={cn(
                    "flex items-center gap-2 p-3 rounded-md border cursor-pointer transition-colors",
                    tempLayoutMode === "grid" 
                      ? "border-primary bg-primary/5" 
                      : "border-border"
                  )}
                >
                  <RadioGroupItem value="grid" id="layout-grid" data-testid="radio-layout-grid" />
                  <LayoutGrid className="h-4 w-4" />
                  <span className="text-sm">Grid</span>
                </Label>
                <Label 
                  htmlFor="layout-list"
                  className={cn(
                    "flex items-center gap-2 p-3 rounded-md border cursor-pointer transition-colors",
                    tempLayoutMode === "list" 
                      ? "border-primary bg-primary/5" 
                      : "border-border"
                  )}
                >
                  <RadioGroupItem value="list" id="layout-list" data-testid="radio-layout-list" />
                  <List className="h-4 w-4" />
                  <span className="text-sm">List</span>
                </Label>
                <Label 
                  htmlFor="layout-compact"
                  className={cn(
                    "flex items-center gap-2 p-3 rounded-md border cursor-pointer transition-colors",
                    tempLayoutMode === "compact" 
                      ? "border-primary bg-primary/5" 
                      : "border-border"
                  )}
                >
                  <RadioGroupItem value="compact" id="layout-compact" data-testid="radio-layout-compact" />
                  <Minimize2 className="h-4 w-4" />
                  <span className="text-sm">Compact</span>
                </Label>
              </RadioGroup>
            </div>

            <div className="space-y-3">
              <Label className="text-sm font-medium">Widgets</Label>
              <div className="space-y-2">
                {tempWidgetOrder.map((widgetId, index) => {
                  const widget = WIDGET_DEFINITIONS.find(w => w.id === widgetId);
                  if (!widget) return null;
                  
                  const isHidden = tempHiddenWidgets.includes(widgetId);
                  const isFirst = index === 0;
                  const isLast = index === tempWidgetOrder.length - 1;
                  const currentSize = tempWidgetSizes[widgetId] || "medium";
                  
                  return (
                    <div 
                      key={widgetId}
                      className={cn(
                        "flex items-center gap-3 p-3 rounded-md border",
                        isHidden && "opacity-50"
                      )}
                      data-testid={`widget-item-${widgetId}`}
                    >
                      <Checkbox
                        id={`widget-${widgetId}`}
                        checked={!isHidden}
                        onCheckedChange={() => toggleWidgetVisibility(widgetId)}
                        data-testid={`checkbox-widget-${widgetId}`}
                      />
                      <div className="flex-1 min-w-0">
                        <label 
                          htmlFor={`widget-${widgetId}`}
                          className="text-sm font-medium cursor-pointer"
                        >
                          {widget.label}
                        </label>
                        <p className="text-xs text-muted-foreground truncate">{widget.description}</p>
                      </div>
                      {tempLayoutMode === "grid" && !isHidden && (
                        <Select
                          value={currentSize}
                          onValueChange={(value) => setWidgetSize(widgetId, value as WidgetSize)}
                        >
                          <SelectTrigger className="w-24" data-testid={`select-size-${widgetId}`}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="small">Small</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="large">Large</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => moveWidget(widgetId, "up")}
                          disabled={isFirst}
                          data-testid={`button-move-up-${widgetId}`}
                        >
                          <ChevronUp className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => moveWidget(widgetId, "down")}
                          disabled={isLast}
                          data-testid={`button-move-down-${widgetId}`}
                        >
                          <ChevronDown className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCustomizeOpen(false)} data-testid="button-cancel-customize">
              Cancel
            </Button>
            <Button 
              onClick={handleSaveSettings} 
              disabled={saveSettingsMutation.isPending}
              data-testid="button-save-customize"
              className="btn-primary-glow"
            >
              {saveSettingsMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      </div>
    </div>
  );
}
