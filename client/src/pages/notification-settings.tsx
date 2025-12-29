import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { 
  Bell, 
  Mail,
  AlertTriangle,
  Copy,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Calendar,
  Loader2,
  DollarSign
} from "lucide-react";
import { SiSlack } from "react-icons/si";
import { MessagesSquare as TeamsIcon } from "lucide-react";
import type { NotificationSettings, NotificationPreferences } from "@shared/schema";

const notificationSettingsFormSchema = z.object({
  email: z.string().email("Please enter a valid email address").optional().or(z.literal("")),
  invoicePendingEnabled: z.boolean(),
  syncFailedEnabled: z.boolean(),
  duplicateDetectedEnabled: z.boolean(),
  approvalRequiredEnabled: z.boolean(),
  dailyDigestEnabled: z.boolean(),
  slackWebhookUrl: z.string().url("Please enter a valid URL").optional().or(z.literal("")),
  teamsWebhookUrl: z.string().url("Please enter a valid URL").optional().or(z.literal("")),
});

const notificationPreferencesFormSchema = z.object({
  email: z.string().email("Please enter a valid email address").optional().or(z.literal("")),
  emailOnNewInvoice: z.boolean(),
  emailOnHighValue: z.boolean(),
  highValueThreshold: z.number().min(0),
});

type NotificationSettingsFormValues = z.infer<typeof notificationSettingsFormSchema>;
type NotificationPreferencesFormValues = z.infer<typeof notificationPreferencesFormSchema>;

