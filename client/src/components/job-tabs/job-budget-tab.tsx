import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { Plus, DollarSign, TrendingUp, TrendingDown, Wallet } from "lucide-react";
import type { JobtreadJob, JobBudget } from "@shared/schema";
import { BudgetDrawer } from "@/components/job-workflows/budget-drawer";

interface JobBudgetTabProps {
  jobId: string;
  job: JobtreadJob;
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

export default function JobBudgetTab({ jobId, job }: JobBudgetTabProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  
  const { data: budgets, isLoading } = useQuery<JobBudget[]>({
    queryKey: ["/api/budgets", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/budgets?jobId=${jobId}`);
      if (!res.ok) return [];
      return res.json();
    },
  });

  const budget = budgets?.[0];

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="grid grid-cols-3 gap-4">
            <div className="h-24 bg-muted rounded"></div>
            <div className="h-24 bg-muted rounded"></div>
            <div className="h-24 bg-muted rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">Budget</h2>
        {!budget && (
          <Button className="neon-glow" onClick={() => setDrawerOpen(true)} data-testid="button-create-budget">
            <Plus className="h-4 w-4 mr-2" />
            Create Budget
          </Button>
        )}
      </div>

      {!budget ? (
        <Card className="premium-card">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
              <DollarSign className="h-12 w-12 text-primary" />
            </div>
            <h3 className="text-lg font-medium mb-2">No Budget Set</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Create a budget to track labor, materials, and overhead costs for this job.
            </p>
            <Button className="neon-glow" onClick={() => setDrawerOpen(true)} data-testid="button-setup-budget">
              <Wallet className="h-4 w-4 mr-2" />
              Set Up Budget
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="premium-card">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Total Budget</p>
                    <p className="text-2xl font-bold mt-1">{formatCurrency(budget.totalBudget)}</p>
                  </div>
                  <div className="p-2.5 bg-primary/10 dark:bg-primary/20 rounded-lg shrink-0">
                    <DollarSign className="h-5 w-5 text-primary" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="premium-card">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Spent</p>
                    <p className="text-2xl font-bold text-orange-600 dark:text-orange-400 mt-1">
                      {formatCurrency(0)}
                    </p>
                  </div>
                  <div className="p-2.5 bg-orange-500/10 dark:bg-orange-500/20 rounded-lg shrink-0">
                    <TrendingDown className="h-5 w-5 text-orange-600 dark:text-orange-400" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="premium-card">
              <CardContent className="p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Remaining</p>
                    <p className="text-2xl font-bold text-green-600 dark:text-green-400 mt-1">
                      {formatCurrency(budget.totalBudget || 0)}
                    </p>
                  </div>
                  <div className="p-2.5 bg-green-500/10 dark:bg-green-500/20 rounded-lg shrink-0">
                    <TrendingUp className="h-5 w-5 text-green-600 dark:text-green-400" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="premium-card">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center justify-between gap-4">
                Budget Status
                <Badge variant={budget.status === "locked" ? "default" : "outline"} className={budget.status === "locked" ? "neon-glow-sm" : ""}>
                  {budget.status || "Draft"}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Labor Budget</span>
                  <span className="font-medium tabular-nums">{formatCurrency(budget.laborBudget || 0)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Materials Budget</span>
                  <span className="font-medium tabular-nums">{formatCurrency(budget.materialsBudget || 0)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Overhead</span>
                  <span className="font-medium tabular-nums">{formatCurrency(budget.overheadBudget || 0)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Contingency</span>
                  <span className="font-medium tabular-nums">{formatCurrency(budget.contingencyBudget || 0)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </>
      )}

      <BudgetDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        jobId={jobId}
        jobName={job.name}
      />
    </div>
  );
}
