import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { SiXero } from "react-icons/si";
import { useLocation, Link } from "wouter";
import { lazy, Suspense, useState, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { SCOPE_TYPES } from "@shared/schema";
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
  Plug,
  Upload,
  ChevronLeft,
  Palette,
  FileText,
  Target,
  Loader2
} from "lucide-react";

const EmployeesPage = lazy(() => import("@/pages/employees"));
const UserManagementPage = lazy(() => import("@/pages/user-management"));
const SwmsTemplatesPage = lazy(() => import("@/pages/swms-templates"));
const TaskTemplatesPage = lazy(() => import("@/pages/task-templates"));
const ApprovalSettingsPage = lazy(() => import("@/pages/approval-settings"));
const VendorRulesPage = lazy(() => import("@/pages/vendor-rules"));
const NotificationSettingsPage = lazy(() => import("@/pages/notification-settings"));
const AuditLogPage = lazy(() => import("@/pages/audit-log"));
const CostingPage = lazy(() => import("@/pages/costing"));
const AllowanceTypesPage = lazy(() => import("@/pages/allowance-types"));
const ScopeBuilderPage = lazy(() => import("@/pages/scope-builder"));
const DataImportPage = lazy(() => import("@/pages/data-import"));
const BinPage = lazy(() => import("@/pages/bin"));
const XeroFinancialsPage = lazy(() => import("@/pages/xero-financials"));
const FinancialComparisonPage = lazy(() => import("@/pages/financial-comparison"));
const CompanyBrandingPage = lazy(() => import("@/pages/company-branding"));
const DocumentTemplatesPage = lazy(() => import("@/pages/document-templates"));

interface XeroStatus {
  connected: boolean;
  tenantId?: string;
  tenantName?: string;
}

const settingsTabs = [
  { id: "general", label: "General", icon: SettingsIcon, path: "/settings" },
  { id: "branding", label: "Branding", icon: Palette, path: "/settings/branding" },
  { id: "users", label: "Users", icon: Users, path: "/settings/users" },
  { id: "employees", label: "Employees", icon: UserCheck, path: "/settings/employees" },
  { id: "templates", label: "Templates", icon: ListTodo, path: "/settings/templates" },
  { id: "approvals", label: "Approvals", icon: ShieldCheck, path: "/settings/approvals" },
  { id: "notifications", label: "Notifications", icon: Bell, path: "/settings/notifications" },
  { id: "integrations", label: "Integrations", icon: Plug, path: "/settings/integrations" },
];

const subPageRoutes: Record<string, { title: string; parentTab: string }> = {
  "/settings/swms-templates": { title: "SWMS Templates", parentTab: "templates" },
  "/settings/task-templates": { title: "Task Templates", parentTab: "templates" },
  "/settings/scope-builder": { title: "Scope Builder", parentTab: "templates" },
  "/settings/document-templates": { title: "Document Templates", parentTab: "templates" },
  "/settings/approval-settings": { title: "Approval Settings", parentTab: "approvals" },
  "/settings/audit": { title: "Audit Log", parentTab: "approvals" },
  "/settings/vendor-rules": { title: "Vendor Rules", parentTab: "users" },
  "/settings/roles": { title: "Role Management", parentTab: "users" },
  "/settings/costing": { title: "Business Costing", parentTab: "employees" },
  "/settings/allowance-types": { title: "Allowance Types", parentTab: "employees" },
  "/settings/data-import": { title: "AI Data Import", parentTab: "integrations" },
  "/settings/xero-financials": { title: "Xero Financials", parentTab: "integrations" },
  "/settings/financial-data": { title: "Financial Data", parentTab: "integrations" },
  "/settings/compare-systems": { title: "Compare Systems", parentTab: "integrations" },
  "/settings/bin": { title: "Deleted Items", parentTab: "integrations" },
};

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center p-12">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
    </div>
  );
}

interface BusinessSettings {
  id: number | null;
  scopeFocus: string[] | null;
  defaultJobType: string | null;
  aiConfidenceThreshold: number;
  aiAutoProcess: boolean;
  scopeDetailLevel: string;
  enableRoomBreakdown: boolean;
  includeCostEstimates: boolean;
  updatedAt: string | null;
  updatedBy: number | null;
}

