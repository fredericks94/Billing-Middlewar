import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Checkbox } from "@/components/ui/checkbox";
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
} from "lucide-react";
import { SiXero } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { Link, useLocation } from "wouter";
import type { ProcessedEmail, DashboardSettings } from "@shared/schema";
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

interface JobTreadStatus {
  configured: boolean;
  connected: boolean;
  organizationName: string | null;
}

interface XeroStatus {
  connected: boolean;
  tenantName: string | null;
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

  const { data: dashboardSettings, isLoading: settingsLoading } = useQuery<DashboardSettings>({
    queryKey: ["/api/dashboard/settings"],
  });

  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["/api/stats"],
  });

  const { data: pendingEmails, isLoading: emailsLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=pending"],
  });

  const { data: approvedEmails, isLoading: approvedLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=approved"],
  });

  const { data: rejectedEmails } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=rejected"],
  });

  const { data: jobtreadStatus } = useQuery<JobTreadStatus>({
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
      toast({ title: "JobTread sync started", description: "Syncing JobTread data in the background" });
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread"] });
    },
    onError: (error: Error) => {
      toast({ title: "Sync failed", description: error.message, variant: "destructive" });
    },
  });

  const saveSettingsMutation = useMutation({
    mutationFn: async (data: { widgetOrder: string[]; hiddenWidgets: string[] }) => {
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

  const openCustomizeDialog = () => {
    setTempWidgetOrder([...widgetOrder]);
    setTempHiddenWidgets([...hiddenWidgets]);
    setCustomizeOpen(true);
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

  const renderWidget = (widgetId: string) => {
    if (hiddenWidgets.includes(widgetId)) return null;

    switch (widgetId) {
      case "stats":
        return (
          <div key="stats" className="border-t pt-6">
            <h2 className="section-header mb-4" data-testid="section-overview">OVERVIEW</h2>
            
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {statsLoading ? (
                <>
                  {[1, 2, 3, 4].map((i) => (
                    <Card key={i} className="border">
                      <CardContent className="p-4">
                        <Skeleton className="h-4 w-24 mb-2" />
                        <Skeleton className="h-8 w-16" />
                      </CardContent>
                    </Card>
                  ))}
                </>
              ) : (
                <>
                  <Card className="border">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm text-muted-foreground">Pending Review</span>
                        <Clock className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="text-2xl font-bold">{stats?.pendingReview || 0}</div>
                      <p className="text-xs text-muted-foreground">{formatCurrency(totalPendingValue)}</p>
                    </CardContent>
                  </Card>

                  <Card className="border">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm text-muted-foreground">Approved</span>
                        <CheckCircle2 className="h-4 w-4 text-green-500" />
                      </div>
                      <div className="text-2xl font-bold text-green-600 dark:text-green-400">{approvedEmails?.length || 0}</div>
                      <p className="text-xs text-green-600 dark:text-green-400">{formatCurrency(totalApprovedValue)}</p>
                    </CardContent>
                  </Card>

                  <Card className="border">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm text-muted-foreground">Flagged</span>
                        <AlertTriangle className="h-4 w-4 text-yellow-500" />
                      </div>
                      <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{stats?.flagged || 0}</div>
                      <p className="text-xs text-muted-foreground">Need attention</p>
                    </CardContent>
                  </Card>

                  <Card className="border">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm text-muted-foreground">Total Processed</span>
                        <Receipt className="h-4 w-4 text-muted-foreground" />
                      </div>
                      <div className="text-2xl font-bold">{stats?.totalProcessed || 0}</div>
                      <p className="text-xs text-muted-foreground">All time</p>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          </div>
        );

      case "quick-actions":
        return (
          <div key="quick-actions" className="border-t pt-6">
            <h2 className="section-header mb-4" data-testid="section-quick-actions">QUICK ACTIONS</h2>
            
            <div className="grid gap-4 grid-cols-2 md:grid-cols-4">
              <Card 
                className="border cursor-pointer hover-elevate"
                onClick={() => syncEmailsMutation.mutate()}
                data-testid="button-sync-emails"
              >
                <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                  <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                    {syncEmailsMutation.isPending ? (
                      <Loader2 className="h-5 w-5 text-primary animate-spin" />
                    ) : (
                      <Mail className="h-5 w-5 text-primary" />
                    )}
                  </div>
                  <span className="text-sm font-medium">Sync Emails</span>
                </CardContent>
              </Card>

              <Card 
                className="border cursor-pointer hover-elevate"
                onClick={() => setLocation("/upload-invoice")}
                data-testid="button-upload-invoice"
              >
                <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                  <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                    <Upload className="h-5 w-5 text-primary" />
                  </div>
                  <span className="text-sm font-medium">Upload Invoice</span>
                </CardContent>
              </Card>

              <Card 
                className="border cursor-pointer hover-elevate"
                onClick={() => setLocation("/review?status=pending")}
                data-testid="button-view-pending"
              >
                <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                  <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                    <Eye className="h-5 w-5 text-primary" />
                  </div>
                  <span className="text-sm font-medium">View Pending</span>
                </CardContent>
              </Card>

              <Card 
                className="border cursor-pointer hover-elevate"
                onClick={() => syncJobtreadMutation.mutate()}
                data-testid="button-sync-jobtread"
              >
                <CardContent className="p-4 flex flex-col items-center text-center gap-2">
                  <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                    {syncJobtreadMutation.isPending ? (
                      <Loader2 className="h-5 w-5 text-primary animate-spin" />
                    ) : (
                      <RefreshCw className="h-5 w-5 text-primary" />
                    )}
                  </div>
                  <span className="text-sm font-medium">Sync JobTread</span>
                </CardContent>
              </Card>
            </div>
          </div>
        );

      case "due-soon":
        return (
          <div key="due-soon" className="border-t pt-6">
            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
              <h2 className="section-header" data-testid="section-due-soon">DUE DATE ALERTS</h2>
              <Button variant="ghost" size="sm" asChild className="text-primary" data-testid="link-view-due-soon">
                <Link href="/review?dueStatus=due-soon">
                  View All
                  <ArrowRight className="h-4 w-4 ml-1" />
                </Link>
              </Button>
            </div>

            {emailsLoading ? (
              <div className="grid gap-4 md:grid-cols-2">
                {[1, 2].map((i) => (
                  <Card key={i} className="border">
                    <CardContent className="p-4">
                      <Skeleton className="h-4 w-32 mb-2" />
                      <Skeleton className="h-6 w-24" />
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : allDueDateAlerts.length > 0 ? (
              <>
                <div className="grid gap-4 md:grid-cols-2 mb-4">
                  <Card className="border border-red-200 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/20">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm text-red-700 dark:text-red-400">Overdue</span>
                        <AlertTriangle className="h-4 w-4 text-red-500" />
                      </div>
                      <div className="text-2xl font-bold text-red-600 dark:text-red-400">{overdueInvoices.length}</div>
                      <p className="text-xs text-red-600/70 dark:text-red-400/70">
                        {formatCurrency(overdueInvoices.reduce((sum, e) => sum + (e.total || 0), 0))}
                      </p>
                    </CardContent>
                  </Card>

                  <Card className="border border-yellow-200 dark:border-yellow-900/50 bg-yellow-50/50 dark:bg-yellow-950/20">
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="text-sm text-yellow-700 dark:text-yellow-400">Due Soon</span>
                        <CalendarClock className="h-4 w-4 text-yellow-500" />
                      </div>
                      <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{dueSoonInvoices.length}</div>
                      <p className="text-xs text-yellow-600/70 dark:text-yellow-400/70">
                        {formatCurrency(dueSoonInvoices.reduce((sum, e) => sum + (e.total || 0), 0))}
                      </p>
                    </CardContent>
                  </Card>
                </div>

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
                              <div className="col-span-2 text-right font-semibold">{formatCurrency(email.total)}</div>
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
              </>
            ) : (
              <Card className="border">
                <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                  <CheckCircle2 className="h-12 w-12 text-green-500/30 mb-3" />
                  <p className="text-muted-foreground font-medium">No urgent invoices</p>
                  <p className="text-sm text-muted-foreground/70">All invoices are within normal due date range</p>
                </CardContent>
              </Card>
            )}
          </div>
        );

      case "pending-bills":
        return (
          <div key="pending-bills" className="border-t pt-6">
            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
              <h2 className="section-header" data-testid="section-pending">PENDING BILLS</h2>
              <Button variant="ghost" size="sm" asChild className="text-primary" data-testid="link-view-all-pending">
                <Link href="/review">
                  View All
                  <ArrowRight className="h-4 w-4 ml-1" />
                </Link>
              </Button>
            </div>
            
            <Card className="border">
              <CardContent className="p-0">
                {emailsLoading ? (
                  <div className="p-4 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center gap-4">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-4 w-20" />
                      </div>
                    ))}
                  </div>
                ) : pendingEmails && pendingEmails.length > 0 ? (
                  <div className="divide-y">
                    <div className="grid grid-cols-12 gap-4 px-4 py-2 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      <div className="col-span-4">Vendor</div>
                      <div className="col-span-3">Invoice #</div>
                      <div className="col-span-2 text-right">Amount</div>
                      <div className="col-span-2 text-center">Confidence</div>
                      <div className="col-span-1"></div>
                    </div>
                    {pendingEmails.slice(0, 5).map((email) => (
                      <Link key={email.id} href={`/review?id=${email.id}`}>
                        <div
                          className="grid grid-cols-12 gap-4 px-4 py-3 hover-elevate cursor-pointer items-center"
                          data-testid={`pending-bill-${email.id}`}
                        >
                          <div className="col-span-4 font-medium truncate">{email.vendorName || "Unknown Vendor"}</div>
                          <div className="col-span-3 text-sm text-muted-foreground truncate">
                            {email.invoiceNumber || "N/A"}
                          </div>
                          <div className="col-span-2 text-right font-semibold">{formatCurrency(email.total)}</div>
                          <div className="col-span-2 text-center">
                            <Badge variant="secondary" className="text-xs">
                              {Math.round((email.overallConfidence || 0) * 100)}%
                            </Badge>
                          </div>
                          <div className="col-span-1 flex justify-end">
                            <ChevronRight className="h-4 w-4 text-muted-foreground" />
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <CheckCircle2 className="h-12 w-12 text-green-500/30 mb-3" />
                    <p className="text-muted-foreground font-medium">All caught up!</p>
                    <p className="text-sm text-muted-foreground/70">No pending reviews</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        );

      case "activity":
        return (
          <div key="activity" className="border-t pt-6">
            <h2 className="section-header mb-4" data-testid="section-approvals">RECENT APPROVALS</h2>
            
            <Card className="border">
              <CardContent className="p-0">
                {approvedLoading ? (
                  <div className="p-4 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-center gap-4">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-4 w-20" />
                      </div>
                    ))}
                  </div>
                ) : recentApprovals.length > 0 ? (
                  <div className="divide-y">
                    <div className="grid grid-cols-12 gap-4 px-4 py-2 bg-muted/50 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      <div className="col-span-1"></div>
                      <div className="col-span-4">Vendor</div>
                      <div className="col-span-3">Invoice #</div>
                      <div className="col-span-2 text-right">Amount</div>
                      <div className="col-span-2 text-center">Status</div>
                    </div>
                    {recentApprovals.map((invoice) => (
                      <div
                        key={invoice.id}
                        className="grid grid-cols-12 gap-4 px-4 py-3 items-center"
                        data-testid={`approval-status-${invoice.id}`}
                      >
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
                        <div className="col-span-2 text-right font-semibold">{formatCurrency(invoice.total)}</div>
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
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <FileText className="h-12 w-12 text-muted-foreground/30 mb-3" />
                    <p className="text-muted-foreground">No recent approvals</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        );

      case "integrations":
        return (
          <div key="integrations" className="border-t pt-6">
            <h2 className="section-header mb-4" data-testid="section-integrations">INTEGRATIONS</h2>
            
            <div className="grid gap-4 md:grid-cols-3">
              <Card className="border">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="h-10 w-10 rounded-md bg-blue-500/10 flex items-center justify-center">
                      <Mail className="h-5 w-5 text-blue-500" />
                    </div>
                    <div>
                      <p className="font-medium">Outlook</p>
                      <p className="text-xs text-muted-foreground">Email sync</p>
                    </div>
                  </div>
                  <Badge variant="outline" className="bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
                    Connected
                  </Badge>
                </CardContent>
              </Card>

              <Card className="border">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="h-10 w-10 rounded-md bg-[#13B5EA]/10 flex items-center justify-center">
                      <SiXero className="h-5 w-5 text-[#13B5EA]" />
                    </div>
                    <div>
                      <p className="font-medium">Xero</p>
                      <p className="text-xs text-muted-foreground">
                        {xeroStatus?.connected ? xeroStatus.tenantName || "Accounting" : "Accounting"}
                      </p>
                    </div>
                  </div>
                  <Badge 
                    variant="outline" 
                    className={cn(
                      xeroStatus?.connected 
                        ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20"
                        : "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20"
                    )}
                  >
                    {xeroStatus?.connected ? "Connected" : "Setup Required"}
                  </Badge>
                </CardContent>
              </Card>

              <Card className="border">
                <CardContent className="p-4">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="h-10 w-10 rounded-md bg-purple-500/10 flex items-center justify-center">
                      <Briefcase className="h-5 w-5 text-purple-500" />
                    </div>
                    <div>
                      <p className="font-medium">JobTread</p>
                      <p className="text-xs text-muted-foreground">
                        {jobtreadStatus?.connected ? jobtreadStatus.organizationName || "Jobs" : "Project management"}
                      </p>
                    </div>
                  </div>
                  <Badge 
                    variant="outline" 
                    className={cn(
                      jobtreadStatus?.connected 
                        ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20"
                        : "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20"
                    )}
                  >
                    {jobtreadStatus?.connected ? "Connected" : "Setup Required"}
                  </Badge>
                </CardContent>
              </Card>
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 text-sm">
          <Link href="/" className="text-primary font-medium hover:underline" data-testid="link-home">HOME</Link>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={openCustomizeDialog}
          data-testid="button-customize-dashboard"
        >
          <Settings className="h-4 w-4 mr-2" />
          Customize
        </Button>
      </div>
      
      <h1 className="text-xl font-semibold" data-testid="text-page-title">DPS Plastering PTY LTD</h1>

      {settingsLoading ? (
        <div className="space-y-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border-t pt-6">
              <Skeleton className="h-4 w-32 mb-4" />
              <Skeleton className="h-32 w-full" />
            </div>
          ))}
        </div>
      ) : (
        widgetOrder.map(widgetId => renderWidget(widgetId))
      )}

      <Dialog open={customizeOpen} onOpenChange={setCustomizeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Customize Dashboard</DialogTitle>
            <DialogDescription>
              Show or hide widgets and change their order.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-2 py-4">
            {tempWidgetOrder.map((widgetId, index) => {
              const widget = WIDGET_DEFINITIONS.find(w => w.id === widgetId);
              if (!widget) return null;
              
              const isHidden = tempHiddenWidgets.includes(widgetId);
              const isFirst = index === 0;
              const isLast = index === tempWidgetOrder.length - 1;
              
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
          
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setCustomizeOpen(false)} data-testid="button-cancel-customize">
              Cancel
            </Button>
            <Button 
              onClick={handleSaveSettings} 
              disabled={saveSettingsMutation.isPending}
              data-testid="button-save-customize"
            >
              {saveSettingsMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
