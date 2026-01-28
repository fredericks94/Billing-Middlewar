import { lazy, Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { 
  DollarSign, 
  Clock, 
  FileText, 
  TrendingUp,
  Users,
  Calendar,
  CheckCircle,
  AlertCircle,
  Shield,
  Download,
  Mail,
  Eye,
  ExternalLink,
  ClipboardCheck,
  MessageSquare,
  LayoutDashboard
} from "lucide-react";
import type { JobtreadJob, JobSwmsDocument, SwmsSignature } from "@shared/schema";
import { useViewAsRole } from "@/contexts/view-as-role-context";

const JobLogsTab = lazy(() => import("./job-logs-tab"));
const JobMessagesTab = lazy(() => import("./job-messages-tab"));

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
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{title}</p>
            <p className="text-2xl font-bold mt-1 tabular-nums">{value}</p>
            {subtitle && (
              <p className="text-xs text-muted-foreground mt-1 truncate">{subtitle}</p>
            )}
          </div>
          <div className="p-2.5 bg-primary/10 dark:bg-primary/20 rounded-lg shrink-0">
            <Icon className="h-5 w-5 text-primary" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

interface SwmsDocWithSignatures extends JobSwmsDocument {
  templateName?: string;
  signatures?: SwmsSignature[];
}

export default function JobOverviewTab({ jobId, job }: JobOverviewTabProps) {
  const { toast } = useToast();
  const { viewAsRole } = useViewAsRole();
  const isFieldWorker = viewAsRole === "field_worker";
  
  // Use numeric job.id for querying data that stores job_id as the database ID
  const numericJobId = String(job.id);
  
  // Fetch budgets for this job, then fetch the first budget with its items to calculate actual total
  const { data: budgetData, isLoading: budgetLoading } = useQuery({
    queryKey: ["/api/jobs", numericJobId, "budgets", "with-items"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(numericJobId)}/budgets`);
      if (!res.ok) return null;
      const budgets = await res.json();
      const budget = budgets[0];
      if (!budget) return null;
      
      // Fetch the budget with items to get accurate totals
      const fullRes = await fetch(`/api/budgets/${budget.id}`);
      if (!fullRes.ok) return budget;
      const budgetWithItems = await fullRes.json();
      
      // Calculate total from items (more accurate than stored value)
      const items = budgetWithItems.items || [];
      const calculatedTotal = items.reduce((sum: number, item: { plannedCost?: number }) => 
        sum + (item.plannedCost || 0), 0
      );
      
      return {
        ...budgetWithItems,
        calculatedTotalPlannedCost: calculatedTotal,
      };
    },
  });
  
  const budget = budgetData;

  const { data: timeEntries, isLoading: timeLoading } = useQuery({
    queryKey: ["/api/time-entries", numericJobId],
    queryFn: async () => {
      const res = await fetch(`/api/time-entries?jobId=${numericJobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  // Fetch SWMS documents for this job
  const { data: swmsDocuments, isLoading: swmsLoading } = useQuery<SwmsDocWithSignatures[]>({
    queryKey: ["/api/job-swms", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/job-swms?jobId=${jobId}`);
      if (!res.ok) return [];
      const docs = await res.json();
      
      // Fetch signatures for each document
      const docsWithSignatures = await Promise.all(
        docs.map(async (doc: JobSwmsDocument) => {
          try {
            const sigRes = await fetch(`/api/job-swms/${doc.id}/signatures`);
            const signatures = sigRes.ok ? await sigRes.json() : [];
            
            // Fetch template name
            const templateRes = await fetch(`/api/swms-templates/${doc.templateId}`);
            const template = templateRes.ok ? await templateRes.json() : null;
            
            return {
              ...doc,
              templateName: template?.name || `Template ${doc.templateId}`,
              signatures,
            };
          } catch {
            return { ...doc, signatures: [] };
          }
        })
      );
      
      // Filter to only show documents with signatures
      return docsWithSignatures.filter((doc: SwmsDocWithSignatures) => doc.signatures && doc.signatures.length > 0);
    },
  });

  const totalHours = timeEntries?.reduce((sum: number, entry: { totalHours?: number }) => 
    sum + (entry.totalHours || 0), 0
  ) || 0;
  
  const handleCopySwmsLink = (token: string) => {
    const link = `${window.location.origin}/swms/view/${token}`;
    navigator.clipboard.writeText(link);
    toast({
      title: "Link copied",
      description: "SWMS link copied to clipboard. You can share this with the builder.",
    });
  };

  return (
    <div className="p-4 space-y-4">
      <Tabs defaultValue="summary">
        <TabsList>
          <TabsTrigger value="summary" data-testid="tab-overview-summary">
            <LayoutDashboard className="h-4 w-4 mr-2" />
            Summary
          </TabsTrigger>
          <TabsTrigger value="logs" data-testid="tab-overview-logs">
            <ClipboardCheck className="h-4 w-4 mr-2" />
            Daily Logs
          </TabsTrigger>
          <TabsTrigger value="messages" data-testid="tab-overview-messages">
            <MessageSquare className="h-4 w-4 mr-2" />
            Messages
          </TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-4 space-y-6">
          <div className={`grid grid-cols-1 md:grid-cols-2 ${isFieldWorker ? "lg:grid-cols-2" : "lg:grid-cols-4"} gap-4`}>
        {!isFieldWorker && (
          <MetricCard
            title="Budget"
            value={budgetLoading ? "..." : formatCurrency(budget?.calculatedTotalPlannedCost || budget?.totalPlannedCost || 0)}
            icon={DollarSign}
            subtitle={budget ? (budget.status === "draft" ? "Draft" : budget.status === "locked" ? "Locked" : budget.status) : "No budget"}
            testId="metric-budget"
          />
        )}
        <MetricCard
          title="Time Logged"
          value={timeLoading ? "..." : `${totalHours.toFixed(1)}h`}
          icon={Clock}
          subtitle={`${timeEntries?.length || 0} entries`}
          testId="metric-time"
        />
        {!isFieldWorker && (
          <MetricCard
            title="Documents"
            value="0"
            icon={FileText}
            subtitle="Quotes, POs, invoices"
            testId="metric-documents"
          />
        )}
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
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Job Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex justify-between items-center gap-4">
              <span className="text-sm text-muted-foreground">Status</span>
              <Badge variant="outline">{job.status || "No Status"}</Badge>
            </div>
            <div className="flex justify-between items-center gap-4">
              <span className="text-sm text-muted-foreground">Customer</span>
              <span className="text-sm font-medium truncate">{job.customerName || "-"}</span>
            </div>
            <div className="flex justify-between items-center gap-4">
              <span className="text-sm text-muted-foreground">Address</span>
              <span className="text-sm font-medium text-right max-w-[200px] truncate">
                {job.address || "-"}
              </span>
            </div>
            <div className="flex justify-between items-center gap-4">
              <span className="text-sm text-muted-foreground">Job Number</span>
              <span className="text-sm font-medium font-mono">{job.number || "-"}</span>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-muted-foreground text-center py-8">
              <Calendar className="h-8 w-8 mx-auto mb-2 opacity-50" />
              No recent activity
            </div>
          </CardContent>
        </Card>
      </div>

      {/* SWMS Section */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-4">
            <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Shield className="h-4 w-4" />
              Signed SWMS Documents
            </CardTitle>
            {swmsDocuments && swmsDocuments.length > 0 && (
              <Badge variant="secondary" className="text-xs">
                {swmsDocuments.length} document{swmsDocuments.length !== 1 ? 's' : ''}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {swmsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : swmsDocuments && swmsDocuments.length > 0 ? (
            <div className="space-y-3">
              {swmsDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-4 p-3 rounded-lg border bg-card/50"
                  data-testid={`swms-doc-${doc.id}`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="p-2 bg-green-500/10 rounded-lg shrink-0">
                      <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{doc.templateName}</p>
                      <p className="text-xs text-muted-foreground">
                        {doc.signatures?.length || 0} signature{(doc.signatures?.length || 0) !== 1 ? 's' : ''} 
                        {doc.signatures && doc.signatures.length > 0 && (
                          <span className="ml-1">
                            - Last signed {new Date(doc.signatures[doc.signatures.length - 1].signedAt).toLocaleDateString()}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {doc.customerAccessToken && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleCopySwmsLink(doc.customerAccessToken!)}
                        title="Copy link to share with builder"
                        data-testid={`button-copy-swms-link-${doc.id}`}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </Button>
                    )}
                    {doc.customerAccessToken && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => window.open(`/swms/view/${doc.customerAccessToken}`, '_blank')}
                        title="View SWMS document"
                        data-testid={`button-view-swms-${doc.id}`}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-sm text-muted-foreground text-center py-8">
              <Shield className="h-8 w-8 mx-auto mb-2 opacity-50" />
              No signed SWMS documents yet
              <p className="text-xs mt-1">Workers sign SWMS when clocking into the job</p>
            </div>
          )}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="logs" className="mt-4">
          <Suspense fallback={
            <div className="space-y-4">
              <Skeleton className="h-8 w-1/4" />
              <Skeleton className="h-32 w-full" />
            </div>
          }>
            <JobLogsTab jobId={jobId} job={job} />
          </Suspense>
        </TabsContent>

        <TabsContent value="messages" className="mt-4">
          <Suspense fallback={
            <div className="space-y-4">
              <Skeleton className="h-8 w-1/4" />
              <Skeleton className="h-32 w-full" />
            </div>
          }>
            <JobMessagesTab jobId={jobId} job={job} />
          </Suspense>
        </TabsContent>
      </Tabs>
    </div>
  );
}
