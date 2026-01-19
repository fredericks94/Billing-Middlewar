import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { AnimatedCounter } from "@/components/animated-counter";
import { staggerContainer, cardVariant, listItemVariant } from "@/lib/motion";
import { useIsMobile } from "@/hooks/use-mobile";
import { 
  Clock, 
  AlertTriangle, 
  CheckCircle2,
  Play,
  Square,
  TrendingUp,
  Calendar,
  MapPin,
  Users,
  CalendarDays,
  Timer,
  ClipboardCheck,
  Bug,
  Sparkles,
  Flame,
  Target,
  Car,
  DollarSign,
  Hourglass,
  FileText,
  Wallet,
} from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";
import { format, isToday, parseISO } from "date-fns";
import type { TimeEntry } from "@shared/schema";

interface FieldWorkerDashboardData {
  weeklyHours: number;
  targetHours: number;
  monthlyRollingAverage: number;
  isCompliant: boolean;
  recentEntries: TimeEntry[];
  activeEntry: TimeEntry | null;
  weekStart: string | null;
  weekEnd: string | null;
  punctuality: {
    onTimeCount: number;
    lateCount: number;
    totalClockIns: number;
    percentage: number;
    currentStreak: number;
  };
  logQuality: {
    score: number;
    logsThisWeek: number;
  };
  defects: {
    open: number;
    resolved: number;
    total: number;
  };
  productivityRate: number;
  aiInsight: string;
  timeSummary: {
    totalEntries: number;
    workHours: number;
    pendingEntries: number;
    travelHours: number;
    kilometers: number;
    totalEarnings: number;
  };
  balance: number;
}

interface WeeklyScheduleItem {
  id: number;
  date: string;
  dayName: string;
  jobOrders: Array<{
    id: number;
    orderNumber: string;
    jobId: string;
    jobName: string | null;
    title: string;
    siteAddress: string | null;
    scheduledStartTime: string | null;
    scheduledEndTime: string | null;
    status: string;
    priority: string | null;
    coworkers: Array<{
      id: number;
      name: string;
      role: string | null;
    }>;
  }>;
}

