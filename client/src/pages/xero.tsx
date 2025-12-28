import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  RefreshCw, 
  CheckCircle2, 
  XCircle,
  ArrowRightLeft,
  Receipt,
  Clock,
  AlertTriangle,
  ExternalLink
} from "lucide-react";
import { SiXero } from "react-icons/si";
import type { ProcessedEmail } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface XeroStatus {
  connected: boolean;
  configured: boolean;
  tenantName?: string;
  tenantId?: string;
  expiresAt?: string;
}

export default function XeroPage() {
  const { toast } = useToast();

  const { data: xeroStatus, isLoading: statusLoading, refetch: refetchStatus } = useQuery<XeroStatus>({
    queryKey: ["/api/xero/status"],
  });

  const { data: approvedBills, isLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=approved"],
  });

  const { data: pendingBills } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=pending"],
  });

  const connectMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("GET", "/api/xero/authorize");
      return response.json();
    },
    onSuccess: (data: { authUrl: string }) => {
      window.location.href = data.authUrl;
    },
    onError: (error: Error) => {
      toast({
        title: "Connection Failed",
        description: error.message || "Failed to start Xero connection",
        variant: "destructive",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/xero/disconnect");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/xero/status"] });
      toast({
        title: "Disconnected",
        description: "Xero has been disconnected successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Disconnect Failed",
        description: error.message || "Failed to disconnect Xero",
        variant: "destructive",
      });
    },
  });

  const syncBillMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("POST", `/api/xero/sync/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emails?status=approved"] });
      queryClient.invalidateQueries({ queryKey: ["/api/emails?status=pending"] });
      toast({
        title: "Synced",
        description: "Bill synced to Xero successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync bill to Xero",
        variant: "destructive",
      });
    },
  });

  const syncedCount = approvedBills?.filter(b => b.xeroSynced).length || 0;
  const pendingSyncCount = (approvedBills?.length || 0) - syncedCount;
  const totalApproved = approvedBills?.length || 0;
  const totalPending = pendingBills?.length || 0;

  const isConnected = xeroStatus?.connected ?? false;
  const isConfigured = xeroStatus?.configured ?? false;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Xero Integration</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Sync your approved bills to Xero accounting
          </p>
        </div>
        <div className="flex items-center gap-2">
          {statusLoading ? (
            <Skeleton className="h-6 w-24" />
          ) : isConnected ? (
            <Badge variant="outline" className="gap-1.5 bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
              <CheckCircle2 className="h-3 w-3" />
              <span>Connected</span>
            </Badge>
          ) : (
            <Badge variant="outline" className="gap-1.5 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20">
              <Clock className="h-3 w-3" />
              <span>Not Connected</span>
            </Badge>
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Approved</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold" data-testid="text-total-approved">{totalApproved}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">Ready for Xero</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Synced to Xero</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold text-green-600 dark:text-green-400" data-testid="text-synced-count">{syncedCount}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">Successfully synced</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Sync</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400" data-testid="text-pending-sync">{pendingSyncCount}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">Awaiting sync</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Approval</CardTitle>
            <AlertTriangle className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold" data-testid="text-pending-approval">{totalPending}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">Need review first</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <SiXero className="h-5 w-5 text-[#13B5EA]" />
              Xero Connection Status
            </CardTitle>
            <CardDescription>
              Configure your Xero organization connection
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 border rounded-lg bg-muted/30">
              {statusLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-6 w-full" />
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : isConnected ? (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium">Connection Status</span>
                    <Badge variant="outline" className="gap-1 bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
                      <CheckCircle2 className="h-3 w-3" />
                      Connected
                    </Badge>
                  </div>
                  <div className="space-y-2 mb-4">
                    <p className="text-sm">
                      <span className="text-muted-foreground">Organization: </span>
                      <span className="font-medium">{xeroStatus.tenantName || "Unknown"}</span>
                    </p>
                  </div>
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => disconnectMutation.mutate()}
                    disabled={disconnectMutation.isPending}
                    data-testid="button-disconnect-xero"
                  >
                    {disconnectMutation.isPending ? (
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <XCircle className="h-4 w-4 mr-2" />
                    )}
                    Disconnect from Xero
                  </Button>
                </>
              ) : !isConfigured ? (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium">Connection Status</span>
                    <Badge variant="outline" className="gap-1 bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20">
                      <XCircle className="h-3 w-3" />
                      Not Configured
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">
                    Xero integration requires API credentials. Please add XERO_CLIENT_ID and XERO_CLIENT_SECRET to connect.
                  </p>
                  <Button className="w-full" disabled data-testid="button-connect-xero">
                    <SiXero className="h-4 w-4 mr-2" />
                    Connect to Xero (Not Configured)
                  </Button>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-sm font-medium">Connection Status</span>
                    <Badge variant="outline" className="gap-1 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20">
                      <Clock className="h-3 w-3" />
                      Not Connected
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-4">
                    Connect your Xero account to start syncing approved bills automatically.
                  </p>
                  <Button 
                    className="w-full" 
                    onClick={() => connectMutation.mutate()}
                    disabled={connectMutation.isPending}
                    data-testid="button-connect-xero"
                  >
                    {connectMutation.isPending ? (
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <SiXero className="h-4 w-4 mr-2" />
                    )}
                    Connect to Xero
                  </Button>
                </>
              )}
            </div>

            <div className="space-y-2 text-sm">
              <h4 className="font-medium">What happens when connected:</h4>
              <ul className="space-y-1 text-muted-foreground">
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-green-500" />
                  Approved bills sync as Xero bills/invoices
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-green-500" />
                  Vendors matched to Xero contacts
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-green-500" />
                  Line items preserved with accounts
                </li>
                <li className="flex items-center gap-2">
                  <CheckCircle2 className="h-3 w-3 text-green-500" />
                  GST calculated automatically
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Sync Settings</CardTitle>
            <CardDescription>
              Configure how bills are synced to Xero
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="p-4 border rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Auto-sync approved bills</span>
                <Badge variant="secondary">Disabled</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Automatically sync bills to Xero when approved
              </p>
            </div>

            <div className="p-4 border rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Default expense account</span>
                <Badge variant="outline">200 - Expenses</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Default Xero account for bill expenses
              </p>
            </div>

            <div className="p-4 border rounded-lg space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Tax rate</span>
                <Badge variant="outline">GST on Expenses</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Default tax rate applied to bills
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Bills Ready to Sync</CardTitle>
          <CardDescription>
            Approved bills that can be synced to Xero
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : approvedBills && approvedBills.length > 0 ? (
            <div className="space-y-3">
              {approvedBills.map(bill => (
                <div 
                  key={bill.id} 
                  className="flex items-center justify-between p-4 border rounded-lg"
                  data-testid={`card-bill-${bill.id}`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium truncate">{bill.vendorName || "Unknown Vendor"}</span>
                      <Badge variant="outline" className="text-xs">{bill.invoiceNumber || "No #"}</Badge>
                    </div>
                    <div className="text-sm text-muted-foreground mt-1">
                      ${bill.total?.toFixed(2) || "0.00"} AUD
                      {bill.invoiceDate && ` - ${bill.invoiceDate}`}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 ml-4">
                    {bill.xeroSynced ? (
                      <Badge variant="outline" className="gap-1 bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
                        <CheckCircle2 className="h-3 w-3" />
                        Synced
                      </Badge>
                    ) : (
                      <Button
                        size="sm"
                        onClick={() => syncBillMutation.mutate(bill.id)}
                        disabled={!isConnected || syncBillMutation.isPending}
                        data-testid={`button-sync-bill-${bill.id}`}
                      >
                        {syncBillMutation.isPending ? (
                          <RefreshCw className="h-3 w-3 animate-spin" />
                        ) : (
                          <>
                            <ArrowRightLeft className="h-3 w-3 mr-1" />
                            Sync
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <ArrowRightLeft className="h-12 w-12 text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground">No approved bills ready to sync</p>
              <p className="text-sm text-muted-foreground/70">
                Approve invoices from the Review Queue to sync them here
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
