import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { staggerContainer, cardVariant } from "@/lib/motion";
import { 
  Briefcase, 
  AlertCircle, 
  CheckCircle2,
  Clock,
  ArrowRight,
  MapPin,
  FolderOpen,
} from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

interface JobtreadJob {
  id: number;
  jobtreadId: string;
  name: string;
  number: string;
  status: string;
  address: string | null;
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

export default function ProjectManagerDashboard() {
  const { data, isLoading, error, isError } = useQuery<ProjectManagerDashboardData>({
    queryKey: ["/api/dashboard/project-manager"],
  });

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case "approved": return "bg-green-600";
      case "pending": return "bg-yellow-600";
      case "created": return "bg-blue-600";
      case "closed": return "bg-gray-600";
      default: return "bg-gray-500";
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-xl font-semibold" data-testid="text-dashboard-title">Project Manager Dashboard</h1>
          <p className="text-sm text-muted-foreground">Overview of active projects and jobs</p>
        </div>
        <Link href="/jobs">
          <Button data-testid="button-view-jobs">
            <Briefcase className="h-4 w-4 mr-2" />
            View All Jobs
          </Button>
        </Link>
      </div>

      {isError ? (
        <Card className="border border-destructive/50">
          <CardContent className="p-8 text-center">
            <AlertCircle className="h-12 w-12 mx-auto text-destructive mb-4" />
            <h3 className="font-semibold mb-2">Failed to load dashboard data</h3>
            <p className="text-sm text-muted-foreground">{error?.message || "Unable to fetch project manager dashboard data. Please try again later."}</p>
          </CardContent>
        </Card>
      ) : isLoading ? (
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
                <span className="text-3xl font-bold" data-testid="text-active-projects">{data?.totalActiveProjects || 0}</span>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-warning gradient-warning-subtle">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Pending Attention
                  <div className="h-10 w-10 rounded-lg icon-gradient-warning flex items-center justify-center">
                    <AlertCircle className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-3xl font-bold text-yellow-600 dark:text-yellow-400" data-testid="text-pending-attention">{data?.pendingAttention || 0}</span>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-success gradient-success-subtle">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Approved
                  <div className="h-10 w-10 rounded-lg icon-gradient-success flex items-center justify-center">
                    <CheckCircle2 className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-3xl font-bold text-green-600 dark:text-green-400" data-testid="text-approved-jobs">{data?.jobsByStatus?.approved || 0}</span>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div variants={cardVariant}>
            <Card className="border shadow-premium stat-card stat-card-accent gradient-card-accent">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                  Closed
                  <div className="h-10 w-10 rounded-lg icon-gradient-accent flex items-center justify-center">
                    <FolderOpen className="h-5 w-5 text-white" />
                  </div>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <span className="text-3xl font-bold" data-testid="text-closed-jobs">{data?.jobsByStatus?.closed || 0}</span>
              </CardContent>
            </Card>
          </motion.div>
        </motion.div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <Card className="border shadow-premium">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">Jobs by Status</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3, 4].map((i) => (
                  <Skeleton key={i} className="h-8 w-full" />
                ))}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Approved</span>
                  <Badge className="bg-green-600" data-testid="badge-approved">{data?.jobsByStatus?.approved || 0}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Pending</span>
                  <Badge className="bg-yellow-600" data-testid="badge-pending">{data?.jobsByStatus?.pending || 0}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Created</span>
                  <Badge className="bg-blue-600" data-testid="badge-created">{data?.jobsByStatus?.created || 0}</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm">Closed</span>
                  <Badge className="bg-gray-600" data-testid="badge-closed">{data?.jobsByStatus?.closed || 0}</Badge>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Card className="border shadow-premium">
          <CardHeader className="pb-2 flex flex-row items-center justify-between gap-2">
            <CardTitle className="text-sm font-semibold uppercase tracking-wide text-primary">Recent Activity</CardTitle>
            <Link href="/jobs" className="jt-view-all" data-testid="link-view-all-jobs">
              View All
              <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : data?.recentJobs && data.recentJobs.length > 0 ? (
              <div className="space-y-2">
                {data.recentJobs.slice(0, 5).map((job) => (
                  <div key={job.id} className="flex items-center justify-between gap-3 p-2 rounded-md hover-elevate" data-testid={`job-row-${job.id}`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                        <Briefcase className="h-4 w-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-medium text-sm truncate">{job.name}</p>
                        {job.address && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                            <MapPin className="h-3 w-3 flex-shrink-0" />
                            {job.address}
                          </p>
                        )}
                      </div>
                    </div>
                    <Badge className={cn("flex-shrink-0", getStatusBadgeColor(job.status))}>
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
    </div>
  );
}
