import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SiXero } from "react-icons/si";
import { Link, useLocation, useRoute } from "wouter";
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
  Clock,
  UserCheck,
  Settings as SettingsIcon,
  Plug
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

const settingsTabs = [
  { id: "general", label: "General", icon: SettingsIcon },
  { id: "users", label: "Users", icon: Users },
  { id: "employees", label: "Employees", icon: UserCheck },
  { id: "templates", label: "Templates", icon: ListTodo },
  { id: "approvals", label: "Approvals", icon: ShieldCheck },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "integrations", label: "Integrations", icon: Plug },
];

function GeneralTab() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Processing Settings
          </CardTitle>
          <CardDescription>Configure AI processing behavior</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="confidence-threshold">Confidence Threshold (%)</Label>
            <div className="flex items-center gap-4 flex-wrap">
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
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="space-y-1">
              <Label className="text-sm font-medium">Auto-approve high confidence</Label>
              <p className="text-xs text-muted-foreground">
                Automatically approve bills with confidence above threshold
              </p>
            </div>
            <Switch data-testid="switch-auto-approve" />
          </div>
          <Separator />
          <div className="flex items-center justify-between gap-4 flex-wrap">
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

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Security
          </CardTitle>
          <CardDescription>Security and access settings</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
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
            <div className="flex items-center gap-4 flex-wrap">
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
  );
}

