import { useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  ArrowLeft,
  Star,
  MapPin,
  Building2,
  Clock,
  FileText,
  DollarSign,
  Calendar,
  User,
  RefreshCw
} from "lucide-react";
import type { JobtreadJob, FavoriteJob, TimeEntry, Employee, ProcessedEmail } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

function getStatusBadgeVariant(status: string | null): "default" | "secondary" | "outline" {
  if (!status) return "outline";
  const s = status.toLowerCase();
  if (s === "active" || s === "in progress") return "default";
  if (s === "completed" || s === "closed") return "secondary";
  return "outline";
}

function getTimeEntryStatusVariant(status: string): "default" | "secondary" | "destructive" | "outline" {
  switch (status) {
    case "approved":
      return "default";
    case "rejected":
      return "destructive";
    case "pending":
    default:
      return "outline";
  }
}

function getInvoiceStatusVariant(status: string | null): "default" | "secondary" | "destructive" | "outline" {
  if (!status) return "outline";
  const s = status.toLowerCase();
  if (s === "approved") return "default";
  if (s === "pending" || s === "draft") return "outline";
  if (s === "rejected") return "destructive";
  return "secondary";
}

function formatTimeDisplay(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleTimeString("en-AU", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function formatDateDisplay(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
}

export default function JobDetailsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const params = useParams<{ jobtreadId: string }>();
  const jobtreadId = params.jobtreadId;

  const { data: jobs, isLoading: jobsLoading } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const { data: favorites, isLoading: favoritesLoading } = useQuery<FavoriteJob[]>({
    queryKey: ["/api/jobs/favorites"],
    enabled: !!user,
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const { data: allTimeEntries, isLoading: timeEntriesLoading } = useQuery<TimeEntry[]>({
    queryKey: ["/api/time-entries"],
  });

  const { data: allEmails, isLoading: emailsLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails"],
  });

  const job = useMemo(() => {
    if (!jobs || !jobtreadId) return null;
    return jobs.find(j => j.jobtreadId === jobtreadId) || null;
  }, [jobs, jobtreadId]);

  const isFavorite = useMemo(() => {
    if (!favorites || !jobtreadId) return false;
    return favorites.some(f => f.jobId === jobtreadId);
  }, [favorites, jobtreadId]);

  const linkedInvoices = useMemo(() => {
    if (!allEmails || !jobtreadId) return [];
    return allEmails.filter(email => email.jobtreadJobId === jobtreadId);
  }, [allEmails, jobtreadId]);

  const jobTimeEntries = useMemo(() => {
    if (!allTimeEntries || !jobtreadId) return [];
    return allTimeEntries.filter(entry => 
      entry.jobId === jobtreadId && entry.clockOut
    );
  }, [allTimeEntries, jobtreadId]);

  const employeeMap = useMemo(() => {
    if (!employees) return new Map<number, Employee>();
    return new Map(employees.map((e) => [e.id, e]));
  }, [employees]);

  const getEmployeeName = (employeeId: number): string => {
    const employee = employeeMap.get(employeeId);
    if (!employee) return `Employee #${employeeId}`;
    return `${employee.firstName} ${employee.lastName}`;
  };

  const getHourlyRate = (employeeId: number): number => {
    const employee = employeeMap.get(employeeId);
    return employee?.hourlyRate || 0;
  };

  const costSummary = useMemo(() => {
    const laborCost = jobTimeEntries.reduce((sum, entry) => {
      const hours = entry.totalHours || 0;
      const rate = getHourlyRate(entry.employeeId);
      return sum + (hours * rate);
    }, 0);

    const materialCost = linkedInvoices
      .filter(inv => inv.status === "approved")
      .reduce((sum, inv) => sum + (inv.total || 0), 0);

    return {
      laborCost,
      materialCost,
      totalCost: laborCost + materialCost,
    };
  }, [jobTimeEntries, linkedInvoices, employeeMap]);

  const addFavoriteMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await apiRequest("POST", `/api/jobs/${encodeURIComponent(jobId)}/favorite`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs/favorites"] });
      toast({
        title: "Added to Favorites",
        description: "Job has been added to your favorites.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add favorite.",
        variant: "destructive",
      });
    },
  });

  const removeFavoriteMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await apiRequest("DELETE", `/api/jobs/${encodeURIComponent(jobId)}/favorite`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs/favorites"] });
      toast({
        title: "Removed from Favorites",
        description: "Job has been removed from your favorites.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove favorite.",
        variant: "destructive",
      });
    },
  });

  const toggleFavorite = () => {
    if (!jobtreadId) return;
    if (isFavorite) {
      removeFavoriteMutation.mutate(jobtreadId);
    } else {
      addFavoriteMutation.mutate(jobtreadId);
    }
  };

  const isLoading = jobsLoading || favoritesLoading;
  const isToggling = addFavoriteMutation.isPending || removeFavoriteMutation.isPending;

  if (isLoading) {
    return (
      <div className="p-6 max-w-7xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-9 w-9" />
          <Skeleton className="h-8 w-64" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <Skeleton className="h-48 w-full" />
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="flex flex-col items-center justify-center py-16 text-center">
          <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
            <Building2 className="h-8 w-8 text-muted-foreground" />
          </div>
          <h2 className="text-xl font-semibold mb-2" data-testid="text-not-found">
            Job Not Found
          </h2>
          <p className="text-muted-foreground max-w-md mb-4">
            The job you're looking for doesn't exist or may have been removed.
          </p>
          <Button asChild data-testid="button-back-to-jobs">
            <Link href="/jobs">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Jobs
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" asChild data-testid="button-back">
            <Link href="/jobs">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </Button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-semibold" data-testid="text-job-name">
                {job.name}
              </h1>
              {job.number && (
                <span className="text-muted-foreground" data-testid="text-job-number">
                  #{job.number}
                </span>
              )}
            </div>
            <p className="text-muted-foreground">Job Details</p>
          </div>
        </div>
        <Button
          variant={isFavorite ? "default" : "outline"}
          onClick={toggleFavorite}
          disabled={isToggling || !user}
          className={`toggle-elevate ${isFavorite ? 'toggle-elevated' : ''}`}
          data-testid="button-toggle-favorite"
        >
          <Star className={`h-4 w-4 mr-2 ${isFavorite ? 'fill-current' : ''}`} />
          {isFavorite ? "Favorited" : "Add to Favorites"}
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card className="card-lift">
            <CardHeader>
              <CardTitle className="jt-widget-header">Job Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Status</p>
                  {job.status ? (
                    <Badge 
                      variant={getStatusBadgeVariant(job.status)}
                      data-testid="badge-job-status"
                    >
                      {job.status}
                    </Badge>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Customer</p>
                  <div className="flex items-center gap-2">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span data-testid="text-customer-name">{job.customerName || "-"}</span>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Address</p>
                  <div className="flex items-center gap-2">
                    <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                    <span data-testid="text-job-address">{job.address || "-"}</span>
                  </div>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Last Synced</p>
                  <div className="flex items-center gap-2">
                    <RefreshCw className="h-4 w-4 text-muted-foreground" />
                    <span data-testid="text-last-synced">
                      {job.lastFetchedAt ? formatDateDisplay(job.lastFetchedAt) : "-"}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="card-lift">
            <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
              <CardTitle className="jt-widget-header pb-0">
                <span className="flex items-center gap-2">
                  <Clock className="h-4 w-4" />
                  Time Entries
                </span>
              </CardTitle>
              <Badge variant="outline" data-testid="badge-time-entries-count">
                {jobTimeEntries.length} entries
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              {timeEntriesLoading ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : jobTimeEntries.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center px-4">
                  <Clock className="h-8 w-8 text-muted-foreground mb-2" />
                  <p className="text-muted-foreground" data-testid="text-no-time-entries">
                    No time entries for this job
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Employee</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Clock In</TableHead>
                        <TableHead>Clock Out</TableHead>
                        <TableHead>Hours</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {jobTimeEntries.map((entry) => (
                        <TableRow key={entry.id} data-testid={`row-time-entry-${entry.id}`}>
                          <TableCell data-testid={`text-employee-name-${entry.id}`}>
                            {getEmployeeName(entry.employeeId)}
                          </TableCell>
                          <TableCell data-testid={`text-entry-date-${entry.id}`}>
                            {formatDateDisplay(entry.clockIn)}
                          </TableCell>
                          <TableCell data-testid={`text-clock-in-${entry.id}`}>
                            {formatTimeDisplay(entry.clockIn)}
                          </TableCell>
                          <TableCell data-testid={`text-clock-out-${entry.id}`}>
                            {formatTimeDisplay(entry.clockOut)}
                          </TableCell>
                          <TableCell data-testid={`text-total-hours-${entry.id}`}>
                            {entry.totalHours?.toFixed(2) || "-"} hrs
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant={getTimeEntryStatusVariant(entry.status)}
                              data-testid={`badge-entry-status-${entry.id}`}
                            >
                              {entry.status}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="card-lift">
            <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0">
              <CardTitle className="jt-widget-header pb-0">
                <span className="flex items-center gap-2">
                  <FileText className="h-4 w-4" />
                  Linked Invoices
                </span>
              </CardTitle>
              <Badge variant="outline" data-testid="badge-invoices-count">
                {linkedInvoices.length} invoices
              </Badge>
            </CardHeader>
            <CardContent className="p-0">
              {emailsLoading ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : linkedInvoices.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center px-4">
                  <FileText className="h-8 w-8 text-muted-foreground mb-2" />
                  <p className="text-muted-foreground" data-testid="text-no-invoices">
                    No invoices linked to this job
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice #</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Date</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {linkedInvoices.map((invoice) => (
                        <TableRow key={invoice.id} data-testid={`row-invoice-${invoice.id}`}>
                          <TableCell className="font-medium" data-testid={`text-invoice-number-${invoice.id}`}>
                            {invoice.invoiceNumber || "-"}
                          </TableCell>
                          <TableCell data-testid={`text-vendor-name-${invoice.id}`}>
                            {invoice.vendorName || "-"}
                          </TableCell>
                          <TableCell data-testid={`text-invoice-amount-${invoice.id}`}>
                            {formatCurrency(invoice.total)}
                          </TableCell>
                          <TableCell>
                            <Badge 
                              variant={getInvoiceStatusVariant(invoice.status)}
                              data-testid={`badge-invoice-status-${invoice.id}`}
                            >
                              {invoice.status || "pending"}
                            </Badge>
                          </TableCell>
                          <TableCell data-testid={`text-invoice-date-${invoice.id}`}>
                            {invoice.invoiceDate || "-"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="card-lift gradient-card-primary">
            <CardHeader>
              <CardTitle className="jt-widget-header">
                <span className="flex items-center gap-2">
                  <DollarSign className="h-4 w-4" />
                  Job Costs Summary
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center py-3 border-b">
                <span className="text-muted-foreground text-sm">Labor Cost</span>
                <span className="kpi-value text-lg" data-testid="text-labor-cost">
                  {formatCurrency(costSummary.laborCost)}
                </span>
              </div>
              <div className="flex justify-between items-center py-3 border-b">
                <span className="text-muted-foreground text-sm">Material Cost</span>
                <span className="kpi-value text-lg" data-testid="text-material-cost">
                  {formatCurrency(costSummary.materialCost)}
                </span>
              </div>
              <div className="flex justify-between items-center py-3 bg-muted/30 rounded-md px-3 -mx-3">
                <span className="font-semibold">Total Job Cost</span>
                <span className="kpi-value text-xl text-primary" data-testid="text-total-cost">
                  {formatCurrency(costSummary.totalCost)}
                </span>
              </div>
            </CardContent>
          </Card>

          <Card className="card-lift">
            <CardHeader>
              <CardTitle className="jt-widget-header">
                <span className="flex items-center gap-2">
                  <Calendar className="h-4 w-4" />
                  Quick Stats
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground text-sm">Time Entries</span>
                <span className="kpi-value" data-testid="text-stats-time-entries">
                  {jobTimeEntries.length}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground text-sm">Total Hours</span>
                <span className="kpi-value" data-testid="text-stats-total-hours">
                  {jobTimeEntries.reduce((sum, e) => sum + (e.totalHours || 0), 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 border-b border-border/50">
                <span className="text-muted-foreground text-sm">Invoices</span>
                <span className="kpi-value" data-testid="text-stats-invoices">
                  {linkedInvoices.length}
                </span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-muted-foreground text-sm">Approved Invoices</span>
                <span className="kpi-value" data-testid="text-stats-approved-invoices">
                  {linkedInvoices.filter(i => i.status === "approved").length}
                </span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
