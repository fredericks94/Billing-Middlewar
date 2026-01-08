import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Bell, Clock, FileText, ClipboardCheck, AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import type { ProcessedEmail, DailyLog } from "@shared/schema";

interface NotificationItem {
  id: string;
  type: "invoice" | "timesheet" | "dailylog" | "approval";
  title: string;
  description: string;
  timestamp: Date;
  status: "pending" | "urgent" | "info";
  icon: typeof Bell;
}

export default function NotificationsPage() {
  const { data: pendingInvoices, isLoading: loadingInvoices } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=pending"],
  });

  const { data: pendingLogs, isLoading: loadingLogs } = useQuery<DailyLog[]>({
    queryKey: ["/api/daily-logs"],
  });

  const isLoading = loadingInvoices || loadingLogs;

  const notifications: NotificationItem[] = [];

  if (pendingInvoices) {
    pendingInvoices.slice(0, 5).forEach((invoice) => {
      notifications.push({
        id: `invoice-${invoice.id}`,
        type: "invoice",
        title: `Invoice from ${invoice.vendorName || "Unknown Vendor"}`,
        description: invoice.invoiceNumber 
          ? `Invoice #${invoice.invoiceNumber} - $${invoice.total?.toFixed(2) || "0.00"}`
          : `$${invoice.total?.toFixed(2) || "0.00"} pending review`,
        timestamp: new Date(invoice.receivedAt),
        status: "pending",
        icon: FileText,
      });
    });
  }

  if (pendingLogs) {
    const drafts = pendingLogs.filter(l => l.status === "draft");
    if (drafts.length > 0) {
      notifications.push({
        id: "dailylogs-draft",
        type: "dailylog",
        title: `${drafts.length} Daily Log${drafts.length > 1 ? "s" : ""} in Draft`,
        description: "Complete and submit your daily logs",
        timestamp: new Date(),
        status: "info",
        icon: ClipboardCheck,
      });
    }
  }

  notifications.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  const getStatusColor = (status: NotificationItem["status"]) => {
    switch (status) {
      case "urgent": return "destructive";
      case "pending": return "secondary";
      case "info": return "outline";
      default: return "secondary";
    }
  };

  const getStatusIcon = (status: NotificationItem["status"]) => {
    switch (status) {
      case "urgent": return AlertTriangle;
      case "pending": return Clock;
      case "info": return CheckCircle2;
      default: return Bell;
    }
  };

  if (isLoading) {
    return (
      <div className="p-4 space-y-4">
        <div className="space-y-1 mb-6">
          <h1 className="text-2xl font-semibold tracking-tight">Notifications</h1>
          <p className="text-muted-foreground">Items requiring your attention</p>
        </div>
        {[1, 2, 3].map((i) => (
          <Card key={i}>
            <CardContent className="p-4">
              <div className="flex gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="space-y-1 mb-6">
        <h1 className="text-2xl font-semibold tracking-tight" data-testid="heading-notifications">
          Notifications
        </h1>
        <p className="text-muted-foreground">
          Items requiring your attention
        </p>
      </div>

      {notifications.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <div className="flex flex-col items-center gap-3">
              <div className="p-3 rounded-full bg-muted">
                <CheckCircle2 className="h-8 w-8 text-muted-foreground" />
              </div>
              <div>
                <h3 className="font-medium">All caught up!</h3>
                <p className="text-sm text-muted-foreground">
                  No pending items require your attention
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => {
            const Icon = notification.icon;
            const StatusIcon = getStatusIcon(notification.status);
            
            return (
              <Card 
                key={notification.id} 
                className="hover-elevate cursor-pointer"
                data-testid={`notification-${notification.id}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-full bg-primary/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <h3 className="font-medium truncate" data-testid={`notification-title-${notification.id}`}>
                          {notification.title}
                        </h3>
                        <Badge variant={getStatusColor(notification.status)} className="shrink-0">
                          <StatusIcon className="h-3 w-3 mr-1" />
                          {notification.status}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {notification.description}
                      </p>
                      <p className="text-xs text-muted-foreground mt-2">
                        {formatDistanceToNow(notification.timestamp, { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {pendingInvoices && pendingInvoices.length > 5 && (
        <p className="text-sm text-muted-foreground text-center">
          +{pendingInvoices.length - 5} more invoices pending review
        </p>
      )}
    </div>
  );
}
