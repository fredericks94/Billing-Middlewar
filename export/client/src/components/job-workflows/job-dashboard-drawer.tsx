import { useMemo } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { useQuery } from "@tanstack/react-query";
import { 
  X, 
  LayoutDashboard,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Clock,
  Receipt,
  FileText,
  Calendar,
  Wallet,
  CreditCard,
  CircleDollarSign,
  Users,
  Package,
  AlertTriangle,
  CheckCircle2
} from "lucide-react";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from "recharts";
import type { JobBudget, TimeEntry } from "@shared/schema";

interface JobDashboardDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: number;
  jobtreadId?: string;
  jobName: string;
}

interface VendorBill {
  id: number;
  vendorName: string;
  total: number;
  status: string;
  category?: string;
}

interface JobDetails {
  id: number;
  jobtreadId: string;
  name: string;
  status: string;
  createdAt: string;
  contractValue?: number;
  approvedPrice?: number;
  amountInvoiced?: number;
  amountCollected?: number;
}

interface ChangeOrder {
  id: number;
  amount: number;
  status: string;
}

function formatCurrency(value: number | null | undefined): string {
  if (value == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", { style: "currency", currency: "AUD" }).format(value);
}

function formatCurrencyCompact(value: number | null | undefined): string {
  if (value == null) return "$0";
  if (Math.abs(value) >= 1000000) {
    return new Intl.NumberFormat("en-AU", { 
      style: "currency", 
      currency: "AUD",
      notation: "compact",
      maximumFractionDigits: 1
    }).format(value);
  }
  return new Intl.NumberFormat("en-AU", { 
    style: "currency", 
    currency: "AUD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(value);
}

function daysSinceDate(dateString: string | null | undefined): number {
  if (!dateString) return 0;
  const startDate = new Date(dateString);
  const today = new Date();
  const diffTime = Math.abs(today.getTime() - startDate.getTime());
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

const COST_COLORS = {
  labor: "hsl(160, 84%, 39%)",
  materials: "hsl(168, 60%, 40%)",
  subcontractor: "hsl(37, 79%, 57%)",
  overhead: "hsl(220, 14%, 50%)",
};

export function JobDashboardDrawer({ open, onOpenChange, jobId, jobtreadId, jobName }: JobDashboardDrawerProps) {
  const jobIdStr = String(jobId);
  const jobtreadIdStr = jobtreadId || jobIdStr;

  const { data: jobDetails, isLoading: jobLoading } = useQuery<JobDetails>({
    queryKey: ["/api/jobtread/jobs", jobtreadIdStr],
    queryFn: async () => {
      const res = await fetch(`/api/jobtread/jobs/${encodeURIComponent(jobtreadIdStr)}`);
      if (!res.ok) return null;
      return res.json();
    },
    enabled: open && !!jobtreadIdStr,
  });

  const { data: budgets = [], isLoading: budgetLoading } = useQuery<JobBudget[]>({
    queryKey: ["/api/job-budgets/job", jobtreadIdStr],
    queryFn: async () => {
      const res = await fetch(`/api/job-budgets/job/${encodeURIComponent(jobtreadIdStr)}`);
      if (!res.ok) return [];
      const data = await res.json();
      return data ? [data] : [];
    },
    enabled: open && !!jobtreadIdStr,
  });

  const { data: timeEntries = [], isLoading: timeLoading } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries", { jobId: jobIdStr }],
    queryFn: async () => {
      const res = await fetch(`/api/time-entries?jobId=${encodeURIComponent(jobIdStr)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: open,
  });

  const { data: vendorBills = [], isLoading: billsLoading } = useQuery<VendorBill[]>({
    queryKey: ["/api/emails", "job", jobtreadIdStr],
    queryFn: async () => {
      const res = await fetch(`/api/emails?jobId=${encodeURIComponent(jobtreadIdStr)}`);
      if (!res.ok) return [];
      const emails = await res.json();
      return emails.map((e: any) => ({
        id: e.id,
        vendorName: e.vendorName || "Unknown Vendor",
        total: e.total || 0,
        status: e.status || "pending",
        category: "Materials"
      }));
    },
    enabled: open && !!jobtreadIdStr,
  });

  const { data: changeOrders = [], isLoading: changeOrdersLoading } = useQuery<ChangeOrder[]>({
    queryKey: ["/api/change-orders/job", jobtreadIdStr],
    queryFn: async () => {
      const res = await fetch(`/api/change-orders/job/${encodeURIComponent(jobtreadIdStr)}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: open && !!jobtreadIdStr,
  });

  const isLoading = jobLoading || budgetLoading || timeLoading || billsLoading || changeOrdersLoading;
  const budget = budgets?.[0] ?? null;

  const metrics = useMemo(() => {
    const contractValue = jobDetails?.approvedPrice ?? jobDetails?.contractValue ?? 0;
    const laborBudget = budget?.laborBudget ?? 0;
    const materialsBudget = budget?.materialsBudget ?? 0;
    const overheadBudget = budget?.overheadBudget ?? 0;
    const totalBudget = budget?.totalBudget ?? (laborBudget + materialsBudget + overheadBudget);

    const laborActual = timeEntries.reduce((sum, te) => {
      const hours = te.totalHours ?? 0;
      return sum + hours * 75;
    }, 0);

    const materialsCost = vendorBills
      .filter(b => (b.category?.toLowerCase() || "").includes("material"))
      .reduce((sum, b) => sum + (b.total || 0), 0);
    
    const subcontractorCost = vendorBills
      .filter(b => (b.category?.toLowerCase() || "").includes("subcontract"))
      .reduce((sum, b) => sum + (b.total || 0), 0);
    
    const otherBillsCost = vendorBills
      .filter(b => {
        const cat = (b.category?.toLowerCase() || "");
        return !cat.includes("material") && !cat.includes("subcontract");
      })
      .reduce((sum, b) => sum + (b.total || 0), 0);

    const overheadActual = otherBillsCost;
    const totalCosts = laborActual + materialsCost + subcontractorCost + overheadActual;
    const grossProfit = contractValue - totalCosts;
    const profitMargin = contractValue > 0 ? (grossProfit / contractValue) * 100 : 0;

    const amountInvoiced = jobDetails?.amountInvoiced ?? (contractValue * 0.6);
    const amountCollected = jobDetails?.amountCollected ?? (amountInvoiced * 0.8);
    const outstandingBalance = amountInvoiced - amountCollected;

    const totalLaborHours = timeEntries.reduce((sum, te) => sum + (te.totalHours ?? 0), 0);
    const numVendorBills = vendorBills.length;
    const numChangeOrders = changeOrders.length;
    const daysSinceStart = daysSinceDate(jobDetails?.createdAt);

    const budgetUsedPercent = totalBudget > 0 ? (totalCosts / totalBudget) * 100 : 0;
    const budgetVariance = totalBudget - totalCosts;

    const billedPercent = contractValue > 0 ? (amountInvoiced / contractValue) * 100 : 0;
    const collectionRate = amountInvoiced > 0 ? (amountCollected / amountInvoiced) * 100 : 0;

    const costBreakdown = [
      { name: "Labor", value: laborActual, color: COST_COLORS.labor },
      { name: "Materials", value: materialsCost, color: COST_COLORS.materials },
      { name: "Subcontractor", value: subcontractorCost, color: COST_COLORS.subcontractor },
      { name: "Overhead", value: overheadActual, color: COST_COLORS.overhead },
    ].filter(item => item.value > 0);

    return {
      contractValue,
      totalCosts,
      grossProfit,
      profitMargin,
      amountInvoiced,
      amountCollected,
      outstandingBalance,
      laborActual,
      materialsCost,
      subcontractorCost,
      overheadActual,
      totalBudget,
      budgetUsedPercent,
      budgetVariance,
      billedPercent,
      collectionRate,
      totalLaborHours,
      numVendorBills,
      numChangeOrders,
      daysSinceStart,
      costBreakdown,
    };
  }, [jobDetails, budget, timeEntries, vendorBills, changeOrders]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-4xl p-0 flex flex-col">
        <SheetHeader className="p-6 pb-4 border-b shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <LayoutDashboard className="h-5 w-5 text-primary" />
              </div>
              <div>
                <SheetTitle data-testid="drawer-title-dashboard">Job Dashboard</SheetTitle>
                <SheetDescription className="mt-0.5">{jobName}</SheetDescription>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => onOpenChange(false)}
              data-testid="button-close-dashboard"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1">
          <div className="p-6 space-y-6">
            {isLoading ? (
              <DashboardSkeleton />
            ) : (
              <>
                <section>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-primary mb-4">
                    Financial Overview
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <MetricCard
                      label="Contract Value"
                      value={formatCurrencyCompact(metrics.contractValue)}
                      icon={DollarSign}
                      testId="metric-contract-value"
                    />
                    <MetricCard
                      label="Total Costs"
                      value={formatCurrencyCompact(metrics.totalCosts)}
                      icon={Receipt}
                      testId="metric-total-costs"
                    />
                    <MetricCard
                      label="Gross Profit"
                      value={formatCurrencyCompact(metrics.grossProfit)}
                      icon={metrics.grossProfit >= 0 ? TrendingUp : TrendingDown}
                      valueClassName={metrics.grossProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}
                      testId="metric-gross-profit"
                    />
                    <MetricCard
                      label="Profit Margin"
                      value={`${metrics.profitMargin.toFixed(1)}%`}
                      icon={CircleDollarSign}
                      valueClassName={metrics.profitMargin >= 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}
                      testId="metric-profit-margin"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-4 mt-4">
                    <MetricCard
                      label="Amount Invoiced"
                      value={formatCurrencyCompact(metrics.amountInvoiced)}
                      icon={FileText}
                      testId="metric-invoiced"
                    />
                    <MetricCard
                      label="Amount Collected"
                      value={formatCurrencyCompact(metrics.amountCollected)}
                      icon={Wallet}
                      testId="metric-collected"
                    />
                    <MetricCard
                      label="Outstanding Balance"
                      value={formatCurrencyCompact(metrics.outstandingBalance)}
                      icon={CreditCard}
                      valueClassName={metrics.outstandingBalance > 0 ? "text-amber-600 dark:text-amber-400" : "text-green-600 dark:text-green-400"}
                      testId="metric-outstanding"
                    />
                  </div>
                </section>

                <section className="grid md:grid-cols-2 gap-6">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Cost Breakdown</CardTitle>
                    </CardHeader>
                    <CardContent>
                      {metrics.costBreakdown.length > 0 ? (
                        <div className="space-y-4">
                          <div className="h-[180px]">
                            <ResponsiveContainer width="100%" height="100%">
                              <PieChart>
                                <Pie
                                  data={metrics.costBreakdown}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={50}
                                  outerRadius={70}
                                  paddingAngle={2}
                                  dataKey="value"
                                >
                                  {metrics.costBreakdown.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={entry.color} />
                                  ))}
                                </Pie>
                                <Tooltip
                                  formatter={(value: number) => formatCurrency(value)}
                                  contentStyle={{
                                    backgroundColor: "hsl(var(--card))",
                                    border: "1px solid hsl(var(--border))",
                                    borderRadius: "var(--radius)",
                                  }}
                                />
                                <Legend />
                              </PieChart>
                            </ResponsiveContainer>
                          </div>
                          <div className="space-y-2">
                            {metrics.costBreakdown.map((item) => {
                              const percent = metrics.totalCosts > 0 
                                ? (item.value / metrics.totalCosts) * 100 
                                : 0;
                              return (
                                <div key={item.name} className="space-y-1">
                                  <div className="flex items-center justify-between text-sm">
                                    <div className="flex items-center gap-2">
                                      <div 
                                        className="h-3 w-3 rounded-sm" 
                                        style={{ backgroundColor: item.color }}
                                      />
                                      <span>{item.name}</span>
                                    </div>
                                    <span className="text-muted-foreground">
                                      {formatCurrency(item.value)} ({percent.toFixed(0)}%)
                                    </span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center py-8 text-center">
                          <Receipt className="h-8 w-8 text-muted-foreground/50 mb-2" />
                          <p className="text-sm text-muted-foreground">No cost data available</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Budget vs Actual</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-6">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span>Budget Used</span>
                          <span className="font-medium">
                            {formatCurrency(metrics.totalCosts)} / {formatCurrency(metrics.totalBudget)}
                          </span>
                        </div>
                        <Progress 
                          value={Math.min(metrics.budgetUsedPercent, 100)} 
                          className={`h-3 ${metrics.budgetUsedPercent > 100 ? "[&>div]:bg-red-500" : metrics.budgetUsedPercent > 80 ? "[&>div]:bg-amber-500" : ""}`}
                          data-testid="progress-budget"
                        />
                        <p className="text-xs text-muted-foreground text-right">
                          {metrics.budgetUsedPercent.toFixed(1)}% used
                        </p>
                      </div>

                      <div className="flex items-center gap-3 p-3 rounded-md bg-muted/50">
                        {metrics.budgetVariance >= 0 ? (
                          <>
                            <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                            <div>
                              <p className="text-sm font-medium text-green-600 dark:text-green-400">
                                Under Budget
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {formatCurrency(metrics.budgetVariance)} remaining
                              </p>
                            </div>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="h-5 w-5 text-red-600 dark:text-red-400" />
                            <div>
                              <p className="text-sm font-medium text-red-600 dark:text-red-400">
                                Over Budget
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {formatCurrency(Math.abs(metrics.budgetVariance))} over
                              </p>
                            </div>
                          </>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </section>

                <section>
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium">Billing Status</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span>Billed vs Contract</span>
                            <span className="font-medium">{metrics.billedPercent.toFixed(0)}%</span>
                          </div>
                          <Progress 
                            value={Math.min(metrics.billedPercent, 100)} 
                            className={`h-2 ${metrics.billedPercent > 100 ? "[&>div]:bg-amber-500" : ""}`}
                            data-testid="progress-billed"
                          />
                          <p className="text-xs text-muted-foreground">
                            {formatCurrency(metrics.amountInvoiced)} of {formatCurrency(metrics.contractValue)}
                          </p>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span>WIP Status</span>
                            <Badge 
                              variant={metrics.billedPercent > 100 ? "destructive" : metrics.billedPercent < 90 ? "secondary" : "default"}
                              data-testid="badge-wip-status"
                            >
                              {metrics.billedPercent > 100 ? "Over-billed" : metrics.billedPercent < 50 ? "Under-billed" : "On Track"}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Work in progress indicator
                          </p>
                        </div>

                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-sm">
                            <span>Collection Rate</span>
                            <span className={`font-medium ${metrics.collectionRate >= 80 ? "text-green-600 dark:text-green-400" : "text-amber-600 dark:text-amber-400"}`}>
                              {metrics.collectionRate.toFixed(0)}%
                            </span>
                          </div>
                          <Progress 
                            value={metrics.collectionRate} 
                            className={`h-2 ${metrics.collectionRate < 50 ? "[&>div]:bg-red-500" : metrics.collectionRate < 80 ? "[&>div]:bg-amber-500" : ""}`}
                            data-testid="progress-collection"
                          />
                          <p className="text-xs text-muted-foreground">
                            {formatCurrency(metrics.amountCollected)} collected
                          </p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </section>

                <section>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-primary mb-4">
                    Quick Stats
                  </h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-2xl font-bold" data-testid="stat-labor-hours">
                            {metrics.totalLaborHours.toFixed(1)}
                          </p>
                          <p className="text-xs text-muted-foreground">Labor Hours</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center">
                          <Package className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-2xl font-bold" data-testid="stat-vendor-bills">
                            {metrics.numVendorBills}
                          </p>
                          <p className="text-xs text-muted-foreground">Vendor Bills</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-2xl font-bold" data-testid="stat-change-orders">
                            {metrics.numChangeOrders}
                          </p>
                          <p className="text-xs text-muted-foreground">Change Orders</p>
                        </div>
                      </div>
                    </Card>

                    <Card className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="h-9 w-9 rounded-md bg-muted flex items-center justify-center">
                          <Calendar className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-2xl font-bold" data-testid="stat-days-since-start">
                            {metrics.daysSinceStart}
                          </p>
                          <p className="text-xs text-muted-foreground">Days Active</p>
                        </div>
                      </div>
                    </Card>
                  </div>
                </section>
              </>
            )}
          </div>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}

interface MetricCardProps {
  label: string;
  value: string;
  icon: React.ElementType;
  valueClassName?: string;
  testId: string;
}

function MetricCard({ label, value, icon: Icon, valueClassName, testId }: MetricCardProps) {
  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className={`text-xl font-bold ${valueClassName || ""}`} data-testid={testId}>
            {value}
          </p>
        </div>
        <div className="h-8 w-8 rounded-md bg-muted flex items-center justify-center shrink-0">
          <Icon className="h-4 w-4 text-muted-foreground" />
        </div>
      </div>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <section>
        <Skeleton className="h-4 w-40 mb-4" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="p-4">
              <div className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-7 w-20" />
              </div>
            </Card>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-4 mt-4">
          {[...Array(3)].map((_, i) => (
            <Card key={i} className="p-4">
              <div className="space-y-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-7 w-20" />
              </div>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <Skeleton className="h-4 w-32" />
          </CardHeader>
          <CardContent>
            <Skeleton className="h-[180px] w-full rounded-md" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <Skeleton className="h-4 w-32" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-16 w-full rounded-md" />
          </CardContent>
        </Card>
      </section>

      <section>
        <Skeleton className="h-4 w-32 mb-4" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <Card key={i} className="p-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-md" />
                <div className="space-y-1">
                  <Skeleton className="h-6 w-12" />
                  <Skeleton className="h-3 w-16" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}
