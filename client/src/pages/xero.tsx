import { useQuery } from "@tanstack/react-query";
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
  AlertTriangle
} from "lucide-react";
import { SiXero } from "react-icons/si";
import type { ProcessedEmail } from "@shared/schema";

export default function XeroPage() {
  const { data: approvedBills, isLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=approved"],
  });

  const { data: pendingBills } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=pending"],
  });

  const syncedCount = approvedBills?.filter(b => b.xeroResponse !== null).length || 0;
  const pendingSyncCount = (approvedBills?.length || 0) - syncedCount;
  const totalApproved = approvedBills?.length || 0;
  const totalPending = pendingBills?.length || 0;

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
          <Badge variant="outline" className="gap-1.5">
            <SiXero className="h-3 w-3" />
            <span>Connected</span>
          </Badge>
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
              <div className="text-2xl font-bold">{totalApproved}</div>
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
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">{syncedCount}</div>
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
              <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">{pendingSyncCount}</div>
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
              <div className="text-2xl font-bold">{totalPending}</div>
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
              <Button className="w-full" data-testid="button-connect-xero">
                <SiXero className="h-4 w-4 mr-2" />
                Connect to Xero
              </Button>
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
                <Badge variant="outline">Not Set</Badge>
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

            <Button variant="outline" className="w-full" disabled data-testid="button-save-xero-settings">
              Save Settings
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent Sync Activity</CardTitle>
          <CardDescription>
            Bills synced to Xero in the last 7 days
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <ArrowRightLeft className="h-12 w-12 text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground">No sync activity yet</p>
            <p className="text-sm text-muted-foreground/70">
              Connect to Xero to start syncing bills
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