function GeneralTab() {
  const { toast } = useToast();
  
  const { data: businessSettings, isLoading: settingsLoading } = useQuery<BusinessSettings>({
    queryKey: ["/api/business-settings"],
  });

  const [scopeFocus, setScopeFocus] = useState<string[]>([]);
  const [detailLevel, setDetailLevel] = useState("detailed");
  const [roomBreakdown, setRoomBreakdown] = useState(true);
  const [costEstimates, setCostEstimates] = useState(true);
  const [confidenceThreshold, setConfidenceThreshold] = useState(80);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    if (businessSettings) {
      setScopeFocus(businessSettings.scopeFocus || []);
      setDetailLevel(businessSettings.scopeDetailLevel || "detailed");
      setRoomBreakdown(businessSettings.enableRoomBreakdown ?? true);
      setCostEstimates(businessSettings.includeCostEstimates ?? true);
      setConfidenceThreshold(businessSettings.aiConfidenceThreshold || 80);
      setHasChanges(false);
    }
  }, [businessSettings]);

  const updateSettings = useMutation({
    mutationFn: async (data: Partial<BusinessSettings>) => {
      return apiRequest("/api/business-settings", {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/business-settings"] });
      toast({ title: "Settings saved", description: "Your AI settings have been updated." });
      setHasChanges(false);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to save settings.", variant: "destructive" });
    },
  });

  const handleScopeFocusChange = (scopeType: string, checked: boolean) => {
    const newFocus = checked 
      ? [...scopeFocus, scopeType]
      : scopeFocus.filter(s => s !== scopeType);
    setScopeFocus(newFocus);
    setHasChanges(true);
  };

  const handleSaveSettings = () => {
    updateSettings.mutate({
      scopeFocus,
      scopeDetailLevel: detailLevel,
      enableRoomBreakdown: roomBreakdown,
      includeCostEstimates: costEstimates,
      aiConfidenceThreshold: confidenceThreshold,
    });
  };

  if (settingsLoading) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader className="pb-4">
            <Skeleton className="h-6 w-48" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-24 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <Target className="h-5 w-5 text-primary" />
            AI Scope Focus
          </CardTitle>
          <CardDescription>Configure which scope types AI should prioritize when analyzing plans</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-3">
            <Label>Business Scope Types</Label>
            <p className="text-xs text-muted-foreground mb-3">
              Select the types of work your business focuses on. These will be used as defaults for AI scope analysis.
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {SCOPE_TYPES.map((scope) => (
                <div key={scope.value} className="flex items-center gap-2">
                  <Checkbox
                    id={`scope-${scope.value}`}
                    checked={scopeFocus.includes(scope.value)}
                    onCheckedChange={(checked) => handleScopeFocusChange(scope.value, checked as boolean)}
                    data-testid={`checkbox-scope-${scope.value}`}
                  />
                  <Label htmlFor={`scope-${scope.value}`} className="text-sm font-normal cursor-pointer">
                    {scope.label}
                  </Label>
                </div>
              ))}
            </div>
          </div>
          <Separator />
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Detail Level</Label>
                <p className="text-xs text-muted-foreground">
                  How detailed should AI scope analysis be
                </p>
              </div>
              <Select value={detailLevel} onValueChange={(v) => { setDetailLevel(v); setHasChanges(true); }}>
                <SelectTrigger className="w-40" data-testid="select-detail-level">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="brief">Brief</SelectItem>
                  <SelectItem value="standard">Standard</SelectItem>
                  <SelectItem value="detailed">Detailed</SelectItem>
                  <SelectItem value="comprehensive">Comprehensive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Room-by-room breakdown</Label>
                <p className="text-xs text-muted-foreground">
                  Include separate measurements for each room/area
                </p>
              </div>
              <Switch 
                checked={roomBreakdown} 
                onCheckedChange={(v) => { setRoomBreakdown(v); setHasChanges(true); }}
                data-testid="switch-room-breakdown" 
              />
            </div>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Include cost estimates</Label>
                <p className="text-xs text-muted-foreground">
                  AI will suggest preliminary cost ranges
                </p>
              </div>
              <Switch 
                checked={costEstimates} 
                onCheckedChange={(v) => { setCostEstimates(v); setHasChanges(true); }}
                data-testid="switch-cost-estimates" 
              />
            </div>
          </div>
        </CardContent>
      </Card>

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
                value={confidenceThreshold}
                onChange={(e) => { setConfidenceThreshold(Number(e.target.value)); setHasChanges(true); }}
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

      {hasChanges && (
        <div className="flex justify-end sticky bottom-4 z-10">
          <Button 
            onClick={handleSaveSettings} 
            disabled={updateSettings.isPending}
            data-testid="button-save-settings"
          >
            {updateSettings.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
            Save Settings
          </Button>
        </div>
      )}
    </div>
  );
}

function UsersTabContent() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <UserManagementPage />
    </Suspense>
  );
}

