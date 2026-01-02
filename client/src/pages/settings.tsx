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
  ExternalLink,
  Users,
  ListTodo,
  ShieldCheck,
  ArrowLeftRight,
  ScrollText,
  Database,
  GitCompare,
  Trash2,
  ChevronRight,
  Clock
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

interface SettingsLinkProps {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}

function SettingsLink({ href, icon: Icon, title, description }: SettingsLinkProps) {
  return (
    <Button variant="ghost" className="w-full justify-start h-auto py-3 px-4" asChild>
      <Link href={href}>
        <div className="flex items-center gap-3 w-full">
          <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center shrink-0">
            <Icon className="h-4 w-4 text-muted-foreground" />
          </div>
          <div className="flex-1 text-left min-w-0">
            <div className="font-medium text-sm">{title}</div>
            <div className="text-xs text-muted-foreground truncate">{description}</div>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
        </div>
      </Link>
    </Button>
  );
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
          Configure your CrewIQ settings and integrations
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
            <div className="flex items-center justify-between gap-4">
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
                <Button variant="ghost" size="icon" asChild data-testid="button-jobtread-settings">
                  <Link href="/jobtread">
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-4">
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
                <Button variant="ghost" size="icon" asChild data-testid="button-xero-settings">
                  <Link href="/xero">
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-4">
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
                <div className="h-8 w-8 rounded-md icon-gradient-accent flex items-center justify-center">
                  <Users className="h-4 w-4 text-white" />
                </div>
                <span>Administration</span>
              </div>
            </div>
            <CardDescription className="mt-1">Manage users, templates, and system settings</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              <SettingsLink
                href="/user-management"
                icon={Users}
                title="User Management"
                description="Manage users, roles, and permissions"
              />
              <SettingsLink
                href="/swms-templates"
                icon={Shield}
                title="SWMS Templates"
                description="Safe work method statement templates"
              />
              <SettingsLink
                href="/task-templates"
                icon={ListTodo}
                title="Task Templates"
                description="Reusable task templates for jobs"
              />
              <SettingsLink
                href="/approval-settings"
                icon={ShieldCheck}
                title="Approval Settings"
                description="Configure approval workflows"
              />
              <SettingsLink
                href="/notification-settings"
                icon={Bell}
                title="Notifications"
                description="Email and push notification preferences"
              />
              <SettingsLink
                href="/vendor-rules"
                icon={Shield}
                title="Vendor Rules"
                description="Auto-matching rules for vendors"
              />
              <SettingsLink
                href="/audit"
                icon={ScrollText}
                title="Audit Log"
                description="View system activity and changes"
              />
            </div>
          </CardContent>
        </Card>

        <Card className="shadow-premium card-lift dark:glass-card">
          <CardHeader className="pb-4">
            <div className="jt-widget-header">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-md icon-gradient-primary flex items-center justify-center">
                  <Database className="h-4 w-4 text-white" />
                </div>
                <span>Financial Data</span>
              </div>
            </div>
            <CardDescription className="mt-1">View and compare financial data across systems</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="divide-y">
              <SettingsLink
                href="/jobtread-data"
                icon={Database}
                title="JobTread Data"
                description="View synced JobTread jobs and vendors"
              />
              <SettingsLink
                href="/xero-financials"
                icon={SiXero}
                title="Xero Financials"
                description="View Xero accounts and balances"
              />
              <SettingsLink
                href="/financial-comparison"
                icon={GitCompare}
                title="Compare Systems"
                description="Compare data between JobTread and Xero"
              />
              <SettingsLink
                href="/jobtread"
                icon={Clock}
                title="JobTread Sync"
                description="Configure and run JobTread synchronization"
              />
              <SettingsLink
                href="/payment-sync"
                icon={ArrowLeftRight}
                title="Payment Sync"
                description="Sync payments between systems"
              />
              <SettingsLink
                href="/bin"
                icon={Trash2}
                title="Deleted Items"
                description="View and restore deleted invoices"
              />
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
