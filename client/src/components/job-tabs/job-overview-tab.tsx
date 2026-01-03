import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { 
  DollarSign, 
  Clock, 
  FileText, 
  TrendingUp,
  Users,
  Calendar,
  CheckCircle,
  AlertCircle
} from "lucide-react";
import type { JobtreadJob } from "@shared/schema";

interface JobOverviewTabProps {
  jobId: string;
  job: JobtreadJob;
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function MetricCard({ 
  title, 
  value, 
  icon: Icon, 
  subtitle,
  testId 
}: { 
  title: string; 
  value: string; 
  icon: React.ElementType;
  subtitle?: string;
  testId: string;
}) {
  return (
    <Card data-testid={testId}>
      <CardContent className="p-4">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-sm text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
            )}
          </div>
          <div className="p-2 bg-primary/10 rounded-lg">
            <Icon className="h-5 w-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function JobOverviewTab({ jobId, job }: JobOverviewTabProps) {
  const { data: budget, isLoading: budgetLoading } = useQuery({
    queryKey: ["/api/budgets", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/budgets?jobId=${jobId}`);
      if (!res.ok) return null;
      const budgets = await res.json();
      return budgets[0] || null;
    },
  });

  const { data: timeEntries, isLoading: timeLoading } = useQuery({
    queryKey: ["/api/time-entries", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/time-entries?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const totalHours = timeEntries?.reduce((sum: number, entry: { totalHours?: number }) => 
    sum + (entry.totalHours || 0), 0
  ) || 0;

  return (
    <div className="p-4 space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          title="Budget"
          value={budgetLoading ? "..." : formatCurrency(budget?.totalBudget || 0)}
          icon={DollarSign}
          subtitle={budget?.status || "No budget"}
          testId="metric-budget"
        />
        <MetricCard
          title="Time Logged"
          value={timeLoading ? "..." : `${totalHours.toFixed(1)}h`}
          icon={Clock}
          subtitle={`${timeEntries?.length || 0} entries`}
          testId="metric-time"
        />
        <MetricCard
          title="Documents"
          value="0"
          icon={FileText}
          subtitle="Quotes, POs, invoices"
          testId="metric-documents"
        />
        <MetricCard
          title="Progress"
          value="0%"
          icon={TrendingUp}
          subtitle="Tasks completed"
          testId="metric-progress"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Job Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Status</span>
              <Badge variant="outline">{job.status || "No Status"}</Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Customer</span>
              <span className="text-sm font-medium">{job.customerName || "-"}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Address</span>
              <span className="text-sm font-medium text-right max-w-[200px] truncate">
                {job.address || "-"}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-sm text-muted-foreground">Job Number</span>
              <span className="text-sm font-medium">{job.number || "-"}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-muted-foreground text-center py-8">
              No recent activity
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