function EmployeesTabContent() {
  const [, setLocation] = useLocation();
  
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="cursor-pointer hover-elevate" onClick={() => setLocation("/settings/costing")}>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="h-4 w-4 text-primary" />
              Business Costing
            </CardTitle>
            <CardDescription className="text-xs">Employee rates, overheads, charge-out rates</CardDescription>
          </CardHeader>
        </Card>
        <Card className="cursor-pointer hover-elevate" onClick={() => setLocation("/settings/allowance-types")}>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ArrowLeftRight className="h-4 w-4 text-primary" />
              Allowance Types
            </CardTitle>
            <CardDescription className="text-xs">Manage tool, travel, meal and other allowances</CardDescription>
          </CardHeader>
        </Card>
      </div>
      
      <Suspense fallback={<LoadingSpinner />}>
        <EmployeesPage />
      </Suspense>
    </div>
  );
}

function TemplatesTab() {
  const [, setLocation] = useLocation();
  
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
            <Button onClick={() => setLocation("/settings/swms-templates")} data-testid="button-swms-templates">
              Manage SWMS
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
            <Button variant="outline" onClick={() => setLocation("/settings/task-templates")} data-testid="button-task-templates">
              Manage Tasks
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
            <Button variant="outline" onClick={() => setLocation("/settings/scope-builder")} data-testid="button-scope-builder">
              Scope Builder
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-lg flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            Document Templates
          </CardTitle>
          <CardDescription>Customize headers, footers, and formatting for quotes, invoices, and orders</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-muted-foreground mb-4">Create branded document templates</p>
            <Button variant="outline" onClick={() => setLocation("/settings/document-templates")} data-testid="button-document-templates">
              Manage Templates
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ApprovalsTab() {
  const [, setLocation] = useLocation();
  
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
            <Button onClick={() => setLocation("/settings/approval-settings")} data-testid="button-approval-settings">
              Configure Approvals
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
            <Button variant="outline" onClick={() => setLocation("/settings/audit")} data-testid="button-audit-log">
              View Audit Log
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function NotificationsTab() {
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <NotificationSettingsPage />
    </Suspense>
  );
}

function IntegrationsTab() {
  const [, setLocation] = useLocation();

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
              <Button variant="ghost" size="icon" onClick={() => setLocation("/settings/xero-financials")} data-testid="button-xero-settings">
                <ExternalLink className="h-4 w-4" />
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
            <Button variant="outline" className="justify-start gap-2" onClick={() => setLocation("/settings/xero-financials")} data-testid="button-xero-financials">
              <SiXero className="h-4 w-4" />
              Xero Financials
            </Button>
            <Button variant="outline" className="justify-start gap-2" onClick={() => setLocation("/settings/compare-systems")} data-testid="button-compare-systems">
              <GitCompare className="h-4 w-4" />
              Compare Systems
            </Button>
            <Button variant="outline" className="justify-start gap-2" onClick={() => setLocation("/settings/bin")} data-testid="button-deleted-items">
              <Trash2 className="h-4 w-4" />
              Deleted Items
            </Button>
            <Button variant="outline" className="justify-start gap-2" onClick={() => setLocation("/settings/data-import")} data-testid="button-data-import">
              <Upload className="h-4 w-4" />
              AI Data Import
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SubPageWrapper({ children, title, parentPath }: { children: React.ReactNode; title: string; parentPath: string }) {
  const [, setLocation] = useLocation();
  
  return (
    <div className="space-y-4">
      <Button 
        variant="ghost" 
        className="gap-2 -ml-2" 
        onClick={() => setLocation(parentPath)}
        data-testid="button-back-to-settings"
      >
        <ChevronLeft className="h-4 w-4" />
        Back to Settings
      </Button>
      <div className="border-b pb-4">
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      <Suspense fallback={<LoadingSpinner />}>
        {children}
      </Suspense>
    </div>
  );
}

export default function Settings() {
  const [location, setLocation] = useLocation();
  
  const getActiveTab = () => {
    if (location === "/settings" || location === "/settings/general") return "general";
    
    const subPage = subPageRoutes[location];
    if (subPage) return subPage.parentTab;
    
    const tab = settingsTabs.find(t => t.path === location);
    return tab?.id || "general";
  };
  
  const currentTab = getActiveTab();
  const subPage = subPageRoutes[location];
  
  const handleTabChange = (tabId: string) => {
    const tab = settingsTabs.find(t => t.id === tabId);
    if (tab) {
      setLocation(tab.path);
    }
  };

  const renderSubPage = () => {
    switch (location) {
      case "/settings/swms-templates":
        return (
          <SubPageWrapper title="SWMS Templates" parentPath="/settings/templates">
            <SwmsTemplatesPage />
          </SubPageWrapper>
        );
      case "/settings/task-templates":
        return (
          <SubPageWrapper title="Task Templates" parentPath="/settings/templates">
            <TaskTemplatesPage />
          </SubPageWrapper>
        );
      case "/settings/scope-builder":
        return (
          <SubPageWrapper title="Scope Builder" parentPath="/settings/templates">
            <ScopeBuilderPage />
          </SubPageWrapper>
        );
      case "/settings/document-templates":
        return (
          <SubPageWrapper title="Document Templates" parentPath="/settings/templates">
            <DocumentTemplatesPage />
          </SubPageWrapper>
        );
      case "/settings/approval-settings":
        return (
          <SubPageWrapper title="Approval Settings" parentPath="/settings/approvals">
            <ApprovalSettingsPage />
          </SubPageWrapper>
        );
      case "/settings/audit":
        return (
          <SubPageWrapper title="Audit Log" parentPath="/settings/approvals">
            <AuditLogPage />
          </SubPageWrapper>
        );
      case "/settings/vendor-rules":
        return (
          <SubPageWrapper title="Vendor Rules" parentPath="/settings/users">
            <VendorRulesPage />
          </SubPageWrapper>
        );
      case "/settings/roles":
        return (
          <SubPageWrapper title="Role Management" parentPath="/settings/users">
            <UserManagementPage />
          </SubPageWrapper>
        );
      case "/settings/costing":
        return (
          <SubPageWrapper title="Business Costing" parentPath="/settings/employees">
            <CostingPage />
          </SubPageWrapper>
        );
      case "/settings/allowance-types":
        return (
          <SubPageWrapper title="Allowance Types" parentPath="/settings/employees">
            <AllowanceTypesPage />
          </SubPageWrapper>
        );
      case "/settings/data-import":
        return (
          <SubPageWrapper title="AI Data Import" parentPath="/settings/integrations">
            <DataImportPage />
          </SubPageWrapper>
        );
      case "/settings/xero-financials":
        return (
          <SubPageWrapper title="Xero Financials" parentPath="/settings/integrations">
            <XeroFinancialsPage />
          </SubPageWrapper>
        );
      case "/settings/financial-data":
        return (
          <SubPageWrapper title="Financial Data" parentPath="/settings/integrations">
            <FinancialComparisonPage />
          </SubPageWrapper>
        );
      case "/settings/compare-systems":
        return (
          <SubPageWrapper title="Compare Systems" parentPath="/settings/integrations">
            <FinancialComparisonPage />
          </SubPageWrapper>
        );
      case "/settings/bin":
        return (
          <SubPageWrapper title="Deleted Items" parentPath="/settings/integrations">
            <BinPage />
          </SubPageWrapper>
        );
      default:
        return null;
    }
  };

  const subPageContent = renderSubPage();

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
            {subPageContent ? (
              subPageContent
            ) : (
              <>
                <TabsContent value="general" className="mt-0">
                  <GeneralTab />
                </TabsContent>
                <TabsContent value="branding" className="mt-0">
                  <Suspense fallback={<LoadingSpinner />}>
                    <CompanyBrandingPage />
                  </Suspense>
                </TabsContent>
                <TabsContent value="users" className="mt-0">
                  <UsersTabContent />
                </TabsContent>
                <TabsContent value="employees" className="mt-0">
                  <EmployeesTabContent />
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
              </>
            )}
          </div>
        </div>
      </Tabs>
    </div>
  );
}
