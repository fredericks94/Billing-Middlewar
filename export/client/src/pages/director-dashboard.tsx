import { useQuery, useMutation } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { staggerContainer, cardVariant } from "@/lib/motion";
import { 
  Clock, 
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Briefcase,
  Users,
  TrendingUp,
  DollarSign,
  RefreshCw,
  ArrowRight,
  FileText,
  BarChart3,
  Zap,
  Target,
  Activity,
  Sparkles,
  MessageSquare,
  ShieldCheck,
  UserCheck,
  Send,
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { ProcessedEmail, TimeEntry, ActivityEvent } from "@shared/schema";

interface DashboardStats {
  totalProcessed: number;
  pendingReview: number;
  autoApproved: number;
  flagged: number;
}

interface JobtreadJob {
  id: number;
  jobtreadId: string;
  name: string;
  number: string;
  status: string;
  address: string | null;
}

interface AdminDashboardData {
  pendingTimesheetsCount: number;
  pendingTimesheets: TimeEntry[];
  pendingBillsCount: number;
  pendingBills: ProcessedEmail[];
  recentApprovals: ProcessedEmail[];
  stats: DashboardStats;
  employeesCount: number;
  totalEmployees: number;
}

interface ProjectManagerDashboardData {
  totalActiveProjects: number;
  pendingAttention: number;
  recentJobs: JobtreadJob[];
  jobsByStatus: {
    approved: number;
    pending: number;
    created: number;
    closed: number;
  };
}

function MetricCapsule({ 
  label, 
  value, 
  subtext, 
  icon: Icon, 
  variant = "default",
  delay = 0 
}: { 
  label: string;
  value: string | number;
  subtext?: string;
  icon: any;
  variant?: "default" | "success" | "warning" | "accent";
  delay?: number;
}) {
  const variants = {
    default: "from-primary/20 to-primary/5 border-primary/30",
    success: "from-green-500/20 to-green-500/5 border-green-500/30",
    warning: "from-amber-500/20 to-amber-500/5 border-amber-500/30",
    accent: "from-coral/20 to-coral/5 border-coral/30",
  };

  const iconVariants = {
    default: "bg-primary/20 text-primary",
    success: "bg-green-500/20 text-green-500",
    warning: "bg-amber-500/20 text-amber-500",
    accent: "bg-coral/20 text-coral",
  };

  const valueVariants = {
    default: "text-primary",
    success: "text-green-500",
    warning: "text-amber-500",
    accent: "text-coral",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay, duration: 0.4, type: "spring", stiffness: 300 }}
      whileHover={{ scale: 1.02, y: -2 }}
      className={cn(
        "relative group flex-1 min-w-[200px] p-4 rounded-xl border bg-gradient-to-br backdrop-blur-sm",
        variants[variant]
      )}
    >
      <div className="absolute inset-0 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-300 bg-gradient-to-br from-white/5 to-transparent" />
      
      <div className="relative flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">{label}</p>
          <motion.p 
            className={cn("text-2xl font-bold tracking-tight", valueVariants[variant])}
            initial={{ scale: 0.5 }}
            animate={{ scale: 1 }}
            transition={{ delay: delay + 0.1, type: "spring", stiffness: 400 }}
          >
            {value}
          </motion.p>
          {subtext && (
            <p className="text-xs text-muted-foreground mt-1">{subtext}</p>
          )}
        </div>
        <div className={cn("p-2 rounded-lg", iconVariants[variant])}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </motion.div>
  );
}

function GlassPanel({ 
  children, 
  className,
  glowColor = "primary"
}: { 
  children: React.ReactNode;
  className?: string;
  glowColor?: "primary" | "success" | "warning" | "accent";
}) {
  const glowColors = {
    primary: "hover:shadow-[0_0_30px_-5px_hsl(var(--primary)/0.3)]",
    success: "hover:shadow-[0_0_30px_-5px_rgba(34,197,94,0.3)]",
    warning: "hover:shadow-[0_0_30px_-5px_rgba(245,158,11,0.3)]",
    accent: "hover:shadow-[0_0_30px_-5px_hsl(var(--coral)/0.3)]",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "relative rounded-xl border bg-card/80 backdrop-blur-sm transition-all duration-300",
        glowColors[glowColor],
        className
      )}
      style={{ pointerEvents: 'auto' }}
    >
      <div className="relative" style={{ pointerEvents: 'auto' }}>
        {children}
      </div>
    </motion.div>
  );
}

