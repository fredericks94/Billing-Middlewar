import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { 
  Briefcase, 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  RefreshCw,
  Building2,
  Clock,
  FileText,
  AlertCircle,
  Link2,
  Unlink
} from "lucide-react";

interface JobTreadStatus {
  configured: boolean;
  connected: boolean;
  organizationId: string | null;
  organizationName: string | null;
  lastSyncAt: string | null;
}

interface JobTreadJob {
  id: string;
  name: string;
  number?: string;
}

interface JobTreadBill {
  id: string;
  name: string;
  number?: string;
  type: string;
  status: string;
}

export default function JobTreadPage() {
  const { toast } = useToast();

  const { data: status, isLoading: statusLoading, refetch: refetchStatus } = useQuery<JobTreadStatus>({
    queryKey: ["/api/jobtread/status"],
  });

  const { data: recentJobs, isLoading: jobsLoading } = useQuery<JobTreadJob[]>({
    queryKey: ["/api/jobtread/jobs"],
    enabled: status?.connected ?? false,
  });

  const { data: recentBills, isLoading: billsLoading } = useQuery<JobTreadBill[]>({
    queryKey: ["/api/jobtread/bills"],
    enabled: status?.connected ?? false,
  });

  const connectMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/jobtread/connect");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/bills"] });
      toast({
        title: "Connected to JobTread",
        description: `Successfully connected to ${data.organization?.name || "your organization"}.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Connection Failed",
        description: error.message || "Failed to connect to JobTread. Please check your grant key.",
        variant: "destructive",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/jobtread/disconnect");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/status"] });
      toast({
        title: "Disconnected",
        description: "JobTread has been disconnected.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Disconnect Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "Never";
    return new Date(dateString).toLocaleString();
  };

  if (statusLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 max-w-4xl mx-auto">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight flex items-center gap-2">
          <Briefcase className="h-6 w-6 text-purple-500" />
          JobTread Integration
        </h1>
        <p className="text-muted-foreground">
          Connect to JobTread to sync approved vendor bills to your construction projects.
        </p>
      </div>

      <Separator />

      {/* Connection Status Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-2 flex-wrap">
            <span className="flex items-center gap-2">
              <Building2 className="h-5 w-5" />
              Connection Status
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => refetchStatus()}
              data-testid="button-refresh-status"
            >
              <RefreshCw className="h-4 w-4" />
            </Button>
          </CardTitle>
          <CardDescription>
            Manage your JobTread API connection
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              {status?.connected ? (
                <CheckCircle2 className="h-8 w-8 text-green-500" />
              ) : status?.configured ? (
                <AlertCircle className="h-8 w-8 text-yellow-500" />
              ) : (
                <XCircle className="h-8 w-8 text-muted-foreground" />
              )}
              <div>
                <p className="font-medium" data-testid="text-connection-status">
                  {status?.connected
                    ? `Connected to ${status.organizationName || "JobTread"}`
                    : status?.configured
                    ? "Grant Key Configured - Not Connected"
                    : "Not Configured"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {status?.connected
                    ? `Organization ID: ${status.organizationId}`
                    : status?.configured
                    ? "Click 'Test Connection' to verify and connect"
                    : "Set JOBTREAD_GRANT_KEY in Secrets to get started"}
                </p>
              </div>
            </div>
            <Badge
              variant={status?.connected ? "default" : "secondary"}
              className={status?.connected ? "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20" : ""}
              data-testid="badge-connection-status"
            >
              {status?.connected ? "Connected" : status?.configured ? "Ready" : "Setup Required"}
            </Badge>
          </div>

          {status?.lastSyncAt && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" />
              Last sync: {formatDate(status.lastSyncAt)}
            </div>
          )}

          <div className="flex gap-3 flex-wrap">
            {!status?.configured && (
              <div className="w-full p-4 bg-muted/50 rounded-lg">
                <h4 className="font-medium mb-2">Setup Instructions</h4>
                <ol className="list-decimal list-inside space-y-2 text-sm text-muted-foreground">
                  <li>Log in to your JobTread account</li>
                  <li>Go to Settings &gt; Integrations &gt; API &gt; Grants</li>
                  <li>Create a new grant and copy the key</li>
                  <li>Add the key as JOBTREAD_GRANT_KEY in your Replit Secrets</li>
                  <li>Refresh this page and click &quot;Test Connection&quot;</li>
                </ol>
              </div>
            )}

            {status?.configured && !status?.connected && (
              <Button
                onClick={() => connectMutation.mutate()}
                disabled={connectMutation.isPending}
                data-testid="button-connect"
              >
                {connectMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Link2 className="h-4 w-4 mr-2" />
                )}
                Test Connection
              </Button>
            )}

            {status?.connected && (
              <Button
                variant="destructive"
                onClick={() => disconnectMutation.mutate()}
                disabled={disconnectMutation.isPending}
                data-testid="button-disconnect"
              >
                {disconnectMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Unlink className="h-4 w-4 mr-2" />
                )}
                Disconnect
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Recent Jobs */}
      {status?.connected && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Briefcase className="h-5 w-5" />
              Recent Jobs
            </CardTitle>
            <CardDescription>
              Your recent jobs from JobTread
            </CardDescription>
          </CardHeader>
          <CardContent>
            {jobsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : recentJobs && recentJobs.length > 0 ? (
              <div className="space-y-2">
                {recentJobs.slice(0, 5).map((job) => (
                  <div
                    key={job.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                    data-testid={`job-item-${job.id}`}
                  >
                    <div>
                      <p className="font-medium">{job.name}</p>
                      {job.number && (
                        <p className="text-sm text-muted-foreground">#{job.number}</p>
                      )}
                    </div>
                    <Badge variant="outline">{job.id.slice(0, 8)}...</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center py-8 text-muted-foreground">No jobs found</p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Recent Bills */}
      {status?.connected && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Recent Vendor Bills
            </CardTitle>
            <CardDescription>
              Recent vendor bills synced to JobTread
            </CardDescription>
          </CardHeader>
          <CardContent>
            {billsLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : recentBills && recentBills.length > 0 ? (
              <div className="space-y-2">
                {recentBills.slice(0, 5).map((bill) => (
                  <div
                    key={bill.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                    data-testid={`bill-item-${bill.id}`}
                  >
                    <div>
                      <p className="font-medium">{bill.name}</p>
                      {bill.number && (
                        <p className="text-sm text-muted-foreground">#{bill.number}</p>
                      )}
                    </div>
                    <Badge variant={bill.status === "pending" ? "secondary" : "outline"}>
                      {bill.status}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center py-8 text-muted-foreground">No vendor bills found</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
