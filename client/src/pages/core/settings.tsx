import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { 
  Settings, 
  ArrowLeft,
  Clock,
  DollarSign,
  MapPin,
  Bell,
  Shield,
  Database
} from "lucide-react";
import type { CoreSetting } from "@shared/schema";

export default function CoreSettings() {
  const { data: settings, isLoading } = useQuery<CoreSetting[]>({
    queryKey: ["/api/core/settings"],
  });

  const settingsSections = [
    {
      title: "Time Tracking",
      icon: Clock,
      description: "Configure time tracking rules and thresholds",
      settings: [
        { key: "overtime_threshold", label: "Weekly Overtime Threshold (hours)", type: "number", default: "38" },
        { key: "overtime_multiplier", label: "Overtime Multiplier", type: "number", default: "1.5" },
        { key: "require_gps", label: "Require GPS for Clock In/Out", type: "boolean", default: true },
      ],
    },
    {
      title: "Pay Rates",
      icon: DollarSign,
      description: "Default pay rate settings",
      settings: [
        { key: "default_hourly_rate", label: "Default Hourly Rate", type: "currency", default: "35" },
        { key: "mileage_rate", label: "Mileage Reimbursement Rate (per km)", type: "currency", default: "0.85" },
      ],
    },
    {
      title: "Geofencing",
      icon: MapPin,
      description: "Location-based rules for job sites",
      settings: [
        { key: "geofence_enabled", label: "Enable Geofencing", type: "boolean", default: false },
        { key: "geofence_radius", label: "Geofence Radius (meters)", type: "number", default: "100" },
      ],
    },
    {
      title: "Notifications",
      icon: Bell,
      description: "Alert and notification preferences",
      settings: [
        { key: "notify_overtime", label: "Notify on Overtime", type: "boolean", default: true },
        { key: "notify_missed_clockout", label: "Notify on Missed Clock Out", type: "boolean", default: true },
      ],
    },
  ];

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/core/dashboard">
            <Button variant="ghost" size="icon" data-testid="button-back">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold" data-testid="text-page-title">Core Settings</h1>
            <p className="text-muted-foreground">Configure the Core system</p>
          </div>
        </div>
        <Button data-testid="button-save-settings">
          Save Changes
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-48 w-full" />
        </div>
      ) : (
        <div className="grid gap-6">
          {settingsSections.map((section) => (
            <Card key={section.title} data-testid={`card-settings-${section.title.toLowerCase().replace(" ", "-")}`}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <section.icon className="h-5 w-5" />
                  {section.title}
                </CardTitle>
                <CardDescription>{section.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {section.settings.map((setting) => (
                  <div key={setting.key} className="flex items-center justify-between">
                    <Label htmlFor={setting.key} className="flex-1">
                      {setting.label}
                    </Label>
                    <div className="w-48">
                      {setting.type === "boolean" ? (
                        <Switch 
                          id={setting.key}
                          defaultChecked={setting.default as boolean}
                          data-testid={`switch-${setting.key}`}
                        />
                      ) : setting.type === "currency" ? (
                        <div className="relative">
                          <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            id={setting.key}
                            type="number"
                            defaultValue={setting.default as string}
                            className="pl-8"
                            data-testid={`input-${setting.key}`}
                          />
                        </div>
                      ) : (
                        <Input
                          id={setting.key}
                          type="number"
                          defaultValue={setting.default as string}
                          data-testid={`input-${setting.key}`}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}

          <Card className="border-dashed" data-testid="card-system-info">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-5 w-5" />
                System Information
              </CardTitle>
              <CardDescription>Core system database and status</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="p-3 rounded-lg bg-muted/50">
                  <div className="text-muted-foreground mb-1">Database Prefix</div>
                  <div className="font-mono font-medium">core_*</div>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <div className="text-muted-foreground mb-1">System Status</div>
                  <Badge variant="default" className="bg-green-500">Active</Badge>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <div className="text-muted-foreground mb-1">Legacy Isolation</div>
                  <Badge variant="outline" className="gap-1">
                    <Shield className="h-3 w-3" />
                    Enabled
                  </Badge>
                </div>
                <div className="p-3 rounded-lg bg-muted/50">
                  <div className="text-muted-foreground mb-1">Settings Count</div>
                  <div className="font-medium">{settings?.length ?? 0}</div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
