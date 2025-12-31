import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Building2,
  MapPin,
  User,
  Phone,
  Mail,
  Calendar,
  Clock,
  FileText,
  DollarSign,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Download,
  ArrowRight,
  Milestone,
  Receipt,
  CreditCard,
} from "lucide-react";
import type { JobtreadJob, ScheduleMilestone, ChangeOrder, InvoiceRecord, Payment } from "@shared/schema";

const MOCK_CLIENT_ID = "client-demo-user";
const MOCK_JOB_IDS = ["job-demo-123", "job-demo-456"];

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(date: Date | string | null | undefined): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getMilestoneStatusVariant(status: string): "default" | "secondary" | "outline" {
  switch (status) {
    case "completed":
      return "default";
    case "in_progress":
      return "secondary";
    default:
      return "outline";
  }
}

function getInvoiceStatusVariant(status: string): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "paid":
      return "default";
    case "sent":
      return "secondary";
    case "overdue":
      return "destructive";
    default:
      return "outline";
  }
}

function getChangeOrderStatusVariant(status: string): "default" | "secondary" | "outline" | "destructive" {
  switch (status) {
    case "approved":
      return "default";
    case "submitted":
      return "secondary";
    case "rejected":
      return "destructive";
    default:
      return "outline";
  }
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-64" />
      <Skeleton className="h-64" />
    </div>
  );
}

function EmptyState({ icon: Icon, title, description }: { icon: typeof FileText; title: string; description: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-8 text-center text-muted-foreground">
      <Icon className="h-10 w-10 mb-3 opacity-40" />
      <p className="font-medium">{title}</p>
      <p className="text-sm">{description}</p>
    </div>
  );
}

