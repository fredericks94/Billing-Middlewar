import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SiXero } from "react-icons/si";
import { Link } from "wouter";
import { 
  Zap, 
  Bell, 
  Shield, 
  Server,
  CheckCircle2,
  AlertCircle,
  Briefcase,
  ExternalLink
} from "lucide-react";

interface JobTreadStatus {
  configured: boolean;
  connected: boolean;
  organizationId?: string;
  organizationName?: string;
}

interface XeroStatus {
  connected: boolean;
  tenantId?: string;
  tenantName?: string;
}

export default function Settings() {
  const { data: jobtreadStatus, isLoading: jobtreadLoading } = useQuery<JobTreadStatus>({
    queryKey: ["/api/jobtread/status"],
  });

  const { data: xeroStatus, isLoading: xeroLoading } = useQuery<XeroStatus>({
    queryKey: ["/api/xero/status"],
  });

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto overflow-hidden animate-fade-in">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Configure your AI billing middleware settings
        </p>
      </div>

      <div className="grid gap-6">
        <Card className="shadow-premium card-lift dark:glass-card">
          <CardHeader className="pb-4">
            <div className="jt-widget-header">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-md icon-gradient-primary flex items-center justify-center">
                  <Server className="h-4 w-4 text-white" />
                </div>
                <span>API Connections</span>
              </div>
            </div>
            <CardDescription className="mt-1">Manage external service connections</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md icon-gradient-primary flex items-center justify-center">
                  <Briefcase className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">JobTread API</Label>
                  <p className="text-xs text-muted-foreground">
                    {jobtreadStatus?.connected 
                      ? jobtreadStatus.organizationName || "Construction project management"
                      : "Construction project management"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {jobtreadLoading ? (
                  <Skeleton className="h-6 w-24" />
                ) : jobtreadStatus?.connected ? (
                  <Badge variant="outline" className="gap-1.5 bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
                    <CheckCircle2 className="h-3 w-3" />
                    Connected
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1.5 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20">
                    <AlertCircle className="h-3 w-3" />
                    {jobtreadStatus?.configured ? "Ready" : "Needs Setup"}
                  </Badge>
                )}
                <Link href="/jobtread">
                  <Button variant="ghost" size="icon" data-testid="button-jobtread-settings">
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md icon-gradient-accent flex items-center justify-center">
                  <SiXero className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">Xero Accounting</Label>
                  <p className="text-xs text-muted-foreground">
                    {xeroStatus?.connected 
                      ? xeroStatus.tenantName || "Send approved bills to Xero"
                      : "Send approved bills to Xero"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {xeroLoading ? (
                  <Skeleton className="h-6 w-24" />
                ) : xeroStatus?.connected ? (
                  <Badge variant="outline" className="gap-1.5 bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
                    <CheckCircle2 className="h-3 w-3" />
                    Connected
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1.5 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20">
                    <AlertCircle className="h-3 w-3" />
                    Needs Setup
                  </Badge>
                )}
                <Link href="/xero">
                  <Button variant="ghost" size="icon" data-testid="button-xero-settings">
                    <ExternalLink className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md icon-gradient-success flex items-center justify-center">
                  <Zap className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">OpenAI API</Label>
                  <p className="text-xs text-muted-foreground">AI processing for email extraction</p>
                </div>
              </div>
              <Badge variant="outline" className="gap-1.5 bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
                <CheckCircle2 className="h-3 w-3" />
                Connected
              </Badge>
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-premium card-lift dark:glass-card">
          <CardHeader className="pb-4">
            <div className="jt-widget-header">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-md icon-gradient-primary flex items-center justify-center">
                  <Zap className="h-4 w-4 text-white" />
                </div>
                <span>Processing Settings</span>
              </div>
            </div>
            <CardDescription className="mt-1">Configure AI processing behavior</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="confidence-threshold">Confidence Threshold (%)</Label>
              <div className="flex items-center gap-4">
                <Input
                  id="confidence-threshold"
                  type="number"
                  defaultValue="80"
                  min="0"
                  max="100"
                  className="w-24 font-mono"
                  data-testid="input-confidence-threshold"
                />
                <span className="text-sm text-muted-foreground">
                  Bills below this threshold will be marked as draft
                </span>
              </div>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Auto-approve high confidence</Label>
                <p className="text-xs text-muted-foreground">
                  Automatically approve bills with confidence above threshold
                </p>
              </div>
              <Switch data-testid="switch-auto-approve" />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Duplicate detection</Label>
                <p className="text-xs text-muted-foreground">
                  Flag potential duplicate invoices
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-duplicate-detection" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-premium card-lift dark:glass-card">
          <CardHeader className="pb-4">
            <div className="jt-widget-header">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-md icon-gradient-warning flex items-center justify-center">
                  <Bell className="h-4 w-4 text-white" />
                </div>
                <span>Notifications</span>
              </div>
            </div>
            <CardDescription className="mt-1">Configure notification preferences</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Email notifications</Label>
                <p className="text-xs text-muted-foreground">
                  Receive email alerts for flagged bills
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-email-notifications" />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Error notifications</Label>
                <p className="text-xs text-muted-foreground">
                  Get notified when processing errors occur
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-error-notifications" />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-premium card-lift dark:glass-card">
          <CardHeader className="pb-4">
            <div className="jt-widget-header">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-md icon-gradient-accent flex items-center justify-center">
                  <Shield className="h-4 w-4 text-white" />
                </div>
                <span>Security</span>
              </div>
            </div>
            <CardDescription className="mt-1">Security and access settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Require approval for high value</Label>
                <p className="text-xs text-muted-foreground">
                  Bills over $10,000 require manager approval
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-high-value-approval" />
            </div>
            <Separator />
            <div className="space-y-2">
              <Label htmlFor="retention">Data retention (days)</Label>
              <div className="flex items-center gap-4">
                <Input
                  id="retention"
                  type="number"
                  defaultValue="365"
                  min="30"
                  max="3650"
                  className="w-24 font-mono"
                  data-testid="input-data-retention"
                />
                <span className="text-sm text-muted-foreground">
                  How long to keep processed emails
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
