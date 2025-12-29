import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { SiXero } from "react-icons/si";
import { 
  Zap, 
  Bell, 
  Shield, 
  Server,
  CheckCircle2,
  AlertCircle,
  Briefcase
} from "lucide-react";

export default function Settings() {
  return (
    <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto overflow-hidden">
      <div>
        <h1 className="text-2xl font-semibold">Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Configure your AI billing middleware settings
        </p>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Server className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">API Connections</CardTitle>
            </div>
            <CardDescription>Manage external service connections</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                  <Briefcase className="h-5 w-5 text-primary" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">JobTread API</Label>
                  <p className="text-xs text-muted-foreground">Construction project management</p>
                </div>
              </div>
              <Badge variant="outline" className="gap-1.5 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20">
                <AlertCircle className="h-3 w-3" />
                Needs Setup
              </Badge>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-[#13B5EA]/10 flex items-center justify-center">
                  <SiXero className="h-5 w-5 text-[#13B5EA]" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">Xero Accounting</Label>
                  <p className="text-xs text-muted-foreground">Send approved bills to Xero</p>
                </div>
              </div>
              <Badge variant="outline" className="gap-1.5 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20">
                <AlertCircle className="h-3 w-3" />
                Needs Setup
              </Badge>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-green-500/10 flex items-center justify-center">
                  <Zap className="h-5 w-5 text-green-600 dark:text-green-400" />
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
          <CardHeader>
            <div className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Processing Settings</CardTitle>
            </div>
            <CardDescription>Configure AI processing behavior</CardDescription>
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

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Notifications</CardTitle>
            </div>
            <CardDescription>Configure notification preferences</CardDescription>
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

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Security</CardTitle>
            </div>
            <CardDescription>Security and access settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="webhook-secret">Webhook Secret</Label>
              <div className="flex gap-2">
                <Input
                  id="webhook-secret"
                  type="password"
                  defaultValue="••••••••••••••••"
                  className="font-mono"
                  data-testid="input-webhook-secret"
                />
                <Button variant="outline" data-testid="button-regenerate-secret">
                  Regenerate
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Used to verify incoming webhook requests
              </p>
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Audit logging</Label>
                <p className="text-xs text-muted-foreground">
                  Log all API requests and responses
                </p>
              </div>
              <Switch defaultChecked data-testid="switch-audit-logging" />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4">
          <Button variant="outline" data-testid="button-cancel">
            Cancel
          </Button>
          <Button data-testid="button-save-settings">
            Save Changes
          </Button>
        </div>
      </div>
    </div>
  );
}