export default function FieldWorkerDashboard() {
  const isMobile = useIsMobile();
  
  const { data, isLoading } = useQuery<FieldWorkerDashboardData>({
    queryKey: ["/api/dashboard/field-worker"],
  });

  const { data: scheduleData, isLoading: scheduleLoading } = useQuery<WeeklyScheduleItem[]>({
    queryKey: ["/api/dashboard/field-worker/schedule"],
  });

  const progressPercentage = data ? Math.min((data.weeklyHours / data.targetHours) * 100, 100) : 0;
  const hoursRemaining = data ? Math.max(data.targetHours - data.weeklyHours, 0) : 38;

  const hasAnyJobs = scheduleData?.some(day => day.jobOrders.length > 0) ?? false;

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'completed': return 'default';
      case 'in_progress': return 'secondary';
      case 'scheduled': return 'outline';
      case 'cancelled': return 'destructive';
      default: return 'outline';
    }
  };

  const getPriorityColor = (priority: string | null) => {
    switch (priority) {
      case 'urgent': return 'text-red-600 dark:text-red-400';
      case 'high': return 'text-orange-600 dark:text-orange-400';
      default: return 'text-muted-foreground';
    }
  };

  return (
    <div className={cn("p-6 space-y-6 animate-fade-in", isMobile && "p-4 space-y-4")}>
      {/* Mobile-first prominent clock button - Premium WOW effect */}
      {isMobile && (
        <Link href="/time-clock">
          <Card 
            className={cn(
              "border-2 gradient-card-premium card-electric-hover",
              data?.activeEntry 
                ? "border-green-500/50 neon-green-glow" 
                : "border-primary/50 pulse-glow-effect"
            )}
            data-testid="card-mobile-clock"
          >
            <CardContent className="p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className={cn(
                    "h-16 w-16 rounded-full flex items-center justify-center transition-all duration-300",
                    data?.activeEntry 
                      ? "bg-gradient-to-br from-green-500 to-emerald-600 neon-green-glow" 
                      : "bg-gradient-to-br from-primary to-accent electric-blue-glow"
                  )}>
                    {data?.activeEntry ? (
                      <Square className="h-8 w-8 text-white icon-glow-primary" />
                    ) : (
                      <Play className="h-8 w-8 text-white ml-1 icon-glow-blue" />
                    )}
                  </div>
                  <div>
                    <p className={cn(
                      "text-lg font-bold",
                      data?.activeEntry ? "text-shimmer" : ""
                    )}>
                      {data?.activeEntry ? "Currently Clocked In" : "Clock In"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {data?.activeEntry 
                        ? `Since ${format(new Date(data.activeEntry.clockIn), "h:mm a")}`
                        : "Tap to start your day"
                      }
                    </p>
                  </div>
                </div>
                <div className="text-primary icon-glow-primary">
                  <Clock className="h-7 w-7" />
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>
      )}

      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className={cn("text-xl font-semibold", isMobile && "text-lg")} data-testid="text-dashboard-title">
            My Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">Track your hours and compliance status</p>
        </div>
        <Link href="/time-clock" className={cn(isMobile && "hidden")}>
          <Button data-testid="button-time-tracking">
            <Clock className="h-4 w-4 mr-2" />
            Time Clock
          </Button>
        </Link>
      </div>

      {data && !data.isCompliant && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-md p-4"
          data-testid="alert-compliance-warning"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
            <div>
              <h3 className="font-medium text-yellow-800 dark:text-yellow-200">Hours Below Target</h3>
              <p className="text-sm text-yellow-700 dark:text-yellow-300">
                You have worked {data.weeklyHours.toFixed(1)} hours this week. You need {hoursRemaining.toFixed(1)} more hours to meet the 38-hour target.
              </p>
            </div>
          </div>
        </motion.div>
      )}

      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} className={`border shadow-premium card-premium animate-fade-in-up opacity-0 stagger-${i}`}>
              <CardContent className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-24 skeleton-shimmer" />
                  <Skeleton className="h-8 w-8 rounded-lg skeleton-shimmer" />
                </div>
                <Skeleton className="h-10 w-24 skeleton-shimmer" />
                <Skeleton className="h-2 w-full skeleton-shimmer" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <motion.div variants={staggerContainer} initial="initial" animate="animate" className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium card-premium card-lift stat-card stat-card-primary gradient-card-primary">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Weekly Hours
                  <div className="h-8 w-8 rounded-lg icon-gradient-primary flex items-center justify-center">
                    <Clock className="h-4 w-4 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold stat-value-premium kpi-value" data-testid="text-weekly-hours">
                    <AnimatedCounter value={data?.weeklyHours || 0} formatValue={(v) => v.toFixed(1)} />
                  </span>
                  <span className="text-muted-foreground">/ {data?.targetHours} hours</span>
                </div>
                <Progress value={progressPercentage} className="h-2" data-testid="progress-weekly-hours" />
                <p className="text-xs text-muted-foreground">
                  {data?.weekStart && data?.weekEnd ? 
                    `Week of ${format(new Date(data.weekStart), "MMM d")} - ${format(new Date(data.weekEnd), "MMM d")}` :
                    "Current week"
                  }
                </p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium card-premium card-lift stat-card stat-card-accent gradient-card-accent">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Monthly Average
                  <div className="h-8 w-8 rounded-lg icon-gradient-accent flex items-center justify-center">
                    <TrendingUp className="h-4 w-4 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold stat-value-premium kpi-value" data-testid="text-monthly-average">
                    <AnimatedCounter value={data?.monthlyRollingAverage || 0} formatValue={(v) => v.toFixed(1)} />
                  </span>
                  <span className="text-muted-foreground">hrs/week</span>
                </div>
                <p className="text-xs text-muted-foreground">Rolling 4-week average</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className={cn(
              "border shadow-premium card-premium card-lift",
              data?.isCompliant 
                ? "stat-card stat-card-success gradient-success-subtle" 
                : "stat-card stat-card-warning gradient-warning-subtle"
            )}>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Compliance Status
                  <div className={cn(
                    "h-8 w-8 rounded-lg flex items-center justify-center",
                    data?.isCompliant ? "icon-gradient-success" : "icon-gradient-warning"
                  )}>
                    {data?.isCompliant ? 
                      <CheckCircle2 className="h-4 w-4 text-white" /> : 
                      <AlertTriangle className="h-4 w-4 text-white" />
                    }
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Badge 
                  variant={data?.isCompliant ? "default" : "secondary"}
                  className={cn(
                    data?.isCompliant ? "bg-green-600" : "bg-yellow-600"
                  )}
                  data-testid="badge-compliance-status"
                >
                  {data?.isCompliant ? "Compliant" : "Below Target"}
                </Badge>
                <p className="text-xs text-muted-foreground mt-2">
                  {data?.isCompliant ? 
                    "You are meeting the 38-hour weekly requirement" : 
                    "Work more hours to meet compliance"
                  }
                </p>
              </CardContent>
            </Card>
          </motion.div>

          {/* Punctuality Card */}
          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium card-premium card-lift gradient-card-premium">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Punctuality
                  <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center">
                    <Timer className="h-4 w-4 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-bold stat-value-premium kpi-value" data-testid="text-punctuality-percentage">
                    <AnimatedCounter value={data?.punctuality?.percentage || 0} />
                  </span>
                  <span className="text-muted-foreground">% on-time</span>
                </div>
                <div className="flex items-center gap-4 text-xs">
                  <div className="flex items-center gap-1">
                    <span className="text-green-600 dark:text-green-400 font-medium" data-testid="text-ontime-count">
                      {data?.punctuality?.onTimeCount || 0}
                    </span>
                    <span className="text-muted-foreground">on-time</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-red-600 dark:text-red-400 font-medium" data-testid="text-late-count">
                      {data?.punctuality?.lateCount || 0}
                    </span>
                    <span className="text-muted-foreground">late</span>
                  </div>
                </div>
                {(data?.punctuality?.currentStreak || 0) > 0 && (
                  <div className="flex items-center gap-1 text-xs">
                    <Flame className="h-3 w-3 text-orange-500" />
                    <span className="text-muted-foreground" data-testid="text-punctuality-streak">
                      {data?.punctuality?.currentStreak} day streak
                    </span>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>

          {/* Job Log Quality Card */}
          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium card-premium card-lift gradient-card-premium">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Log Quality
                  <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center">
                    <ClipboardCheck className="h-4 w-4 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-4">
                  <div className="relative h-16 w-16">
                    <svg className="h-16 w-16 transform -rotate-90">
                      <circle
                        cx="32"
                        cy="32"
                        r="28"
                        className="stroke-muted fill-none"
                        strokeWidth="6"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r="28"
                        className="fill-none stroke-violet-500"
                        strokeWidth="6"
                        strokeDasharray={`${(data?.logQuality?.score || 0) * 1.76} 176`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-bold" data-testid="text-log-quality-score">
                        {data?.logQuality?.score || 0}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-medium">Quality Score</p>
                    <p className="text-xs text-muted-foreground" data-testid="text-logs-this-week">
                      {data?.logQuality?.logsThisWeek || 0} logs this week
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>

          {/* Defect Summary Card */}
          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium card-premium card-lift gradient-card-premium">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Defects
                  <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-rose-500 to-red-600 flex items-center justify-center">
                    <Bug className="h-4 w-4 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-2 rounded-md bg-red-50 dark:bg-red-900/20">
                    <span className="text-2xl font-bold text-red-600 dark:text-red-400" data-testid="text-open-defects">
                      {data?.defects?.open || 0}
                    </span>
                    <p className="text-xs text-muted-foreground">Open</p>
                  </div>
                  <div className="text-center p-2 rounded-md bg-green-50 dark:bg-green-900/20">
                    <span className="text-2xl font-bold text-green-600 dark:text-green-400" data-testid="text-resolved-defects">
                      {data?.defects?.resolved || 0}
                    </span>
                    <p className="text-xs text-muted-foreground">Resolved</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  {data?.defects?.total || 0} total defects tracked
                </p>
              </CardContent>
            </Card>
          </motion.div>

          {/* Time Summary Card - Personal time stats */}
          <motion.div variants={cardVariant} className="md:col-span-2 lg:col-span-3">
            <Card className="border shadow-premium card-premium gradient-card-premium" data-testid="card-time-summary">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Time Summary
                  <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center">
                    <Clock className="h-4 w-4 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
                  <div className="text-center p-3 rounded-md bg-muted/50">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <span className="text-2xl font-bold" data-testid="text-total-entries">
                      {data?.timeSummary?.totalEntries || 0}
                    </span>
                    <p className="text-xs text-muted-foreground">Entries</p>
                  </div>
                  <div className="text-center p-3 rounded-md bg-blue-50 dark:bg-blue-900/20">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Clock className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="text-2xl font-bold text-blue-600 dark:text-blue-400" data-testid="text-work-hours">
                      {data?.timeSummary?.workHours || 0}
                    </span>
                    <p className="text-xs text-muted-foreground">Work Hrs</p>
                  </div>
                  <div className="text-center p-3 rounded-md bg-orange-50 dark:bg-orange-900/20">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Hourglass className="h-4 w-4 text-orange-600 dark:text-orange-400" />
                    </div>
                    <span className="text-2xl font-bold text-orange-600 dark:text-orange-400" data-testid="text-pending-entries">
                      {data?.timeSummary?.pendingEntries || 0}
                    </span>
                    <p className="text-xs text-muted-foreground">Pending</p>
                  </div>
                  <div className="text-center p-3 rounded-md bg-purple-50 dark:bg-purple-900/20">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <Car className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    </div>
                    <span className="text-2xl font-bold text-purple-600 dark:text-purple-400" data-testid="text-travel-hours">
                      {data?.timeSummary?.travelHours || 0}
                    </span>
                    <p className="text-xs text-muted-foreground">Travel Hrs</p>
                  </div>
                  <div className="text-center p-3 rounded-md bg-cyan-50 dark:bg-cyan-900/20">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <MapPin className="h-4 w-4 text-cyan-600 dark:text-cyan-400" />
                    </div>
                    <span className="text-2xl font-bold text-cyan-600 dark:text-cyan-400" data-testid="text-kilometers">
                      {data?.timeSummary?.kilometers || 0}
                    </span>
                    <p className="text-xs text-muted-foreground">KM</p>
                  </div>
                  <div className="text-center p-3 rounded-md bg-green-50 dark:bg-green-900/20">
                    <div className="flex items-center justify-center gap-1 mb-1">
                      <DollarSign className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                    <span className="text-2xl font-bold text-green-600 dark:text-green-400" data-testid="text-total-earnings">
                      ${(data?.timeSummary?.totalEarnings || 0).toLocaleString()}
                    </span>
                    <p className="text-xs text-muted-foreground">Earnings</p>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground text-center mt-3">
                  {data?.weekStart && data?.weekEnd ? 
                    `Week of ${format(new Date(data.weekStart), "MMM d")} - ${format(new Date(data.weekEnd), "MMM d")}` :
                    "This week's summary"
                  }
                </p>
              </CardContent>
            </Card>
          </motion.div>

          {/* Balance Owed Card - Only show if there's a non-zero balance */}
          {data?.balance && data.balance !== 0 && (
            <motion.div variants={cardVariant} className="md:col-span-2 lg:col-span-3">
              <Card className={cn(
                "border shadow-premium card-premium",
                data?.balance && data.balance > 0 ? "border-red-200 dark:border-red-800" : "border-green-200 dark:border-green-800"
              )} data-testid="card-balance">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                    Account Balance
                    <div className={cn(
                      "h-8 w-8 rounded-lg flex items-center justify-center",
                      data?.balance && data.balance > 0 
                        ? "bg-gradient-to-br from-red-500 to-orange-600" 
                        : "bg-gradient-to-br from-green-500 to-emerald-600"
                    )}>
                      <Wallet className="h-4 w-4 text-white" />
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-center p-4">
                    <div className="text-center">
                      <span className={cn(
                        "text-3xl font-bold",
                        data?.balance && data.balance > 0 ? "text-red-600 dark:text-red-400" : "text-green-600 dark:text-green-400"
                      )} data-testid="text-employee-balance">
                        ${Math.abs(data?.balance || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                      <p className="text-sm text-muted-foreground mt-1">
                        {data?.balance && data.balance > 0 ? "You owe the company" : "Company owes you"}
                      </p>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground text-center">
                    Contact your manager for details about this balance
                  </p>
                </CardContent>
              </Card>
            </motion.div>
          )}
        </motion.div>
      )}

      {/* AI Productivity Insights */}
      {data?.aiInsight && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="border shadow-premium card-premium gradient-card-premium neon-border" data-testid="card-ai-insights">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <div className="h-6 w-6 rounded-md bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                  <Sparkles className="h-3 w-3 text-white" />
                </div>
                AI Productivity Insight
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed" data-testid="text-ai-insight">
                {data.aiInsight}
              </p>
              <div className="flex items-center gap-2 mt-3">
                <Target className="h-4 w-4 text-muted-foreground" />
                <Progress value={data?.productivityRate || 0} className="h-2 flex-1" />
                <span className="text-xs font-medium" data-testid="text-productivity-rate">
                  {data?.productivityRate || 0}%
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">Productivity Rate</p>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Weekly Schedule Section */}
      <div className="border-t pt-6" data-testid="section-weekly-schedule">
        <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
          <h2 className="section-header-premium flex items-center gap-2">
            <CalendarDays className="h-4 w-4" />
            THIS WEEK'S SCHEDULE
          </h2>
        </div>

        {scheduleLoading ? (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <Card key={i} className={`min-w-[200px] flex-shrink-0 border card-premium animate-fade-in-up opacity-0 stagger-${Math.min(i, 5)}`}>
                <CardHeader className="p-3 pb-2">
                  <div className="flex justify-between gap-2">
                    <Skeleton className="h-4 w-12 skeleton-shimmer" />
                    <Skeleton className="h-4 w-16 skeleton-shimmer" />
                  </div>
                </CardHeader>
                <CardContent className="p-3 pt-0">
                  <Skeleton className="h-24 w-full skeleton-shimmer rounded-md" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : !hasAnyJobs ? (
          <Card className="border">
            <CardContent className="p-8 text-center">
              <CalendarDays className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No jobs scheduled this week</p>
            </CardContent>
          </Card>
        ) : (
          <ScrollArea className="w-full">
            <div className="flex gap-3 pb-4">
              {scheduleData?.map((day) => {
                const dayDate = parseISO(day.date);
                const isCurrentDay = isToday(dayDate);
                const shortDayName = day.dayName.slice(0, 3);
                const dateFormatted = format(dayDate, "MMM d");
                
                return (
                  <Card 
                    key={day.id}
                    className={cn(
                      "min-w-[200px] flex-shrink-0 border card-premium card-lift shadow-premium",
                      isCurrentDay && "ring-2 ring-primary border-primary glow-primary"
                    )}
                    data-testid={`card-schedule-day-${day.date.split('T')[0]}`}
                  >
                    <CardHeader className={cn(
                      "p-3 pb-2",
                      isCurrentDay && "bg-primary/5"
                    )}>
                      <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                        <span className={cn(isCurrentDay && "text-primary font-semibold")}>
                          {shortDayName}
                        </span>
                        <span className={cn(
                          "text-xs",
                          isCurrentDay ? "text-primary font-medium" : "text-muted-foreground"
                        )}>
                          {dateFormatted}
                        </span>
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="p-3 pt-0 space-y-2">
                      {day.jobOrders.length === 0 ? (
                        <p className="text-xs text-muted-foreground py-4 text-center">
                          No jobs scheduled
                        </p>
                      ) : (
                        day.jobOrders.map((job) => (
                          <Link 
                            key={job.id} 
                            href={`/jobs/${job.jobId}`}
                            className="block"
                          >
                            <div 
                              className="p-2 rounded-md bg-muted/50 space-y-1 cursor-pointer transition-colors hover:bg-muted"
                              data-testid={`card-job-${job.id}`}
                            >
                              <div className="flex items-start justify-between gap-1">
                                <p className={cn(
                                  "text-sm font-medium leading-tight",
                                  getPriorityColor(job.priority)
                                )}>
                                  {job.jobName || job.title}
                                </p>
                                <Badge variant={getStatusVariant(job.status)}>
                                  {job.status.replace('_', ' ')}
                                </Badge>
                              </div>
                              
                              {(job.scheduledStartTime || job.scheduledEndTime) && (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <Clock className="h-3 w-3" />
                                  <span>
                                    {job.scheduledStartTime || '?'} - {job.scheduledEndTime || '?'}
                                  </span>
                                </div>
                              )}
                              
                              {job.siteAddress && (
                                <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                  <MapPin className="h-3 w-3" />
                                  <span className="truncate">{job.siteAddress}</span>
                                </div>
                              )}
                              
                              {job.coworkers.length > 0 && (
                                <div 
                                  className="flex items-center gap-1 text-xs text-muted-foreground pt-1"
                                  data-testid={`text-coworkers-${job.id}`}
                                >
                                  <Users className="h-3 w-3" />
                                  <div className="flex items-center gap-1">
                                    <span>With:</span>
                                    <div className="flex -space-x-1">
                                      {job.coworkers.slice(0, 3).map((coworker) => (
                                        <Avatar key={coworker.id} className="h-4 w-4 border border-background">
                                          <AvatarFallback className="text-[8px]">
                                            {coworker.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                                          </AvatarFallback>
                                        </Avatar>
                                      ))}
                                    </div>
                                    <span className="truncate">
                                      {job.coworkers.map(c => c.name.split(' ')[0]).join(', ')}
                                    </span>
                                  </div>
                                </div>
                              )}
                            </div>
                          </Link>
                        ))
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
            <ScrollBar orientation="horizontal" />
          </ScrollArea>
        )}
      </div>

      {data?.activeEntry && (
        <Card className="border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 shadow-premium">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Play className="h-4 w-4 text-green-600" />
              Currently Clocked In
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div>
                <p className="font-medium" data-testid="text-active-job">{data.activeEntry.jobName || "No job assigned"}</p>
                <p className="text-sm text-muted-foreground">
                  Started at {format(new Date(data.activeEntry.clockIn), "h:mm a")}
                </p>
              </div>
              <Link href="/time-tracking">
                <Button variant="outline" size="sm" data-testid="button-clock-out">
                  <Square className="h-4 w-4 mr-2" />
                  Clock Out
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="border-t pt-6">
        <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
          <h2 className="section-header-premium" data-testid="section-recent-entries">RECENT TIME ENTRIES</h2>
          <Link href="/time-tracking" className="jt-view-all" data-testid="link-view-all-entries">
            View All
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Card key={i} className={`border shadow-premium card-premium animate-fade-in-up opacity-0 stagger-${i}`}>
                <CardContent className="p-3">
                  <div className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Skeleton className="h-8 w-8 rounded-lg skeleton-shimmer" />
                      <div className="space-y-2">
                        <Skeleton className="h-4 w-32 skeleton-shimmer" />
                        <Skeleton className="h-3 w-24 skeleton-shimmer" />
                      </div>
                    </div>
                    <div className="text-right space-y-2">
                      <Skeleton className="h-4 w-16 skeleton-shimmer" />
                      <Skeleton className="h-5 w-12 skeleton-shimmer" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : data?.recentEntries && data.recentEntries.length > 0 ? (
          <motion.div variants={staggerContainer} initial="initial" animate="animate" className="space-y-2">
            {data.recentEntries.map((entry) => (
              <motion.div key={entry.id} variants={listItemVariant}>
                <Card className="border shadow-premium card-premium card-lift" data-testid={`card-entry-${entry.id}`}>
                  <CardContent className="p-3">
                    <div className="flex items-center justify-between gap-4 flex-wrap">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg icon-gradient-primary flex items-center justify-center">
                          <Calendar className="h-4 w-4 text-white" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{entry.jobName || "No job"}</p>
                          <p className="text-xs text-muted-foreground">
                            {format(new Date(entry.clockIn), "MMM d, yyyy")}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-sm kpi-value">{entry.totalHours?.toFixed(1) || "0"} hrs</p>
                        <Badge variant="outline">
                          {entry.status}
                        </Badge>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <Card className="border">
            <CardContent className="p-8 text-center">
              <Clock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No recent time entries</p>
              <Link href="/time-tracking">
                <Button className="mt-4" data-testid="button-start-tracking">Start Tracking</Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
