import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { 
  Users, 
  Clock, 
  Receipt, 
  Settings, 
  Sparkles,
  TrendingUp,
  AlertCircle,
  CheckCircle2
} from "lucide-react";

export default function CoreDashboard() {
  const { data: employees, isLoading: employeesLoading } = useQuery<any[]>({
    queryKey: ["/api/core/employees"],
  });

  const { data: timeEntries, isLoading: timeEntriesLoading } = useQuery<any[]>({
    queryKey: ["/api/core/time-entries"],
  });

  const { data: receipts, isLoading: receiptsLoading } = useQuery<any[]>({
    queryKey: ["/api/core/receipts"],
  });

  const stats = [
    {
      title: "Employees",
      value: employees?.length ?? 0,
      icon: Users,
      href: "/core/employees",
      color: "text-blue-500",
    },
    {
      title: "Time Entries",
      value: timeEntries?.length ?? 0,
      icon: Clock,
      href: "/core/time-clock",
      color: "text-green-500",
    },
    {
      title: "Receipts",
      value: receipts?.length ?? 0,
      icon: Receipt,
      href: "/core/receipts",
      color: "text-amber-500",
    },
  ];

  const pendingReceipts = receipts?.filter(r => r.reviewStatus === "pending")?.length ?? 0;
  const clockedInEmployees = timeEntries?.filter(t => !t.clockOut)?.length ?? 0;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary/10">
            <Sparkles className="h-6 w-6 text-primary" />
          </div>
          <div>
            <h1 className="text-2xl font-bold" data-testid="text-core-title">Core Dashboard</h1>
            <p className="text-muted-foreground">New parallel system - Admin only</p>
          </div>
        </div>
        <Badge variant="secondary" className="gap-1">
          <Sparkles className="h-3 w-3" />
          Beta
        </Badge>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {stats.map((stat) => (
          <Link key={stat.title} href={stat.href}>
            <Card className="hover-elevate cursor-pointer" data-testid={`card-stat-${stat.title.toLowerCase()}`}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <stat.icon className={`h-4 w-4 ${stat.color}`} />
              </CardHeader>
              <CardContent>
                {(employeesLoading || timeEntriesLoading || receiptsLoading) ? (
                  <Skeleton className="h-8 w-16" />
                ) : (
                  <div className="text-2xl font-bold">{stat.value}</div>
                )}
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card data-testid="card-quick-actions">
          <CardHeader>
            <CardTitle className="text-lg">Quick Actions</CardTitle>
            <CardDescription>Common tasks for Core system</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Link href="/core/employees">
              <Button variant="outline" className="w-full justify-start gap-2">
                <Users className="h-4 w-4" />
                Manage Employees
              </Button>
            </Link>
            <Link href="/core/time-clock">
              <Button variant="outline" className="w-full justify-start gap-2">
                <Clock className="h-4 w-4" />
                View Time Clock
              </Button>
            </Link>
            <Link href="/core/receipts">
              <Button variant="outline" className="w-full justify-start gap-2">
                <Receipt className="h-4 w-4" />
                Review Receipts
              </Button>
            </Link>
            <Link href="/core/settings">
              <Button variant="outline" className="w-full justify-start gap-2">
                <Settings className="h-4 w-4" />
                Core Settings
              </Button>
            </Link>
          </CardContent>
        </Card>

        <Card data-testid="card-status">
          <CardHeader>
            <CardTitle className="text-lg">Status Overview</CardTitle>
            <CardDescription>Current system status</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-green-500" />
                <span className="text-sm">Clocked In Now</span>
              </div>
              <Badge variant="secondary">{clockedInEmployees}</Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2">
                {pendingReceipts > 0 ? (
                  <AlertCircle className="h-4 w-4 text-amber-500" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-green-500" />
                )}
                <span className="text-sm">Pending Receipts</span>
              </div>
              <Badge variant={pendingReceipts > 0 ? "secondary" : "outline"}>
                {pendingReceipts}
              </Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-blue-500" />
                <span className="text-sm">System Status</span>
              </div>
              <Badge variant="default" className="bg-green-500">Active</Badge>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="border-dashed" data-testid="card-info">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="p-2 rounded-lg bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div className="space-y-1">
              <h3 className="font-semibold">About Core System</h3>
              <p className="text-sm text-muted-foreground">
                Core is a new parallel system being built alongside the legacy application. 
                It uses separate database tables (core_*) and won't affect existing data. 
                This allows for clean architecture while preserving all legacy functionality.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
