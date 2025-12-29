import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { 
  ArrowLeftRight, 
  RefreshCw, 
  Clock, 
  AlertCircle, 
  CheckCircle2,
  ArrowRight,
  Briefcase,
  Loader2
} from "lucide-react";
import { SiXero } from "react-icons/si";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { AuditLog } from "@shared/schema";

interface PaymentSyncStatus {
  pendingXeroToJobtread: number;
  pendingJobtreadToXero: number;
  lastSyncAt: string | null;
}

interface SyncResult {
  synced: number;
  failed: number;
  errors: string[];
}

interface PaymentSyncResult {
  xeroToJobtread: SyncResult;
  jobtreadToXero: SyncResult;
}

interface AuditLogPayload {
  emailId?: number;
  xeroInvoiceId?: string;
  jobtreadBillId?: string;
  amount?: number;
  paymentId?: string;
  error?: string;
  xeroToJobtread?: SyncResult;
  jobtreadToXero?: SyncResult;
  completedAt?: string;
}

export default function PaymentSyncPage() {
  const { toast } = useToast();

  const { data: syncStatus, isLoading: statusLoading } = useQuery<PaymentSyncStatus>({
    queryKey: ["/api/payment-sync/status"],
    refetchInterval: 30000,
  });

  const { data: auditLogs, isLoading: logsLoading } = useQuery<AuditLog[]>({
    queryKey: ["/api/audit-logs"],
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/payment-sync/sync");
      return res.json() as Promise<PaymentSyncResult>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-sync/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      
      const totalSynced = data.xeroToJobtread.synced + data.jobtreadToXero.synced;
      const totalFailed = data.xeroToJobtread.failed + data.jobtreadToXero.failed;
      
      if (totalFailed === 0 && totalSynced > 0) {
        toast({
          title: "Payment sync completed",
          description: `Successfully synced ${totalSynced} payment(s)`,
        });
      } else if (totalFailed > 0) {
        toast({
          title: "Payment sync completed with errors",
          description: `Synced ${totalSynced}, failed ${totalFailed}`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "No payments to sync",
          description: "All payments are already synced",
        });
      }
    },
    onError: () => {
      toast({
        title: "Sync failed",
        description: "Failed to sync payments. Please try again.",
        variant: "destructive",
      });
    },
  });

  const syncXeroToJobtreadMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/payment-sync/xero-to-jobtread");
      return res.json() as Promise<SyncResult>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-sync/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      
      if (data.failed === 0 && data.synced > 0) {
        toast({
          title: "Xero to JobTread sync completed",
          description: `Successfully synced ${data.synced} payment(s)`,
        });
      } else if (data.failed > 0) {
        toast({
          title: "Sync completed with errors",
          description: `Synced ${data.synced}, failed ${data.failed}`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "No payments to sync",
          description: "All Xero payments are already synced to JobTread",
        });
      }
    },
    onError: () => {
      toast({
        title: "Sync failed",
        description: "Failed to sync from Xero to JobTread",
        variant: "destructive",
      });
    },
  });

  const syncJobtreadToXeroMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/payment-sync/jobtread-to-xero");
      return res.json() as Promise<SyncResult>;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/payment-sync/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      
      if (data.failed === 0 && data.synced > 0) {
        toast({
          title: "JobTread to Xero sync completed",
          description: `Successfully synced ${data.synced} payment(s)`,
        });
      } else if (data.failed > 0) {
        toast({
          title: "Sync completed with errors",
          description: `Synced ${data.synced}, failed ${data.failed}`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "No payments to sync",
          description: "All JobTread payments are already synced to Xero",
        });
      }
    },
    onError: () => {
      toast({
        title: "Sync failed",
        description: "Failed to sync from JobTread to Xero",
        variant: "destructive",
      });
    },
  });

  const paymentSyncLogs = auditLogs?.filter((log) => 
    log.eventType.includes("payment_sync")
  ).slice(0, 10) || [];

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "Never";
    try {
      return new Date(dateStr).toLocaleString("en-AU", {
        dateStyle: "medium",
        timeStyle: "short",
      });
    } catch {
      return dateStr;
    }
  };

  const getEventIcon = (eventType: string) => {
    if (eventType.includes("completed")) {
      return <CheckCircle2 className="h-4 w-4 text-green-600 dark:text-green-400" />;
    }
    if (eventType.includes("failed")) {
      return <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />;
    }
    return <ArrowLeftRight className="h-4 w-4 text-muted-foreground" />;
  };

  const getEventBadge = (eventType: string) => {
    if (eventType === "payment_sync_completed") {
      return <Badge className="bg-green-500/10 text-green-700 dark:text-green-400 text-xs">Completed</Badge>;
    }
    if (eventType.includes("xero_to_jobtread")) {
      return (
        <Badge variant="secondary" className="text-xs">
          <SiXero className="h-3 w-3 mr-1" />
          <ArrowRight className="h-3 w-3 mx-1" />
          <Briefcase className="h-3 w-3" />
        </Badge>
      );
    }
    if (eventType.includes("jobtread_to_xero")) {
      return (
        <Badge variant="secondary" className="text-xs">
          <Briefcase className="h-3 w-3 mr-1" />
          <ArrowRight className="h-3 w-3 mx-1" />
          <SiXero className="h-3 w-3" />
        </Badge>
      );
    }
    return null;
  };

  const isSyncing = syncMutation.isPending || syncXeroToJobtreadMutation.isPending || syncJobtreadToXeroMutation.isPending;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="heading-payment-sync">
            Payment Sync
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Synchronize payment status between Xero and JobTread
          </p>
        </div>
        <Button 
          onClick={() => syncMutation.mutate()}
          disabled={isSyncing}
          data-testid="button-sync-all"
        >
          {isSyncing ? (
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4 mr-2" />
          )}
          Sync All Payments
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card data-testid="card-pending-xero-to-jobtread">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <SiXero className="h-4 w-4" />
              <ArrowRight className="h-3 w-3" />
              <Briefcase className="h-4 w-4" />
              Xero to JobTread
            </CardDescription>
            <CardTitle className="text-3xl font-bold" data-testid="text-pending-xero-to-jobtread">
              {statusLoading ? "-" : syncStatus?.pendingXeroToJobtread ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">Pending sync</p>
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full"
              onClick={() => syncXeroToJobtreadMutation.mutate()}
              disabled={isSyncing}
              data-testid="button-sync-xero-to-jobtread"
            >
              {syncXeroToJobtreadMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Sync Direction
            </Button>
          </CardContent>
        </Card>

        <Card data-testid="card-pending-jobtread-to-xero">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              <ArrowRight className="h-3 w-3" />
              <SiXero className="h-4 w-4" />
              JobTread to Xero
            </CardDescription>
            <CardTitle className="text-3xl font-bold" data-testid="text-pending-jobtread-to-xero">
              {statusLoading ? "-" : syncStatus?.pendingJobtreadToXero ?? 0}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground mb-3">Pending sync</p>
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full"
              onClick={() => syncJobtreadToXeroMutation.mutate()}
              disabled={isSyncing}
              data-testid="button-sync-jobtread-to-xero"
            >
              {syncJobtreadToXeroMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="h-4 w-4 mr-2" />
              )}
              Sync Direction
            </Button>
          </CardContent>
        </Card>

        <Card data-testid="card-last-sync">
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              Last Sync
            </CardDescription>
            <CardTitle className="text-lg font-semibold" data-testid="text-last-sync-time">
              {statusLoading ? "-" : formatDate(syncStatus?.lastSyncAt ?? null)}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              {syncStatus?.lastSyncAt 
                ? "Automatic sync runs periodically" 
                : "No sync has been performed yet"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card data-testid="card-sync-history">
        <CardHeader>
          <CardTitle className="text-lg">Recent Sync History</CardTitle>
          <CardDescription>Payment sync events from the audit log</CardDescription>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : paymentSyncLogs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <ArrowLeftRight className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No payment sync events yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {paymentSyncLogs.map((log, index) => {
                const payload = log.payload as AuditLogPayload;
                return (
                  <div 
                    key={log.id} 
                    className="flex items-start gap-3 py-2"
                    data-testid={`audit-log-${index}`}
                  >
                    <div className="flex-shrink-0 mt-1">
                      {getEventIcon(log.eventType)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium">
                          {log.eventType.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase())}
                        </span>
                        {getEventBadge(log.eventType)}
                      </div>
                      {payload.emailId && (
                        <p className="text-xs text-muted-foreground">
                          Bill #{payload.emailId}
                          {payload.amount && ` - $${payload.amount.toFixed(2)}`}
                        </p>
                      )}
                      {payload.error && (
                        <p className="text-xs text-red-600 dark:text-red-400 truncate">
                          {payload.error}
                        </p>
                      )}
                      {log.eventType === "payment_sync_completed" && payload.xeroToJobtread && payload.jobtreadToXero && (
                        <p className="text-xs text-muted-foreground">
                          Synced: {payload.xeroToJobtread.synced + payload.jobtreadToXero.synced} | 
                          Failed: {payload.xeroToJobtread.failed + payload.jobtreadToXero.failed}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        <Clock className="h-3 w-3 inline mr-1" />
                        {formatDate(log.createdAt.toString())}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