function ActionItem({ 
  icon: Icon, 
  label, 
  count, 
  href, 
  variant = "default" 
}: { 
  icon: any;
  label: string;
  count: number;
  href: string;
  variant?: "default" | "warning" | "success";
}) {
  const variants = {
    default: "bg-primary/10 text-primary",
    warning: "bg-amber-500/10 text-amber-500",
    success: "bg-green-500/10 text-green-500",
  };

  return (
    <Link href={href} className="block outline-none focus:outline-none focus-visible:outline-none">
      <motion.div
        whileHover={{ scale: 1.02, x: 4 }}
        whileTap={{ scale: 0.98 }}
        className="flex items-center gap-3 p-3 rounded-lg border bg-background/50 hover-elevate cursor-pointer group focus:outline-none"
      >
        <div className={cn("p-2 rounded-lg", variants[variant])}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium truncate">{label}</p>
        </div>
        <Badge variant={count > 0 ? "default" : "secondary"} className="shrink-0">
          {count}
        </Badge>
        <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
      </motion.div>
    </Link>
  );
}

export default function DirectorDashboard() {
  const { toast } = useToast();
  
  const { data: adminData, isLoading: adminLoading, error: adminError, isError: isAdminError } = useQuery<AdminDashboardData>({
    queryKey: ["/api/dashboard/admin"],
    retry: 1,
  });

  const { data: pmData, isLoading: pmLoading, error: pmError, isError: isPmError } = useQuery<ProjectManagerDashboardData>({
    queryKey: ["/api/dashboard/project-manager"],
    retry: 1,
  });

  const { data: approvedEmails } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=approved"],
  });

  const { data: activityEvents, isLoading: activityLoading } = useQuery<ActivityEvent[]>({
    queryKey: ["/api/activity-events"],
    refetchInterval: 30000,
  });

  const hasBothErrors = isAdminError && isPmError;

  const calculateComplianceMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest("POST", "/api/dashboard/compliance/calculate");
    },
    onSuccess: () => {
      toast({ title: "Compliance Calculated", description: "Weekly compliance has been recalculated for all employees" });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
    },
    onError: (error: Error) => {
      toast({ title: "Calculation Failed", description: error.message, variant: "destructive" });
    },
  });

  const formatCurrency = (amount: number | null) => {
    if (amount === null || amount === undefined) return "$0.00";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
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
      message: MessageSquare,
      shield: ShieldCheck,
      user_check: UserCheck,
      send: Send,
      dollar: DollarSign,
    };
    return icons[iconType || "activity"] || Activity;
  };

  const getActivityColor = (colorHint: string | null) => {
    const colors: Record<string, string> = {
      success: "bg-green-500/20 text-green-500",
      warning: "bg-amber-500/20 text-amber-500",
      error: "bg-red-500/20 text-red-500",
      info: "bg-blue-500/20 text-blue-500",
      primary: "bg-primary/20 text-primary",
      accent: "bg-coral/20 text-coral",
    };
    return colors[colorHint || "info"] || "bg-muted text-muted-foreground";
  };

  const totalApprovedValue = approvedEmails?.reduce((sum, e) => sum + (e.total || 0), 0) || 0;
  const totalPendingValue = adminData?.pendingBills?.reduce((sum, e) => sum + (e.total || 0), 0) || 0;

  const isLoading = adminLoading || pmLoading;

  const totalJobs = (pmData?.jobsByStatus?.approved || 0) + (pmData?.jobsByStatus?.pending || 0) + 
                    (pmData?.jobsByStatus?.created || 0) + (pmData?.jobsByStatus?.closed || 0);
  const activePercent = totalJobs > 0 ? ((pmData?.totalActiveProjects || 0) / totalJobs) * 100 : 0;

  return (
    <div className="p-6 space-y-6 min-h-full">
      {/* Header */}
      <motion.div 
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between gap-4 flex-wrap"
      >
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Activity className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2" data-testid="text-dashboard-title">
              Command Center
              <Sparkles className="h-4 w-4 text-primary animate-pulse" />
            </h1>
            <p className="text-sm text-muted-foreground">Real-time business intelligence</p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button 
            variant="outline"
            size="sm"
            onClick={() => calculateComplianceMutation.mutate()}
            disabled={calculateComplianceMutation.isPending}
            data-testid="button-calculate-compliance"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", calculateComplianceMutation.isPending && "animate-spin")} />
            Sync
          </Button>
          <Link href="/reports">
            <Button size="sm" data-testid="button-view-reports">
              <BarChart3 className="h-4 w-4 mr-2" />
              Reports
            </Button>
          </Link>
        </div>
      </motion.div>

      {hasBothErrors ? (
        <Card className="border border-destructive/50">
          <CardContent className="p-8 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto text-destructive mb-4" />
            <h3 className="font-semibold mb-2">Failed to load dashboard data</h3>
            <p className="text-sm text-muted-foreground">
              {adminError?.message || pmError?.message || "Unable to fetch dashboard data. Please try again later."}
            </p>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="flex-1 min-w-[200px] p-4 rounded-xl border">
                <Skeleton className="h-4 w-20 mb-2" />
                <Skeleton className="h-8 w-24" />
              </div>
            ))}
          </div>
          <div className="grid lg:grid-cols-3 gap-4">
            <Skeleton className="h-[300px] rounded-xl" />
            <Skeleton className="h-[300px] rounded-xl lg:col-span-2" />
          </div>
        </div>
      ) : (
        <>
          {/* Metric Capsules - Command Bar */}
          <div className="flex flex-wrap gap-4">
            <MetricCapsule
              label="Revenue"
              value={formatCurrency(totalApprovedValue)}
              subtext={`${approvedEmails?.length || 0} approved`}
              icon={TrendingUp}
              variant="success"
              delay={0}
            />
            <MetricCapsule
              label="Pipeline"
              value={formatCurrency(totalPendingValue)}
              subtext={`${adminData?.pendingBillsCount || 0} pending`}
              icon={DollarSign}
              variant="warning"
              delay={0.1}
            />
            <MetricCapsule
              label="Active Jobs"
              value={pmData?.totalActiveProjects || 0}
              subtext={`${pmData?.pendingAttention || 0} need attention`}
              icon={Briefcase}
              variant="default"
              delay={0.2}
            />
            <MetricCapsule
              label="Alerts"
              value={adminData?.stats?.flagged || 0}
              subtext="Items flagged"
              icon={AlertTriangle}
              variant="accent"
              delay={0.3}
            />
          </div>

          {/* Main Grid - Bento Style */}
          <div className="grid lg:grid-cols-12 gap-4">
            {/* Quick Actions Panel */}
            <GlassPanel className="lg:col-span-4 p-4" glowColor="primary">
              <div className="flex items-center gap-2 mb-4">
                <Zap className="h-4 w-4 text-primary" />
                <h3 className="font-semibold text-sm">Quick Actions</h3>
              </div>
              <div className="space-y-2">
                <ActionItem
                  icon={Clock}
                  label="Timesheets"
                  count={adminData?.pendingTimesheetsCount || 0}
                  href="/time-tracking"
                  variant={(adminData?.pendingTimesheetsCount || 0) > 0 ? "warning" : "default"}
                />
                <ActionItem
                  icon={Receipt}
                  label="Vendor Bills"
                  count={adminData?.pendingBillsCount || 0}
                  href="/review"
                  variant={(adminData?.pendingBillsCount || 0) > 0 ? "warning" : "default"}
                />
                <ActionItem
                  icon={Briefcase}
                  label="Active Jobs"
                  count={pmData?.totalActiveProjects || 0}
                  href="/jobs"
                  variant="default"
                />
                <ActionItem
                  icon={Users}
                  label="Employees"
                  count={adminData?.employeesCount || 0}
                  href="/employees"
                  variant="default"
                />
              </div>
            </GlassPanel>

            {/* Projects Overview */}
            <GlassPanel className="lg:col-span-5 p-4" glowColor="success">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-green-500" />
                  <h3 className="font-semibold text-sm">Project Status</h3>
                </div>
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="text-xs text-primary h-auto py-1 px-2"
                  data-testid="button-view-all-jobs"
                  onClick={() => {
                    window.location.href = "/jobs";
                  }}
                >
                  View all <ArrowRight className="h-3 w-3 ml-1" />
                </Button>
              </div>
              
              {/* Status Bars */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm">Active Projects</span>
                    <span className="text-sm font-semibold text-green-500">{pmData?.totalActiveProjects || 0}</span>
                  </div>
                  <Progress value={activePercent} className="h-2" />
                </div>
                
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg bg-green-500/10 border border-green-500/20">
                    <p className="text-xs text-muted-foreground">Approved</p>
                    <p className="text-lg font-bold text-green-500">{pmData?.jobsByStatus?.approved || 0}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                    <p className="text-xs text-muted-foreground">Pending</p>
                    <p className="text-lg font-bold text-amber-500">{pmData?.jobsByStatus?.pending || 0}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                    <p className="text-xs text-muted-foreground">Created</p>
                    <p className="text-lg font-bold text-blue-500">{pmData?.jobsByStatus?.created || 0}</p>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/50 border">
                    <p className="text-xs text-muted-foreground">Closed</p>
                    <p className="text-lg font-bold text-muted-foreground">{pmData?.jobsByStatus?.closed || 0}</p>
                  </div>
                </div>
              </div>
            </GlassPanel>

            {/* Live Activity Feed */}
            <GlassPanel className="lg:col-span-3 p-4" glowColor="accent">
              <div className="flex items-center gap-2 mb-4">
                <Activity className="h-4 w-4 text-coral" />
                <h3 className="font-semibold text-sm">Live Feed</h3>
                <div className="ml-auto flex items-center gap-1">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-coral opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-coral"></span>
                  </span>
                  <span className="text-[10px] text-muted-foreground">Live</span>
                </div>
              </div>
              <div className="space-y-2 max-h-[180px] overflow-y-auto">
                {activityLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-12 w-full" />
                    ))}
                  </div>
                ) : activityEvents && activityEvents.length > 0 ? (
                  activityEvents
                    .filter(event => event.title && !event.title.includes('undefined') && event.actorName)
                    .slice(0, 6)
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
                  })
                ) : (
                  <div className="text-center py-6">
                    <Activity className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
                    <p className="text-xs text-muted-foreground">No recent activity</p>
                    <p className="text-[10px] text-muted-foreground/70">Activity will appear here as it happens</p>
                  </div>
                )}
              </div>
            </GlassPanel>
          </div>

          {/* New Insights Row */}
          <div className="grid lg:grid-cols-3 gap-4">
            {/* This Week Overview */}
            <GlassPanel className="p-4" glowColor="primary">
              <div className="flex items-center gap-2 mb-4">
                <Clock className="h-4 w-4 text-primary" />
                <h3 className="font-semibold text-sm">This Week</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 rounded-lg bg-primary/5 border border-primary/10">
                  <div>
                    <p className="text-xs text-muted-foreground">Hours Logged</p>
                    <p className="text-2xl font-bold text-primary">0</p>
                  </div>
                  <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    <Clock className="h-5 w-5 text-primary" />
                  </div>
                </div>
                <div className="flex items-center justify-between p-3 rounded-lg bg-green-500/5 border border-green-500/10">
                  <div>
                    <p className="text-xs text-muted-foreground">Timesheets</p>
                    <p className="text-lg font-bold text-green-500">0</p>
                  </div>
                  <div className="h-8 w-8 rounded-lg bg-green-500/10 flex items-center justify-center">
                    <FileText className="h-4 w-4 text-green-500" />
                  </div>
                </div>
              </div>
            </GlassPanel>

            {/* Budget Health */}
            <GlassPanel className="p-4" glowColor="success">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="h-4 w-4 text-green-500" />
                <h3 className="font-semibold text-sm">Budget Health</h3>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between p-2 rounded-lg">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full bg-green-500" />
                    <span className="text-sm">On Track</span>
                  </div>
                  <Badge variant="secondary" className="bg-green-500/10 text-green-500">0</Badge>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full bg-amber-500" />
                    <span className="text-sm">Under Budget</span>
                  </div>
                  <Badge variant="secondary" className="bg-amber-500/10 text-amber-500">0</Badge>
                </div>
                <div className="flex items-center justify-between p-2 rounded-lg">
                  <div className="flex items-center gap-2">
                    <div className="h-3 w-3 rounded-full bg-red-500" />
                    <span className="text-sm">Over Budget</span>
                  </div>
                  <Badge variant="secondary" className="bg-red-500/10 text-red-500">0</Badge>
                </div>
              </div>
            </GlassPanel>

            {/* Top Performers */}
            <GlassPanel className="p-4" glowColor="accent">
              <div className="flex items-center gap-2 mb-4">
                <TrendingUp className="h-4 w-4 text-coral" />
                <h3 className="font-semibold text-sm">Top Performers</h3>
              </div>
              <div className="space-y-2">
                <div className="text-center py-6">
                  <Users className="h-8 w-8 mx-auto text-muted-foreground/30 mb-2" />
                  <p className="text-xs text-muted-foreground">No hours logged this week</p>
                  <p className="text-[10px] text-muted-foreground/70">Team stats will appear here</p>
                </div>
              </div>
            </GlassPanel>
          </div>

          {/* Bottom Section - Pending Items */}
          <div className="grid lg:grid-cols-2 gap-4">
            {/* Pending Timesheets */}
            <GlassPanel className="p-4" glowColor="warning">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-amber-500" />
                  <h3 className="font-semibold text-sm">Pending Timesheets</h3>
                </div>
                <Link href="/time-tracking" className="text-xs text-primary hover:underline flex items-center gap-1">
                  Manage <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              {adminData?.pendingTimesheets && adminData.pendingTimesheets.length > 0 ? (
                <div className="space-y-2 max-h-[200px] overflow-y-auto">
                  {adminData.pendingTimesheets.slice(0, 5).map((entry, i) => (
                    <motion.div 
                      key={entry.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border bg-background/50"
                      data-testid={`timesheet-${entry.id}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-8 w-8 rounded-lg bg-amber-500/10 flex items-center justify-center shrink-0">
                          <Clock className="h-4 w-4 text-amber-500" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{entry.jobName || "No job"}</p>
                          <p className="text-xs text-muted-foreground">
                            {entry.clockIn && format(new Date(entry.clockIn), "MMM d, h:mm a")}
                          </p>
                        </div>
                      </div>
                      <Badge variant="secondary" className="shrink-0">{entry.totalHours?.toFixed(1) || 0}h</Badge>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-10 w-10 mx-auto text-green-500 mb-2" />
                  <p className="text-sm text-muted-foreground">All caught up</p>
                </div>
              )}
            </GlassPanel>

            {/* Pending Bills */}
            <GlassPanel className="p-4" glowColor="primary">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Receipt className="h-4 w-4 text-primary" />
                  <h3 className="font-semibold text-sm">Pending Bills</h3>
                </div>
                <Link href="/review?status=pending" className="text-xs text-primary hover:underline flex items-center gap-1">
                  Review <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
              {adminData?.pendingBills && adminData.pendingBills.length > 0 ? (
                <div className="space-y-2 max-h-[200px] overflow-y-auto">
                  {adminData.pendingBills.slice(0, 5).map((bill, i) => (
                    <motion.div 
                      key={bill.id}
                      initial={{ opacity: 0, y: 5 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.05 }}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border bg-background/50"
                      data-testid={`bill-${bill.id}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                          <FileText className="h-4 w-4 text-primary" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{bill.vendorName || "Unknown"}</p>
                          <p className="text-xs text-muted-foreground">{bill.invoiceNumber || "No #"}</p>
                        </div>
                      </div>
                      <span className="font-semibold text-sm shrink-0">{formatCurrency(bill.total)}</span>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-10 w-10 mx-auto text-green-500 mb-2" />
                  <p className="text-sm text-muted-foreground">No pending bills</p>
                </div>
              )}
            </GlassPanel>
          </div>
        </>
      )}
    </div>
  );
}