function UsersTab() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            User Management
          </CardTitle>
          <CardDescription>Manage users, roles, and permissions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Users className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Manage team access and permissions</p>
            <Button asChild data-testid="button-manage-users">
              <Link href="/user-management">Manage Users</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Vendor Rules
          </CardTitle>
          <CardDescription>Auto-matching rules for vendors</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Configure vendor auto-matching rules</p>
            <Button asChild variant="outline" data-testid="button-vendor-rules">
              <Link href="/vendor-rules">Configure Rules</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function EmployeesTab() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-primary" />
            Employee Management
          </CardTitle>
          <CardDescription>Manage employees and their details</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <UserCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Add and manage employee records</p>
            <Button asChild data-testid="button-manage-employees">
              <Link href="/employees">Manage Employees</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Business Costing
          </CardTitle>
          <CardDescription>Employee cost calculator and overhead tracking</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Zap className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Calculate charge-out rates and on-costs</p>
            <Button asChild variant="outline" data-testid="button-business-costing">
              <Link href="/costing">Business Costing</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function TemplatesTab() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            SWMS Templates
          </CardTitle>
          <CardDescription>Safe work method statement templates</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Create and manage safety templates</p>
            <Button asChild data-testid="button-swms-templates">
              <Link href="/swms-templates">Manage SWMS</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <ListTodo className="h-5 w-5 text-primary" />
            Task Templates
          </CardTitle>
          <CardDescription>Reusable task templates for jobs</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <ListTodo className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Create reusable task templates</p>
            <Button asChild variant="outline" data-testid="button-task-templates">
              <Link href="/task-templates">Manage Tasks</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Briefcase className="h-5 w-5 text-primary" />
            Scope Builder
          </CardTitle>
          <CardDescription>Configure scope of works branching trees</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Briefcase className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Build interactive scope templates</p>
            <Button asChild variant="outline" data-testid="button-scope-builder">
              <Link href="/scope-builder">Scope Builder</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ApprovalsTab() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            Approval Settings
          </CardTitle>
          <CardDescription>Configure approval workflows and thresholds</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <ShieldCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Set up approval rules and workflows</p>
            <Button asChild data-testid="button-approval-settings">
              <Link href="/approval-settings">Configure Approvals</Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <ScrollText className="h-5 w-5 text-primary" />
            Audit Log
          </CardTitle>
          <CardDescription>View system activity and changes</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <ScrollText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Track all system activity</p>
            <Button asChild variant="outline" data-testid="button-audit-log">
              <Link href="/audit">View Audit Log</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function NotificationsTab() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Bell className="h-5 w-5 text-primary" />
            Notification Preferences
          </CardTitle>
          <CardDescription>Email and push notification settings</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <Bell className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Configure notification preferences</p>
            <Button asChild data-testid="button-notification-settings">
              <Link href="/notification-settings">Configure Notifications</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function IntegrationsTab() {
  const { data: jobtreadStatus, isLoading: jobtreadLoading } = useQuery<JobTreadStatus>({
    queryKey: ["/api/jobtread/status"],
  });

  const { data: xeroStatus, isLoading: xeroLoading } = useQuery<XeroStatus>({
    queryKey: ["/api/xero/status"],
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Server className="h-5 w-5 text-primary" />
            API Connections
          </CardTitle>
          <CardDescription>Manage external service connections</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Briefcase className="h-5 w-5 text-primary" />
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
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <SiXero className="h-5 w-5 text-primary" />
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
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Zap className="h-5 w-5 text-primary" />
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

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" />
            Data Sync
          </CardTitle>
          <CardDescription>Synchronize data between systems</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Button variant="outline" className="justify-start gap-2" asChild data-testid="button-jobtread-sync">
              <Link href="/jobtread">
                <Clock className="h-4 w-4" />
                JobTread Sync
              </Link>
            </Button>
            <Button variant="outline" className="justify-start gap-2" asChild data-testid="button-payment-sync">
              <Link href="/payment-sync">
                <ArrowLeftRight className="h-4 w-4" />
                Payment Sync
              </Link>
            </Button>
            <Button variant="outline" className="justify-start gap-2" asChild data-testid="button-jobtread-data">
              <Link href="/jobtread-data">
                <Database className="h-4 w-4" />
                JobTread Data
              </Link>
            </Button>
            <Button variant="outline" className="justify-start gap-2" asChild data-testid="button-xero-financials">
              <Link href="/xero-financials">
                <SiXero className="h-4 w-4" />
                Xero Financials
              </Link>
            </Button>
            <Button variant="outline" className="justify-start gap-2" asChild data-testid="button-compare-systems">
              <Link href="/financial-comparison">
                <GitCompare className="h-4 w-4" />
                Compare Systems
              </Link>
            </Button>
            <Button variant="outline" className="justify-start gap-2" asChild data-testid="button-deleted-items">
              <Link href="/bin">
                <Trash2 className="h-4 w-4" />
                Deleted Items
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Settings() {
  const [location, setLocation] = useLocation();
  
  const getTabFromLocation = () => {
    if (location.includes("/settings/users")) return "users";
    if (location.includes("/settings/employees")) return "employees";
    if (location.includes("/settings/templates") || location.includes("/settings/swms") || location.includes("/settings/task")) return "templates";
    if (location.includes("/settings/approval")) return "approvals";
    if (location.includes("/settings/notification")) return "notifications";
    if (location.includes("/settings/integrations") || location.includes("/settings/jobtread")) return "integrations";
    return "general";
  };

  const currentTab = getTabFromLocation();

  const handleTabChange = (tab: string) => {
    if (tab === "general") {
      setLocation("/settings");
    } else {
      setLocation(`/settings/${tab}`);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden animate-fade-in">
      <div className="border-b bg-background px-4 py-3">
        <h1 className="text-xl font-semibold">Settings</h1>
        <p className="text-muted-foreground text-sm">
          Configure your CrewIQ settings and integrations
        </p>
      </div>

      <Tabs value={currentTab} onValueChange={handleTabChange} className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b bg-background px-4">
          <TabsList className="h-auto p-0 bg-transparent gap-0">
            {settingsTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-3 gap-2"
                  data-testid={`tab-${tab.id}`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        <div className="flex-1 overflow-auto p-4 md:p-6">
          <div className="max-w-4xl mx-auto">
            <TabsContent value="general" className="mt-0">
              <GeneralTab />
            </TabsContent>
            <TabsContent value="users" className="mt-0">
              <UsersTab />
            </TabsContent>
            <TabsContent value="employees" className="mt-0">
              <EmployeesTab />
            </TabsContent>
            <TabsContent value="templates" className="mt-0">
              <TemplatesTab />
            </TabsContent>
            <TabsContent value="approvals" className="mt-0">
              <ApprovalsTab />
            </TabsContent>
            <TabsContent value="notifications" className="mt-0">
              <NotificationsTab />
            </TabsContent>
            <TabsContent value="integrations" className="mt-0">
              <IntegrationsTab />
            </TabsContent>
          </div>
        </div>
      </Tabs>
    </div>
  );
}
