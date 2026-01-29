import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { staggerContainer, cardVariant } from "@/lib/motion";
import FieldWorkerDashboard from "./field-worker-dashboard";
import ProjectManagerDashboard from "./project-manager-dashboard";
import { useViewAsRole } from "@/contexts/view-as-role-context";
import { 
  Briefcase,
  DollarSign,
  Clock,
  FileCheck,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ArrowRight,
  Receipt,
  Users,
  ClipboardList,
  Upload,
  Eye,
  RefreshCw,
  Activity,
  CheckCircle2,
  XCircle,
  Timer,
  Target,
  Rocket,
  Flag,
  Calendar,
  HardHat,
  Hammer,
  FileText,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import type { ProcessedEmail, TimeEntry, ActivityEvent } from "@shared/schema";
import { cn } from "@/lib/utils";
import { format } from "date-fns";

interface DashboardStats {
  totalProcessed: number;
  pendingReview: number;
  autoApproved: number;
  flagged: number;
}

interface UserRoleData {
  role: "field_worker" | "project_manager" | "admin" | "director";
  permissions: string[];
  employeeId?: number;
}

interface JobtreadJob {
  id: number;
  jobtreadId: string;
  name: string;
  number: string;
  status: string;
  address: string | null;
}

interface DirectorDashboardData {
  totalActiveProjects: number;
  activeJobs: number;
  pendingAttention: number;
  recentJobs: JobtreadJob[];
  jobsByStatus: {
    active: number;
    approved: number;
    pending: number;
    created: number;
    closed: number;
    completed: number;
  };
  budgetSummary: {
    totalBudget: number;
    totalSpent: number;
    remaining: number;
  };
  pendingTimesheetsCount: number;
  pendingTimesheets: TimeEntry[];
  pendingBillsCount: number;
  pendingBills: ProcessedEmail[];
  recentApprovals: ProcessedEmail[];
  stats: DashboardStats & {
    pendingTimesheetsCount: number;
    pendingBillsCount: number;
    totalApprovedToday: number;
  };
  employeesCount: number;
  totalRevenue: number;
  totalCosts: number;
  hoursThisWeek: number;
}

interface AdminDashboardData {
  pendingTimesheetsCount: number;
  pendingTimesheets: TimeEntry[];
  pendingBillsCount: number;
  pendingBills: ProcessedEmail[];
  recentApprovals: ProcessedEmail[];
  stats: DashboardStats;
}

const PIPELINE_PHASES = [
  { key: "lead", label: "Lead", icon: Target, color: "bg-slate-500" },
  { key: "estimating", label: "Estimating", icon: ClipboardList, color: "bg-blue-500" },
  { key: "quoted", label: "Quoted", icon: FileText, color: "bg-purple-500" },
  { key: "won", label: "Won", icon: Flag, color: "bg-amber-500" },
  { key: "in_progress", label: "In Progress", icon: Hammer, color: "bg-primary" },
  { key: "complete", label: "Complete", icon: CheckCircle2, color: "bg-green-500" },
];

function KPICard({ 
  title, 
  value, 
  subtitle, 
  icon: Icon, 
  trend,
  trendValue,
  variant = "default",
  href,
}: { 
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ElementType;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
  variant?: "default" | "primary" | "warning" | "success" | "accent";
  href?: string;
}) {
  const variants = {
    default: {
      bg: "bg-card",
      iconBg: "bg-muted",
      iconColor: "text-muted-foreground",
      valueColor: "text-foreground",
    },
    primary: {
      bg: "bg-gradient-to-br from-primary/10 to-primary/5",
      iconBg: "bg-primary",
      iconColor: "text-primary-foreground",
      valueColor: "text-primary",
    },
    warning: {
      bg: "bg-gradient-to-br from-amber-500/10 to-amber-500/5",
      iconBg: "bg-amber-500",
      iconColor: "text-white",
      valueColor: "text-amber-600 dark:text-amber-400",
    },
    success: {
      bg: "bg-gradient-to-br from-green-500/10 to-green-500/5",
      iconBg: "bg-green-500",
      iconColor: "text-white",
      valueColor: "text-green-600 dark:text-green-400",
    },
    accent: {
      bg: "bg-gradient-to-br from-blue-500/10 to-blue-500/5",
      iconBg: "bg-blue-500",
      iconColor: "text-white",
      valueColor: "text-blue-600 dark:text-blue-400",
    },
  };

  const style = variants[variant];

  const content = (
    <Card className={cn("border shadow-sm hover:shadow-md transition-shadow", style.bg)}>
      <CardContent className="p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <div className="flex items-baseline gap-2">
              <span className={cn("text-3xl font-bold tracking-tight", style.valueColor)} data-testid={`kpi-${title.toLowerCase().replace(/\s+/g, '-')}`}>
                {value}
              </span>
              {trend && trendValue && (
                <span className={cn(
                  "flex items-center gap-0.5 text-xs font-medium",
                  trend === "up" ? "text-green-600 dark:text-green-400" : 
                  trend === "down" ? "text-red-600 dark:text-red-400" : "text-muted-foreground"
                )}>
                  {trend === "up" ? <TrendingUp className="h-3 w-3" /> : 
                   trend === "down" ? <TrendingDown className="h-3 w-3" /> : null}
                  {trendValue}
                </span>
              )}
            </div>
            {subtitle && (
              <p className="text-xs text-muted-foreground">{subtitle}</p>
            )}
          </div>
          <div className={cn("p-3 rounded-xl", style.iconBg)}>
            <Icon className={cn("h-6 w-6", style.iconColor)} />
          </div>
        </div>
      </CardContent>
    </Card>
  );

  if (href) {
    return (
      <Link href={href} className="block">
        <motion.div variants={cardVariant} whileHover={{ scale: 1.02, y: -2 }} transition={{ type: "spring", stiffness: 400 }}>
          {content}
        </motion.div>
      </Link>
    );
  }

  return (
    <motion.div variants={cardVariant} whileHover={{ scale: 1.01 }} transition={{ type: "spring", stiffness: 400 }}>
      {content}
    </motion.div>
  );
}

function PipelineStrip({ jobsByStatus }: { jobsByStatus: DirectorDashboardData["jobsByStatus"] }) {
  const phases = useMemo(() => {
    const statusMap: Record<string, number> = {
      lead: jobsByStatus.pending || 0,
      estimating: 0,
      quoted: 0,
      won: jobsByStatus.created || 0,
      in_progress: jobsByStatus.approved || 0,
      complete: jobsByStatus.closed + jobsByStatus.completed || 0,
    };
    
    const total = Object.values(statusMap).reduce((sum, count) => sum + count, 0);
    
    return PIPELINE_PHASES.map(phase => ({
      ...phase,
      count: statusMap[phase.key] || 0,
      percentage: total > 0 ? ((statusMap[phase.key] || 0) / total) * 100 : 0,
    }));
  }, [jobsByStatus]);

  const totalJobs = phases.reduce((sum, phase) => sum + phase.count, 0);

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Rocket className="h-5 w-5 text-primary" />
            <CardTitle className="text-base font-semibold">Job Pipeline</CardTitle>
          </div>
          <Badge variant="secondary" className="font-mono">
            {totalJobs} Total Jobs
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-1 h-3 rounded-full overflow-hidden bg-muted">
          {phases.map((phase) => (
            <div
              key={phase.key}
              className={cn("transition-all duration-500", phase.color)}
              style={{ width: `${Math.max(phase.percentage, phase.count > 0 ? 3 : 0)}%` }}
              title={`${phase.label}: ${phase.count}`}
            />
          ))}
        </div>
        
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
          {phases.map((phase) => {
            const PhaseIcon = phase.icon;
            return (
              <div
                key={phase.key}
                className="flex flex-col items-center gap-1 p-2 rounded-lg bg-muted/30 hover-elevate cursor-default"
                data-testid={`pipeline-phase-${phase.key}`}
              >
                <div className={cn("p-1.5 rounded-md", phase.color.replace("bg-", "bg-").replace("-500", "-500/20"))}>
                  <PhaseIcon className={cn("h-4 w-4", phase.color.replace("bg-", "text-"))} />
                </div>
                <span className="text-lg font-bold">{phase.count}</span>
                <span className="text-[10px] text-muted-foreground text-center leading-tight">{phase.label}</span>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

function RequiresAttentionSection({ 
  pendingBills, 
  pendingTimesheets,
  flaggedCount 
}: { 
  pendingBills: ProcessedEmail[];
  pendingTimesheets: TimeEntry[];
  flaggedCount: number;
}) {
  const [, setLocation] = useLocation();

  const attentionItems = useMemo(() => {
    const items: Array<{
      id: string;
      type: "invoice" | "timesheet" | "flagged";
      title: string;
      subtitle: string;
      amount?: number;
      href: string;
      icon: React.ElementType;
      priority: "high" | "medium" | "low";
    }> = [];

    pendingBills.slice(0, 5).forEach(bill => {
      items.push({
        id: `bill-${bill.id}`,
        type: "invoice",
        title: bill.vendorName || "Unknown Vendor",
        subtitle: bill.invoiceNumber ? `Invoice #${bill.invoiceNumber}` : "Pending review",
        amount: bill.total || 0,
        href: `/review?status=pending`,
        icon: Receipt,
        priority: "high",
      });
    });

    pendingTimesheets.slice(0, 3).forEach(entry => {
      items.push({
        id: `timesheet-${entry.id}`,
        type: "timesheet",
        title: entry.jobName || "Unassigned",
        subtitle: entry.clockIn ? format(new Date(entry.clockIn), "MMM d, h:mm a") : "Pending",
        href: `/timesheets`,
        icon: Clock,
        priority: "medium",
      });
    });

    return items;
  }, [pendingBills, pendingTimesheets]);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <Card className="border shadow-sm h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            <CardTitle className="text-base font-semibold">Requires Attention</CardTitle>
          </div>
          <Badge variant="destructive" className="font-mono">
            {pendingBills.length + pendingTimesheets.length + flaggedCount}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-2">
        {attentionItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <CheckCircle2 className="h-12 w-12 text-green-500 mb-3" />
            <p className="font-medium text-green-600 dark:text-green-400">All caught up!</p>
            <p className="text-sm text-muted-foreground">No items require your attention</p>
          </div>
        ) : (
          <>
            {attentionItems.map((item, index) => {
              const ItemIcon = item.icon;
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.05 }}
                  onClick={() => setLocation(item.href)}
                  className="flex items-center gap-3 p-3 rounded-lg border bg-background/50 hover-elevate cursor-pointer group"
                  data-testid={`attention-item-${item.id}`}
                >
                  <div className={cn(
                    "p-2 rounded-lg shrink-0",
                    item.type === "invoice" ? "bg-amber-500/10 text-amber-500" :
                    item.type === "timesheet" ? "bg-blue-500/10 text-blue-500" :
                    "bg-red-500/10 text-red-500"
                  )}>
                    <ItemIcon className="h-4 w-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{item.title}</p>
                    <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                  </div>
                  {item.amount !== undefined && (
                    <span className="text-sm font-semibold shrink-0">{formatCurrency(item.amount)}</span>
                  )}
                  <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                </motion.div>
              );
            })}
            
            {(pendingBills.length > 5 || pendingTimesheets.length > 3) && (
              <div className="pt-2 flex gap-2 flex-wrap">
                {pendingBills.length > 5 && (
                  <Link href="/review?status=pending">
                    <Button variant="outline" size="sm" className="text-xs">
                      +{pendingBills.length - 5} more invoices
                      <ArrowRight className="h-3 w-3 ml-1" />
                    </Button>
                  </Link>
                )}
                {pendingTimesheets.length > 3 && (
                  <Link href="/timesheets">
                    <Button variant="outline" size="sm" className="text-xs">
                      +{pendingTimesheets.length - 3} more timesheets
                      <ArrowRight className="h-3 w-3 ml-1" />
                    </Button>
                  </Link>
                )}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function QuickActionsAndActivitySection({ recentApprovals }: { recentApprovals: ProcessedEmail[] }) {
  const [, setLocation] = useLocation();

  const { data: activityEvents, isLoading: activityLoading } = useQuery<ActivityEvent[]>({
    queryKey: ["/api/activity-events"],
    refetchInterval: 30000,
  });

  const quickActions = [
    { label: "Upload Invoice", icon: Upload, href: "/upload-invoice", variant: "default" as const },
    { label: "View Jobs", icon: Briefcase, href: "/jobs", variant: "outline" as const },
    { label: "Review Queue", icon: Eye, href: "/review?status=pending", variant: "outline" as const },
    { label: "Timesheets", icon: Timer, href: "/timesheets", variant: "outline" as const },
  ];

  const formatCurrency = (amount: number | null) => {
    if (amount === null || amount === undefined) return "$0";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getActivityIcon = (iconType: string | null) => {
    const icons: Record<string, typeof Clock> = {
      clock: Clock,
      receipt: Receipt,
      check: CheckCircle2,
      alert: AlertTriangle,
      briefcase: Briefcase,
      users: Users,
      document: FileText,
    };
    return icons[iconType || "activity"] || Activity;
  };

  const getActivityColor = (colorHint: string | null) => {
    const colors: Record<string, string> = {
      success: "bg-green-500/10 text-green-500",
      warning: "bg-amber-500/10 text-amber-500",
      error: "bg-red-500/10 text-red-500",
      info: "bg-blue-500/10 text-blue-500",
      primary: "bg-primary/10 text-primary",
    };
    return colors[colorHint || "info"] || "bg-muted text-muted-foreground";
  };

  return (
    <div className="space-y-4 h-full flex flex-col">
      <Card className="border shadow-sm">
        <CardHeader className="pb-3">
          <div className="flex items-center gap-2">
            <HardHat className="h-5 w-5 text-primary" />
            <CardTitle className="text-base font-semibold">Quick Actions</CardTitle>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-2">
            {quickActions.map((action) => {
              const ActionIcon = action.icon;
              return (
                <Button
                  key={action.label}
                  variant={action.variant}
                  className="h-auto py-3 flex flex-col gap-1.5"
                  onClick={() => setLocation(action.href)}
                  data-testid={`quick-action-${action.label.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <ActionIcon className="h-5 w-5" />
                  <span className="text-xs">{action.label}</span>
                </Button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="border shadow-sm flex-1">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-primary" />
              <CardTitle className="text-base font-semibold">Recent Activity</CardTitle>
            </div>
            <div className="flex items-center gap-1">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-500 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
              </span>
              <span className="text-[10px] text-muted-foreground">Live</span>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {activityLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : activityEvents && activityEvents.length > 0 ? (
            <div className="space-y-2 max-h-[200px] overflow-y-auto">
              {activityEvents
                .filter(event => event.title && !event.title.includes('undefined') && event.actorName)
                .slice(0, 5)
                .map((event, i) => {
                  const IconComponent = getActivityIcon(event.iconType);
                  return (
                    <motion.div
                      key={event.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="flex items-start gap-3 p-2 rounded-md hover-elevate"
                      data-testid={`activity-event-${event.id}`}
                    >
                      <div className={cn("p-1.5 rounded-md shrink-0", getActivityColor(event.colorHint))}>
                        <IconComponent className="h-3 w-3" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium truncate">{event.title}</p>
                        <p className="text-[10px] text-muted-foreground truncate">{event.description}</p>
                        <p className="text-[9px] text-muted-foreground/70">
                          {event.actorName && <span>{event.actorName} • </span>}
                          {event.createdAt && format(new Date(event.createdAt), "h:mm a")}
                        </p>
                      </div>
                    </motion.div>
                  );
                })}
            </div>
          ) : recentApprovals && recentApprovals.length > 0 ? (
            <div className="space-y-2">
              {recentApprovals.slice(0, 4).map((approval, i) => (
                <motion.div
                  key={approval.id}
                  initial={{ opacity: 0, x: 10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="flex items-center justify-between gap-2 p-2 rounded-md hover-elevate"
                  data-testid={`recent-approval-${approval.id}`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1.5 rounded-md bg-green-500/10">
                      <CheckCircle2 className="h-3 w-3 text-green-500" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-medium truncate">{approval.vendorName || "Unknown"}</p>
                      <p className="text-[10px] text-muted-foreground">{approval.invoiceNumber || "No #"}</p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold shrink-0">{formatCurrency(approval.total)}</span>
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-6">
              <Activity className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
              <p className="text-xs text-muted-foreground">No recent activity</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ModernDashboard() {
  const { data: adminData, isLoading: adminLoading } = useQuery<AdminDashboardData>({
    queryKey: ["/api/dashboard/admin"],
    retry: 1,
  });

  const { data: directorData, isLoading: directorLoading } = useQuery<DirectorDashboardData>({
    queryKey: ["/api/dashboard/director"],
    retry: 1,
  });

  const { data: approvedEmails } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails", "approved"],
    queryFn: async () => {
      const res = await fetch("/api/emails?status=approved");
      return res.json();
    },
    staleTime: 60000,
  });

  const isLoading = adminLoading || directorLoading;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const totalPendingValue = adminData?.pendingBills?.reduce((sum, e) => sum + (e.total || 0), 0) || 0;
  const totalApprovedValue = approvedEmails?.reduce((sum, e) => sum + (e.total || 0), 0) || 0;
  const pendingApprovalsCount = (adminData?.pendingBillsCount || 0) + (adminData?.pendingTimesheetsCount || 0);
  const hoursThisWeek = (directorData as any)?.hoursThisWeek || 0;

  const jobsByStatus = directorData?.jobsByStatus || {
    active: 0,
    approved: 0,
    pending: 0,
    created: 0,
    closed: 0,
    completed: 0,
  };

  if (isLoading) {
    return (
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <Skeleton className="h-7 w-48 mb-2" />
            <Skeleton className="h-4 w-64" />
          </div>
        </div>
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="border">
              <CardContent className="p-6">
                <Skeleton className="h-4 w-24 mb-3" />
                <Skeleton className="h-9 w-20 mb-2" />
                <Skeleton className="h-3 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
        <Skeleton className="h-[180px] w-full" />
        <div className="grid lg:grid-cols-5 gap-4">
          <Skeleton className="h-[400px] lg:col-span-3" />
          <Skeleton className="h-[400px] lg:col-span-2" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between gap-4 flex-wrap"
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2" data-testid="text-dashboard-title">
            Dashboard
            <Badge variant="secondary" className="font-normal text-xs">
              {format(new Date(), "EEEE, MMMM d")}
            </Badge>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Welcome back. Here's what's happening with your projects.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/reports">
            <Button variant="outline" size="sm" data-testid="button-view-reports">
              <FileText className="h-4 w-4 mr-2" />
              Reports
            </Button>
          </Link>
        </div>
      </motion.div>

      <motion.div 
        variants={staggerContainer} 
        initial="initial" 
        animate="animate" 
        className="grid md:grid-cols-2 lg:grid-cols-4 gap-4"
      >
        <KPICard
          title="Active Jobs"
          value={directorData?.totalActiveProjects || 0}
          subtitle={`${jobsByStatus.approved || 0} approved, ${jobsByStatus.pending || 0} pending`}
          icon={Briefcase}
          variant="primary"
          trend={directorData?.totalActiveProjects && directorData.totalActiveProjects > 0 ? "up" : "neutral"}
          trendValue={directorData?.totalActiveProjects ? `${directorData.totalActiveProjects} active` : undefined}
          href="/jobs"
        />
        <KPICard
          title="Pipeline Value"
          value={formatCurrency(totalPendingValue)}
          subtitle={`${adminData?.pendingBillsCount || 0} pending invoices`}
          icon={DollarSign}
          variant="warning"
          href="/review?status=pending"
        />
        <KPICard
          title="Pending Approvals"
          value={pendingApprovalsCount}
          subtitle={`${adminData?.pendingBillsCount || 0} invoices, ${adminData?.pendingTimesheetsCount || 0} timesheets`}
          icon={FileCheck}
          variant={pendingApprovalsCount > 0 ? "accent" : "success"}
          href="/review?status=pending"
        />
        <KPICard
          title="This Week's Hours"
          value={hoursThisWeek.toFixed(1)}
          subtitle="Hours logged by team"
          icon={Clock}
          variant="success"
          href="/timesheets"
        />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
      >
        <PipelineStrip jobsByStatus={jobsByStatus} />
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="grid lg:grid-cols-5 gap-4"
      >
        <div className="lg:col-span-3">
          <RequiresAttentionSection 
            pendingBills={adminData?.pendingBills || []}
            pendingTimesheets={adminData?.pendingTimesheets || []}
            flaggedCount={adminData?.stats?.flagged || 0}
          />
        </div>
        <div className="lg:col-span-2">
          <QuickActionsAndActivitySection 
            recentApprovals={adminData?.recentApprovals || []}
          />
        </div>
      </motion.div>
    </div>
  );
}

export default function Dashboard() {
  const { viewAsRole } = useViewAsRole();

  const { data: roleData, isLoading: roleLoading } = useQuery<UserRoleData>({
    queryKey: ["/api/dashboard/role"],
    staleTime: 0,
    refetchOnMount: 'always',
  });

  if (roleLoading) {
    return (
      <div className="p-6">
        <div className="space-y-4">
          <Skeleton className="h-8 w-64" />
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <Card key={i} className="border shadow-sm">
                <CardContent className="p-6">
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

  return <ModernDashboard />;
}
