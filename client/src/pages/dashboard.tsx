import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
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
  XCircle
} from "lucide-react";
import { SiXero } from "react-icons/si";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import type { ProcessedEmail } from "@shared/schema";
import { cn } from "@/lib/utils";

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

export default function Dashboard() {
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

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex items-center gap-2 text-sm">
        <Link href="/" className="text-primary font-medium hover:underline" data-testid="link-home">HOME</Link>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </div>
      
      <h1 className="text-xl font-semibold" data-testid="text-page-title">DPS Plastering PTY LTD</h1>

      <div className="border-t pt-6">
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
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-muted-foreground">Pending Review</span>
                    <Clock className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <div className="text-2xl font-bold">{stats?.pendingReview || 0}</div>
                  <p className="text-xs text-muted-foreground">{formatCurrency(totalPendingValue)}</p>
                </CardContent>
              </Card>

              <Card className="border">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-muted-foreground">Approved</span>
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                  </div>
                  <div className="text-2xl font-bold text-green-600">{approvedEmails?.length || 0}</div>
                  <p className="text-xs text-green-600">{formatCurrency(totalApprovedValue)}</p>
                </CardContent>
              </Card>

              <Card className="border">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm text-muted-foreground">Flagged</span>
                    <AlertTriangle className="h-4 w-4 text-yellow-500" />
                  </div>
                  <div className="text-2xl font-bold text-yellow-600">{stats?.flagged || 0}</div>
                  <p className="text-xs text-muted-foreground">Need attention</p>
                </CardContent>
              </Card>

              <Card className="border">
                <CardContent className="p-4">
                  <div className="flex items-center justify-between mb-2">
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

      <div className="border-t pt-6">
        <div className="flex items-center justify-between mb-4">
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

      <div className="border-t pt-6">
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
                            ? "bg-green-500/10 text-green-700 border-green-500/20"
                            : "bg-red-500/10 text-red-700 border-red-500/20"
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

      <div className="border-t pt-6">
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
              <Badge variant="outline" className="bg-green-500/10 text-green-700 border-green-500/20">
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
                    ? "bg-green-500/10 text-green-700 border-green-500/20"
                    : "bg-yellow-500/10 text-yellow-700 border-yellow-500/20"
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
                    ? "bg-green-500/10 text-green-700 border-green-500/20"
                    : "bg-yellow-500/10 text-yellow-700 border-yellow-500/20"
                )}
              >
                {jobtreadStatus?.connected ? "Connected" : "Setup Required"}
              </Badge>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
