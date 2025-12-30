import { useQuery, useMutation } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Download,
  RefreshCw,
  ArrowRight,
  FileText,
  BarChart3,
} from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { ProcessedEmail, TimeEntry } from "@shared/schema";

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

  const totalApprovedValue = approvedEmails?.reduce((sum, e) => sum + (e.total || 0), 0) || 0;
  const totalPendingValue = adminData?.pendingBills?.reduce((sum, e) => sum + (e.total || 0), 0) || 0;

  const isLoading = adminLoading || pmLoading;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold" data-testid="text-dashboard-title">Director Dashboard</h1>
          <p className="text-sm text-muted-foreground">Complete business overview and KPIs</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button 
            variant="outline"
            onClick={() => calculateComplianceMutation.mutate()}
            disabled={calculateComplianceMutation.isPending}
            data-testid="button-calculate-compliance"
          >
            <RefreshCw className={cn("h-4 w-4 mr-2", calculateComplianceMutation.isPending && "animate-spin")} />
            {calculateComplianceMutation.isPending ? "Calculating..." : "Calculate Compliance"}
          </Button>
          <Link href="/reports">
            <Button data-testid="button-view-reports">
              <BarChart3 className="h-4 w-4 mr-2" />
              View Reports
            </Button>
          </Link>
        </div>
      </div>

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
      ) : adminLoading && pmLoading ? (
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
      ) : (
        <motion.div variants={staggerContainer} initial="initial" animate="animate" className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-success gradient-success-subtle">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Revenue (Approved)
                  <div className="h-10 w-10 rounded-lg icon-gradient-success flex items-center justify-center">
                    <TrendingUp className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-2xl font-bold text-green-600 dark:text-green-400" data-testid="text-revenue">{formatCurrency(totalApprovedValue)}</span>
                <p className="text-xs text-muted-foreground mt-1">{approvedEmails?.length || 0} invoices</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-warning gradient-warning-subtle">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Pending Value
                  <div className="h-10 w-10 rounded-lg icon-gradient-warning flex items-center justify-center">
                    <DollarSign className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-2xl font-bold text-yellow-600 dark:text-yellow-400" data-testid="text-pending-value">{formatCurrency(totalPendingValue)}</span>
                <p className="text-xs text-muted-foreground mt-1">{adminData?.pendingBillsCount || 0} bills pending</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-primary gradient-card-primary">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Active Projects
                  <div className="h-10 w-10 rounded-lg icon-gradient-primary flex items-center justify-center">
                    <Briefcase className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-3xl font-bold" data-testid="text-active-projects">{pmData?.totalActiveProjects || 0}</span>
                <p className="text-xs text-muted-foreground mt-1">{pmData?.pendingAttention || 0} need attention</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-accent gradient-card-accent">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Flagged Items
                  <div className="h-10 w-10 rounded-lg icon-gradient-accent flex items-center justify-center">
                    <AlertTriangle className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-3xl font-bold" data-testid="text-flagged-items">{adminData?.stats?.flagged || 0}</span>
                <p className="text-xs text-muted-foreground mt-1">Require attention</p>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      )}

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList data-testid="tabs-dashboard-sections">
          <TabsTrigger value="overview" data-testid="tab-overview">Overview</TabsTrigger>
          <TabsTrigger value="timesheets" data-testid="tab-timesheets">Timesheets</TabsTrigger>
          <TabsTrigger value="invoices" data-testid="tab-invoices">Invoices</TabsTrigger>
          <TabsTrigger value="projects" data-testid="tab-projects">Projects</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid md:grid-cols-3 gap-4">
            <Card className="border shadow-premium">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Timesheets
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {adminLoading ? (
                  <Skeleton className="h-6 w-full" />
                ) : isAdminError ? (
                  <p className="text-xs text-destructive">Failed to load timesheet data</p>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Pending Approval</span>
                      <Badge className="bg-yellow-600" data-testid="badge-pending-timesheets">{adminData?.pendingTimesheetsCount || 0}</Badge>
                    </div>
                    <Link href="/time-tracking" className="jt-view-all" data-testid="link-timesheets">
                      Manage Timesheets <ArrowRight className="h-3 w-3" />
                    </Link>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="border shadow-premium">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary flex items-center gap-2">
                  <Receipt className="h-4 w-4" />
                  Bills & Invoices
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {adminLoading ? (
                  <Skeleton className="h-12 w-full" />
                ) : isAdminError ? (
                  <p className="text-xs text-destructive">Failed to load billing data</p>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Pending Review</span>
                      <Badge className="bg-primary" data-testid="badge-pending-bills">{adminData?.pendingBillsCount || 0}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Total Processed</span>
                      <Badge variant="secondary" data-testid="badge-total-processed">{adminData?.stats?.totalProcessed || 0}</Badge>
                    </div>
                    <Link href="/review" className="jt-view-all" data-testid="link-invoices">
                      Review Invoices <ArrowRight className="h-3 w-3" />
                    </Link>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="border shadow-premium">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary flex items-center gap-2">
                  <Briefcase className="h-4 w-4" />
                  Projects
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {pmLoading ? (
                  <Skeleton className="h-12 w-full" />
                ) : isPmError ? (
                  <p className="text-xs text-destructive">Failed to load project data</p>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Active</span>
                      <Badge className="bg-green-600" data-testid="badge-active-projects">{pmData?.totalActiveProjects || 0}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Closed</span>
                      <Badge variant="secondary" data-testid="badge-closed-projects">{pmData?.jobsByStatus?.closed || 0}</Badge>
                    </div>
                    <Link href="/jobs" className="jt-view-all" data-testid="link-projects">
                      View All Jobs <ArrowRight className="h-3 w-3" />
                    </Link>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="timesheets" className="space-y-4">
          <Card className="border shadow-premium">
            <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">Pending Timesheets</CardTitle>
              <Link href="/time-tracking" className="jt-view-all" data-testid="link-all-timesheets">
                View All <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent>
              {adminLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              ) : isAdminError ? (
                <div className="text-center py-8">
                  <AlertTriangle className="h-12 w-12 mx-auto text-destructive mb-4" />
                  <p className="text-muted-foreground">Failed to load timesheet data</p>
                </div>
              ) : adminData?.pendingTimesheets && adminData.pendingTimesheets.length > 0 ? (
                <div className="space-y-2">
                  {adminData.pendingTimesheets.slice(0, 10).map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between gap-3 p-3 rounded-md border" data-testid={`timesheet-${entry.id}`}>
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                          <Users className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{entry.jobName || "No job"}</p>
                          <p className="text-xs text-muted-foreground">
                            {entry.clockIn && format(new Date(entry.clockIn), "MMM d, h:mm a")}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-sm">{entry.totalHours?.toFixed(1) || 0} hrs</p>
                        <Badge variant="secondary" size="sm">{entry.status}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-12 w-12 mx-auto text-green-500 mb-4" />
                  <p className="text-muted-foreground">All timesheets are approved</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoices" className="space-y-4">
          <Card className="border shadow-premium">
            <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">Pending Bills</CardTitle>
              <Link href="/review?status=pending" className="jt-view-all" data-testid="link-pending-bills">
                View All <ArrowRight className="h-3 w-3" />
              </Link>
            </CardHeader>
            <CardContent>
              {adminLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}
                </div>
              ) : isAdminError ? (
                <div className="text-center py-8">
                  <AlertTriangle className="h-12 w-12 mx-auto text-destructive mb-4" />
                  <p className="text-muted-foreground">Failed to load billing data</p>
                </div>
              ) : adminData?.pendingBills && adminData.pendingBills.length > 0 ? (
                <div className="space-y-2">
                  {adminData.pendingBills.slice(0, 10).map((bill) => (
                    <div key={bill.id} className="flex items-center justify-between gap-3 p-3 rounded-md border" data-testid={`bill-${bill.id}`}>
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                          <FileText className="h-4 w-4 text-primary" />
                        </div>
                        <div>
                          <p className="font-medium text-sm">{bill.vendor || "Unknown"}</p>
                          <p className="text-xs text-muted-foreground">{bill.invoiceNumber || "No #"}</p>
                        </div>
                      </div>
                      <span className="font-medium">{formatCurrency(bill.total)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <CheckCircle2 className="h-12 w-12 mx-auto text-green-500 mb-4" />
                  <p className="text-muted-foreground">No pending bills</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="projects" className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <Card className="border shadow-premium">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">Jobs by Status</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {pmLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-6 w-full" />)}
                  </div>
                ) : isPmError ? (
                  <div className="text-center py-4">
                    <AlertTriangle className="h-8 w-8 mx-auto text-destructive mb-2" />
                    <p className="text-xs text-destructive">Failed to load project data</p>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Approved</span>
                      <Badge className="bg-green-600" data-testid="badge-jobs-approved">{pmData?.jobsByStatus?.approved || 0}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Pending</span>
                      <Badge className="bg-yellow-600" data-testid="badge-jobs-pending">{pmData?.jobsByStatus?.pending || 0}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Created</span>
                      <Badge className="bg-blue-600" data-testid="badge-jobs-created">{pmData?.jobsByStatus?.created || 0}</Badge>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm">Closed</span>
                      <Badge variant="secondary" data-testid="badge-jobs-closed">{pmData?.jobsByStatus?.closed || 0}</Badge>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card className="border shadow-premium">
              <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">Recent Jobs</CardTitle>
                <Link href="/jobs" className="jt-view-all" data-testid="link-all-jobs">
                  View All <ArrowRight className="h-3 w-3" />
                </Link>
              </CardHeader>
              <CardContent>
                {pmLoading ? (
                  <div className="space-y-2">
                    {[1, 2, 3].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
                  </div>
                ) : isPmError ? (
                  <div className="text-center py-8">
                    <AlertTriangle className="h-12 w-12 mx-auto text-destructive mb-4" />
                    <p className="text-muted-foreground">Failed to load project data</p>
                  </div>
                ) : pmData?.recentJobs && pmData.recentJobs.length > 0 ? (
                  <div className="space-y-2">
                    {pmData.recentJobs.slice(0, 5).map((job) => (
                      <div key={job.id} className="flex items-center justify-between gap-3 p-2 rounded-md hover-elevate" data-testid={`job-${job.id}`}>
                        <div className="min-w-0">
                          <p className="font-medium text-sm truncate">{job.name}</p>
                          <p className="text-xs text-muted-foreground truncate">{job.address || "No address"}</p>
                        </div>
                        <Badge className={cn(
                          job.status === "approved" ? "bg-green-600" :
                          job.status === "pending" ? "bg-yellow-600" :
                          job.status === "created" ? "bg-blue-600" : "bg-gray-600"
                        )}>
                          {job.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <Briefcase className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No recent jobs</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