export default function ClientPortalPage() {
  const { toast } = useToast();
  const [selectedJobId, setSelectedJobId] = useState<string>(MOCK_JOB_IDS[0]);

  const { data: jobs, isLoading: jobsLoading } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread-jobs"],
  });

  const availableJobs = jobs?.filter(job => 
    MOCK_JOB_IDS.includes(job.jobtreadId) || job.jobtreadId === selectedJobId
  ) || [];

  const selectedJob = jobs?.find(job => job.jobtreadId === selectedJobId);

  const { data: milestones, isLoading: milestonesLoading } = useQuery<ScheduleMilestone[]>({
    queryKey: ["/api/jobs", selectedJobId, "milestones"],
    enabled: !!selectedJobId,
  });

  const { data: changeOrders, isLoading: changeOrdersLoading } = useQuery<ChangeOrder[]>({
    queryKey: ["/api/jobs", selectedJobId, "change-orders"],
    enabled: !!selectedJobId,
  });

  const { data: invoiceList, isLoading: invoicesLoading } = useQuery<InvoiceRecord[]>({
    queryKey: ["/api/jobs", selectedJobId, "invoices"],
    enabled: !!selectedJobId,
  });

  const pendingChangeOrders = changeOrders?.filter(co => co.status === "submitted") || [];

  const approveChangeOrderMutation = useMutation({
    mutationFn: async (changeOrderId: number) => {
      const res = await apiRequest("POST", `/api/change-orders/${changeOrderId}/approve`, {
        approvedBy: MOCK_CLIENT_ID,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", selectedJobId, "change-orders"] });
      toast({
        title: "Change order approved",
        description: "The change order has been approved successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to approve change order",
        variant: "destructive",
      });
    },
  });

  const rejectChangeOrderMutation = useMutation({
    mutationFn: async (changeOrderId: number) => {
      const res = await apiRequest("PATCH", `/api/change-orders/${changeOrderId}`, {
        status: "rejected",
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", selectedJobId, "change-orders"] });
      toast({
        title: "Change order rejected",
        description: "The change order has been rejected.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to reject change order",
        variant: "destructive",
      });
    },
  });

  const completedMilestones = milestones?.filter(m => m.status === "completed").length || 0;
  const totalMilestones = milestones?.length || 0;
  const progressPercent = totalMilestones > 0 ? Math.round((completedMilestones / totalMilestones) * 100) : 0;

  if (jobsLoading) {
    return (
      <div className="p-6">
        <LoadingSkeleton />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background relative">
      {/* Ambient background orbs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden -z-10">
        <div className="absolute top-20 right-[10%] w-96 h-96 bg-primary/5 rounded-full blur-3xl floating-orb" />
        <div className="absolute bottom-40 left-[5%] w-80 h-80 bg-accent/5 rounded-full blur-3xl floating-orb" style={{ animationDelay: '-3s' }} />
      </div>
      
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-40 glass-subtle">
        <div className="max-w-6xl mx-auto px-6 py-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-xl font-semibold text-shimmer" data-testid="text-portal-title">Client Portal</h1>
              <p className="text-sm text-muted-foreground">View your project progress and manage approvals</p>
            </div>
            <div className="w-full sm:w-64">
              <Select value={selectedJobId} onValueChange={setSelectedJobId}>
                <SelectTrigger data-testid="select-job">
                  <SelectValue placeholder="Select a job" />
                </SelectTrigger>
                <SelectContent>
                  {availableJobs.length > 0 ? (
                    availableJobs.map((job) => (
                      <SelectItem key={job.jobtreadId} value={job.jobtreadId} data-testid={`select-job-${job.jobtreadId}`}>
                        {job.name || job.number || job.jobtreadId}
                      </SelectItem>
                    ))
                  ) : (
                    <>
                      {MOCK_JOB_IDS.map((id) => (
                        <SelectItem key={id} value={id} data-testid={`select-job-${id}`}>
                          {id}
                        </SelectItem>
                      ))}
                    </>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6 space-y-6">
        <Card data-testid="card-job-overview">
          <CardHeader className="flex flex-row items-start justify-between gap-4 pb-2">
            <div className="flex-1">
              <CardTitle className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                {selectedJob?.name || "Job Overview"}
              </CardTitle>
              <CardDescription className="mt-1">Project details and current status</CardDescription>
            </div>
            {selectedJob?.status && (
              <Badge variant={selectedJob.status === "active" ? "default" : "secondary"} data-testid="badge-job-status">
                {selectedJob.status}
              </Badge>
            )}
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                {selectedJob?.address && (
                  <div className="flex items-start gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                    <span className="text-sm" data-testid="text-job-address">{selectedJob.address}</span>
                  </div>
                )}
                {selectedJob?.number && (
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                    <span className="text-sm">Job #{selectedJob.number}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <User className="h-4 w-4 text-muted-foreground shrink-0" />
                  <span className="text-sm">Project Manager: {selectedJob?.customerName || "Contact Support"}</span>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Project Progress</span>
                    <span className="font-medium">{progressPercent}%</span>
                  </div>
                  <Progress value={progressPercent} className="h-2" data-testid="progress-job" />
                </div>
                <p className="text-xs text-muted-foreground">
                  {completedMilestones} of {totalMilestones} milestones completed
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card data-testid="card-milestones">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <Milestone className="h-4 w-4 text-primary" />
                Project Milestones
              </CardTitle>
            </CardHeader>
            <CardContent>
              {milestonesLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : milestones && milestones.length > 0 ? (
                <div className="space-y-3">
                  {milestones.map((milestone, index) => (
                    <div
                      key={milestone.id}
                      className="flex items-start gap-3"
                      data-testid={`milestone-${milestone.id}`}
                    >
                      <div className="relative">
                        <div
                          className={`h-3 w-3 rounded-full mt-1 ${
                            milestone.status === "completed"
                              ? "bg-primary"
                              : milestone.status === "in_progress"
                              ? "bg-secondary"
                              : "bg-muted"
                          }`}
                        />
                        {index < milestones.length - 1 && (
                          <div className="absolute left-1.5 top-4 w-px h-8 bg-border -translate-x-1/2" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium truncate">{milestone.title}</p>
                          <Badge variant={getMilestoneStatusVariant(milestone.status)}>
                            {milestone.status.replace("_", " ")}
                          </Badge>
                        </div>
                        {milestone.endDate && (
                          <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                            <Calendar className="h-3 w-3" />
                            {formatDate(milestone.endDate)}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={Milestone}
                  title="No milestones"
                  description="Milestones will appear here once added to your project."
                />
              )}
            </CardContent>
          </Card>

          <Card data-testid="card-change-orders">
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-primary" />
                Change Orders Pending Approval
                {pendingChangeOrders.length > 0 && (
                  <Badge variant="secondary">{pendingChangeOrders.length}</Badge>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {changeOrdersLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-24 w-full" />
                  <Skeleton className="h-24 w-full" />
                </div>
              ) : pendingChangeOrders.length > 0 ? (
                <div className="space-y-3">
                  {pendingChangeOrders.map((order) => (
                    <div
                      key={order.id}
                      className="p-3 rounded-md border bg-muted/30"
                      data-testid={`change-order-${order.id}`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium">#{order.number} - {order.title}</p>
                          {order.description && (
                            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">
                              {order.description}
                            </p>
                          )}
                        </div>
                        <Badge variant={getChangeOrderStatusVariant(order.status)}>
                          {order.status}
                        </Badge>
                      </div>
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-semibold text-primary">
                          {formatCurrency(order.revenueDelta || 0)}
                        </p>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => rejectChangeOrderMutation.mutate(order.id)}
                            disabled={rejectChangeOrderMutation.isPending}
                            data-testid={`button-reject-co-${order.id}`}
                          >
                            <XCircle className="h-3.5 w-3.5 mr-1" />
                            Reject
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => approveChangeOrderMutation.mutate(order.id)}
                            disabled={approveChangeOrderMutation.isPending}
                            data-testid={`button-approve-co-${order.id}`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                            Approve
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={CheckCircle2}
                  title="No pending approvals"
                  description="All change orders have been reviewed."
                />
              )}
            </CardContent>
          </Card>
        </div>

        <Card data-testid="card-invoices">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Receipt className="h-4 w-4 text-primary" />
              Invoices & Payments
            </CardTitle>
          </CardHeader>
          <CardContent>
            {invoicesLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
                <Skeleton className="h-16 w-full" />
              </div>
            ) : invoiceList && invoiceList.length > 0 ? (
              <div className="space-y-3">
                {invoiceList.map((invoice) => (
                  <div
                    key={invoice.id}
                    className="flex items-center justify-between gap-4 p-3 rounded-md border"
                    data-testid={`invoice-${invoice.id}`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center shrink-0">
                        <FileText className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium">Invoice #{invoice.number}</p>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>Issued: {formatDate(invoice.issuedAt)}</span>
                          {invoice.dueAt && (
                            <>
                              <span>Due: {formatDate(invoice.dueAt)}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right">
                        <p className="text-sm font-semibold">{formatCurrency(invoice.total)}</p>
                        <Badge variant={getInvoiceStatusVariant(invoice.status)}>
                          {invoice.status}
                        </Badge>
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={async () => {
                          try {
                            const response = await fetch(`/api/invoices/${invoice.id}/pdf`);
                            if (!response.ok) throw new Error("Failed to download PDF");
                            const blob = await response.blob();
                            const url = window.URL.createObjectURL(blob);
                            const a = document.createElement("a");
                            a.href = url;
                            a.download = `invoice_${invoice.number || invoice.id}.pdf`;
                            document.body.appendChild(a);
                            a.click();
                            window.URL.revokeObjectURL(url);
                            a.remove();
                          } catch (error) {
                            toast({
                              title: "Error",
                              description: "Failed to download invoice PDF.",
                              variant: "destructive",
                            });
                          }
                        }}
                        data-testid={`button-download-invoice-${invoice.id}`}
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Receipt}
                title="No invoices"
                description="Invoices for your project will appear here."
              />
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-contact">
          <CardContent className="py-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                  <Phone className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium">Need Help?</p>
                  <p className="text-xs text-muted-foreground">Contact your project manager for any questions</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" data-testid="button-contact-email">
                  <Mail className="h-4 w-4 mr-1" />
                  Email
                </Button>
                <Button variant="outline" size="sm" data-testid="button-contact-phone">
                  <Phone className="h-4 w-4 mr-1" />
                  Call
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