export default function NotificationSettingsPage() {
  const { toast } = useToast();

  const { data: settings, isLoading } = useQuery<NotificationSettings>({
    queryKey: ["/api/notification-settings"],
  });

  const { data: prefs, isLoading: isLoadingPrefs } = useQuery<NotificationPreferences>({
    queryKey: ["/api/notification-preferences"],
  });

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm<NotificationSettingsFormValues>({
    resolver: zodResolver(notificationSettingsFormSchema),
    defaultValues: {
      email: "",
      invoicePendingEnabled: true,
      syncFailedEnabled: true,
      duplicateDetectedEnabled: true,
      approvalRequiredEnabled: true,
      dailyDigestEnabled: false,
      slackWebhookUrl: "",
      teamsWebhookUrl: "",
    },
    values: settings ? {
      email: settings.email || "",
      invoicePendingEnabled: settings.invoicePendingEnabled ?? true,
      syncFailedEnabled: settings.syncFailedEnabled ?? true,
      duplicateDetectedEnabled: settings.duplicateDetectedEnabled ?? true,
      approvalRequiredEnabled: settings.approvalRequiredEnabled ?? true,
      dailyDigestEnabled: settings.dailyDigestEnabled ?? false,
      slackWebhookUrl: settings.slackWebhookUrl || "",
      teamsWebhookUrl: settings.teamsWebhookUrl || "",
    } : undefined,
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: NotificationSettingsFormValues) => {
      const response = await apiRequest("PUT", "/api/notification-settings", {
        ...data,
        email: data.email || null,
        slackWebhookUrl: data.slackWebhookUrl || null,
        teamsWebhookUrl: data.teamsWebhookUrl || null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notification-settings"] });
      toast({
        title: "Settings saved",
        description: "Your notification preferences have been updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error saving settings",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const testNotificationMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/notifications/test", {
        type: "test",
        channel: "in_app",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notifications"] });
      toast({
        title: "Test notification sent",
        description: "A test notification has been created.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error sending test notification",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const {
    register: registerPrefs,
    handleSubmit: handleSubmitPrefs,
    setValue: setValuePrefs,
    watch: watchPrefs,
    formState: { errors: errorsPrefs }
  } = useForm<NotificationPreferencesFormValues>({
    resolver: zodResolver(notificationPreferencesFormSchema),
    defaultValues: {
      email: "",
      emailOnNewInvoice: true,
      emailOnHighValue: true,
      highValueThreshold: 5000,
    },
    values: prefs ? {
      email: prefs.email || "",
      emailOnNewInvoice: prefs.emailOnNewInvoice ?? true,
      emailOnHighValue: prefs.emailOnHighValue ?? true,
      highValueThreshold: prefs.highValueThreshold ?? 5000,
    } : undefined,
  });

  const updatePrefsMutation = useMutation({
    mutationFn: async (data: NotificationPreferencesFormValues) => {
      const response = await apiRequest("PUT", "/api/notification-preferences", {
        ...data,
        email: data.email || null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/notification-preferences"] });
      toast({
        title: "Preferences saved",
        description: "Your email notification preferences have been updated.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error saving preferences",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: NotificationSettingsFormValues) => {
    updateSettingsMutation.mutate(data);
  };

  const onSubmitPrefs = (data: NotificationPreferencesFormValues) => {
    updatePrefsMutation.mutate(data);
  };

  const emailOnNewInvoice = watchPrefs("emailOnNewInvoice");
  const emailOnHighValue = watchPrefs("emailOnHighValue");
  const invoicePendingEnabled = watch("invoicePendingEnabled");
  const syncFailedEnabled = watch("syncFailedEnabled");
  const duplicateDetectedEnabled = watch("duplicateDetectedEnabled");
  const approvalRequiredEnabled = watch("approvalRequiredEnabled");
  const dailyDigestEnabled = watch("dailyDigestEnabled");

  if (isLoading || isLoadingPrefs) {
    return (
      <div className="p-4 md:p-6 flex items-center justify-center min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto overflow-hidden">
      <div>
        <h1 className="text-2xl font-semibold">Notification Settings</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Configure how and when you receive notifications about invoice events
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Mail className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Email Notifications</CardTitle>
            </div>
            <CardDescription>
              Set up email alerts for invoice events. Email sending requires an email service integration.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="email">Notification Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                {...register("email")}
                className="max-w-md"
                data-testid="input-notification-email"
              />
              {errors.email && (
                <p className="text-sm text-destructive">{errors.email.message}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Email address where notifications will be sent
              </p>
            </div>
          </CardContent>
        </Card>
      </form>

      <form onSubmit={handleSubmitPrefs(onSubmitPrefs)} className="grid gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <DollarSign className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Invoice Email Notifications</CardTitle>
            </div>
            <CardDescription>
              Configure automatic email notifications for new and high-value invoices
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <Label htmlFor="prefs-email">Notification Email</Label>
              <Input
                id="prefs-email"
                type="email"
                placeholder="you@example.com"
                {...registerPrefs("email")}
                className="max-w-md"
                data-testid="input-prefs-email"
              />
              {errorsPrefs.email && (
                <p className="text-sm text-destructive">{errorsPrefs.email.message}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Email address for invoice notification alerts
              </p>
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-green-500/10 flex items-center justify-center">
                  <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">Email on New Invoice</Label>
                  <p className="text-xs text-muted-foreground">
                    Send email when a new invoice is processed
                  </p>
                </div>
              </div>
              <Switch
                checked={emailOnNewInvoice}
                onCheckedChange={(checked) => setValuePrefs("emailOnNewInvoice", checked)}
                data-testid="switch-email-new-invoice"
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-amber-500/10 flex items-center justify-center">
                  <DollarSign className="h-5 w-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">Email on High-Value Invoice</Label>
                  <p className="text-xs text-muted-foreground">
                    Send email when an invoice exceeds the threshold
                  </p>
                </div>
              </div>
              <Switch
                checked={emailOnHighValue}
                onCheckedChange={(checked) => setValuePrefs("emailOnHighValue", checked)}
                data-testid="switch-email-high-value"
              />
            </div>
            <div className="space-y-2 pt-2">
              <Label htmlFor="threshold">High-Value Threshold (AUD)</Label>
              <Input
                id="threshold"
                type="number"
                min="0"
                step="100"
                {...registerPrefs("highValueThreshold", { valueAsNumber: true })}
                className="max-w-32"
                data-testid="input-high-value-threshold"
              />
              <p className="text-xs text-muted-foreground">
                Invoices above this amount will trigger high-value notifications
              </p>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={updatePrefsMutation.isPending}
            data-testid="button-save-prefs"
          >
            {updatePrefsMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            )}
            Save Invoice Preferences
          </Button>
        </div>
      </form>

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Notification Types</CardTitle>
            </div>
            <CardDescription>
              Choose which events trigger notifications
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-blue-500/10 flex items-center justify-center">
                  <CheckCircle2 className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">Invoice Pending Review</Label>
                  <p className="text-xs text-muted-foreground">
                    Notify when a new invoice needs review
                  </p>
                </div>
              </div>
              <Switch
                checked={invoicePendingEnabled}
                onCheckedChange={(checked) => setValue("invoicePendingEnabled", checked)}
                data-testid="switch-invoice-pending"
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-red-500/10 flex items-center justify-center">
                  <XCircle className="h-5 w-5 text-red-600 dark:text-red-400" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">Sync Failed</Label>
                  <p className="text-xs text-muted-foreground">
                    Notify when syncing to JobTread or Xero fails
                  </p>
                </div>
              </div>
              <Switch
                checked={syncFailedEnabled}
                onCheckedChange={(checked) => setValue("syncFailedEnabled", checked)}
                data-testid="switch-sync-failed"
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-yellow-500/10 flex items-center justify-center">
                  <Copy className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">Duplicate Detected</Label>
                  <p className="text-xs text-muted-foreground">
                    Notify when a potential duplicate invoice is found
                  </p>
                </div>
              </div>
              <Switch
                checked={duplicateDetectedEnabled}
                onCheckedChange={(checked) => setValue("duplicateDetectedEnabled", checked)}
                data-testid="switch-duplicate-detected"
              />
            </div>
            <Separator />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-md bg-orange-500/10 flex items-center justify-center">
                  <AlertTriangle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                </div>
                <div className="space-y-1">
                  <Label className="text-sm font-medium">Approval Required</Label>
                  <p className="text-xs text-muted-foreground">
                    Notify when an invoice requires approval due to amount thresholds
                  </p>
                </div>
              </div>
              <Switch
                checked={approvalRequiredEnabled}
                onCheckedChange={(checked) => setValue("approvalRequiredEnabled", checked)}
                data-testid="switch-approval-required"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Daily Digest</CardTitle>
            </div>
            <CardDescription>
              Receive a daily summary instead of individual notifications
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label className="text-sm font-medium">Enable daily digest</Label>
                <p className="text-xs text-muted-foreground">
                  Get a single email each day with a summary of all events
                </p>
              </div>
              <Switch
                checked={dailyDigestEnabled}
                onCheckedChange={(checked) => setValue("dailyDigestEnabled", checked)}
                data-testid="switch-daily-digest"
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2 flex-wrap">
              <SiSlack className="h-5 w-5 text-muted-foreground" />
              <TeamsIcon className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Integrations</CardTitle>
            </div>
            <CardDescription>
              Connect Slack or Microsoft Teams for real-time notifications
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <SiSlack className="h-4 w-4 text-[#4A154B]" />
                <Label htmlFor="slackWebhookUrl">Slack Webhook URL</Label>
              </div>
              <Input
                id="slackWebhookUrl"
                type="url"
                placeholder="https://hooks.slack.com/services/..."
                {...register("slackWebhookUrl")}
                className="font-mono text-sm"
                data-testid="input-slack-webhook"
              />
              {errors.slackWebhookUrl && (
                <p className="text-sm text-destructive">{errors.slackWebhookUrl.message}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Create an incoming webhook in your Slack workspace settings
              </p>
            </div>
            <Separator />
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <TeamsIcon className="h-4 w-4 text-[#6264A7]" />
                <Label htmlFor="teamsWebhookUrl">Microsoft Teams Webhook URL</Label>
              </div>
              <Input
                id="teamsWebhookUrl"
                type="url"
                placeholder="https://outlook.office.com/webhook/..."
                {...register("teamsWebhookUrl")}
                className="font-mono text-sm"
                data-testid="input-teams-webhook"
              />
              {errors.teamsWebhookUrl && (
                <p className="text-sm text-destructive">{errors.teamsWebhookUrl.message}</p>
              )}
              <p className="text-xs text-muted-foreground">
                Create an incoming webhook connector in your Teams channel
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <RefreshCw className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Test Notifications</CardTitle>
            </div>
            <CardDescription>
              Send a test notification to verify your configuration
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="space-y-1">
                <p className="text-sm">
                  Click to send a test notification to verify your settings are working correctly.
                </p>
                <p className="text-xs text-muted-foreground">
                  Note: Actual email/webhook sending requires configured service integrations.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => testNotificationMutation.mutate()}
                disabled={testNotificationMutation.isPending}
                data-testid="button-test-notification"
              >
                {testNotificationMutation.isPending ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Bell className="h-4 w-4 mr-2" />
                )}
                Send Test
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => window.history.back()}
            data-testid="button-cancel"
          >
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={updateSettingsMutation.isPending}
            data-testid="button-save-settings"
          >
            {updateSettingsMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            )}
            Save Changes
          </Button>
        </div>
      </form>
    </div>
  );
}
