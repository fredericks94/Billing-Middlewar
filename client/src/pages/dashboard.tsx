import { useQuery } from "@tanstack/react-query";
import { StatsCard } from "@/components/stats-card";
import { InvoiceReviewCard } from "@/components/invoice-review-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  FileText, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  Activity,
  ArrowRight
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import type { ProcessedEmail, AuditLog } from "@shared/schema";
import { cn } from "@/lib/utils";

interface DashboardStats {
  totalProcessed: number;
  pendingReview: number;
  autoApproved: number;
  flagged: number;
}

export default function Dashboard() {
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/stats"],
  });

  const { data: pendingEmails, isLoading: emailsLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=pending"],
  });

  const { data: recentLogs, isLoading: logsLoading } = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs?limit=10"],
  });

  const formatTimeAgo = (date: Date | string) => {
    const d = typeof date === "string" ? new Date(date) : date;
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return `${diffDays}d ago`;
  };

  const eventTypeConfig: Record<string, { color: string }> = {
    email_received: { color: "bg-blue-500/10 text-blue-700 dark:text-blue-400" },
    email_processed: { color: "bg-green-500/10 text-green-700 dark:text-green-400" },
    ai_validation_error: { color: "bg-red-500/10 text-red-700 dark:text-red-400" },
    fatal_error: { color: "bg-red-500/10 text-red-700 dark:text-red-400" },
    bill_approved: { color: "bg-green-500/10 text-green-700 dark:text-green-400" },
    bill_rejected: { color: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400" },
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Overview of your email processing pipeline
          </p>
        </div>
        <Badge variant="outline" className="gap-1.5 px-3 py-1">
          <Activity className="h-3 w-3" />
          <span className="text-xs">Live</span>
        </Badge>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        {statsLoading ? (
          <>
            {[1, 2, 3, 4].map((i) => (
              <Card key={i}>
                <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-8 rounded-md" />
                </CardHeader>
                <CardContent>
                  <Skeleton className="h-8 w-16" />
                  <Skeleton className="h-3 w-32 mt-2" />
                </CardContent>
              </Card>
            ))}
          </>
        ) : (
          <>
            <StatsCard
              title="Total Processed"
              value={stats?.totalProcessed || 0}
              description="All time"
              icon={FileText}
              iconColor="primary"
              trend={{ value: 12, isPositive: true }}
            />
            <StatsCard
              title="Pending Review"
              value={stats?.pendingReview || 0}
              description="Awaiting decision"
              icon={Clock}
              iconColor="muted"
            />
            <StatsCard
              title="Auto-Approved"
              value={stats?.autoApproved || 0}
              description="High confidence"
              icon={CheckCircle2}
              iconColor="success"
              trend={{ value: 8, isPositive: true }}
            />
            <StatsCard
              title="Flagged"
              value={stats?.flagged || 0}
              description="Needs review"
              icon={AlertTriangle}
              iconColor="warning"
            />
          </>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <CardTitle className="text-lg font-semibold">Pending Reviews</CardTitle>
            <Button variant="ghost" size="sm" asChild data-testid="link-view-all-pending">
              <Link href="/review">
                View All
                <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {emailsLoading ? (
              <div className="space-y-4">
                {[1, 2].map((i) => (
                  <div key={i} className="p-4 border rounded-lg space-y-3">
                    <div className="flex justify-between">
                      <Skeleton className="h-5 w-32" />
                      <Skeleton className="h-5 w-16" />
                    </div>
                    <Skeleton className="h-4 w-48" />
                    <Skeleton className="h-4 w-24" />
                  </div>
                ))}
              </div>
            ) : pendingEmails && pendingEmails.length > 0 ? (
              <div className="space-y-4">
                {pendingEmails.slice(0, 2).map((email) => (
                  <InvoiceReviewCard key={email.id} email={email} />
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <CheckCircle2 className="h-12 w-12 text-muted-foreground/30 mb-3" />
                <p className="text-muted-foreground">No pending reviews</p>
                <p className="text-sm text-muted-foreground/70">All caught up!</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
            <CardTitle className="text-lg font-semibold">Recent Activity</CardTitle>
            <Button variant="ghost" size="sm" asChild data-testid="link-view-all-logs">
              <Link href="/audit">
                View All
                <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            <ScrollArea className="h-[340px]">
              {logsLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-3 p-2">
                      <Skeleton className="h-2 w-2 rounded-full" />
                      <div className="flex-1 space-y-1">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <Skeleton className="h-3 w-12" />
                    </div>
                  ))}
                </div>
              ) : recentLogs && recentLogs.length > 0 ? (
                <div className="space-y-1">
                  {recentLogs.map((log) => {
                    const config = eventTypeConfig[log.eventType] || { color: "bg-muted" };
                    return (
                      <div
                        key={log.id}
                        className="flex items-center gap-3 p-2 rounded-md hover-elevate"
                        data-testid={`activity-${log.id}`}
                      >
                        <div className={cn("h-2 w-2 rounded-full", config.color.split(" ")[0].replace("/10", ""))} />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">
                            {log.eventType.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {typeof log.payload === "object" && log.payload !== null
                              ? (log.payload as Record<string, unknown>).subject as string || "Processing..."
                              : "Processing..."}
                          </p>
                        </div>
                        <span className="text-xs text-muted-foreground whitespace-nowrap">
                          {formatTimeAgo(log.createdAt)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Activity className="h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground">No recent activity</p>
                  <p className="text-sm text-muted-foreground/70">Activity will appear here</p>
                </div>
              )}
            </ScrollArea>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
