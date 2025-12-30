import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableFooter,
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { RefreshCw, FileText, Receipt, Clock, AlertCircle } from "lucide-react";
import type { JobtreadVendorBill, JobtreadCustomerInvoice, FinancialSyncStatus } from "@shared/schema";

function formatCurrency(amount: number | null | undefined, currency = "AUD") {
  if (amount === null || amount === undefined) return "-";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency,
  }).format(amount);
}

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return "-";
  try {
    return format(new Date(dateStr), "dd MMM yyyy");
  } catch {
    return dateStr;
  }
}

function getStatusVariant(status: string | null | undefined): "default" | "secondary" | "destructive" | "outline" {
  switch (status?.toUpperCase()) {
    case "PAID":
    case "APPROVED":
    case "COMPLETE":
      return "default";
    case "PENDING":
    case "DRAFT":
      return "outline";
    case "PARTIAL":
      return "secondary";
    case "VOIDED":
    case "CANCELLED":
      return "destructive";
    default:
      return "outline";
  }
}

export default function JobTreadDataPage() {
  const [activeTab, setActiveTab] = useState<string>("bills");
  const [selectedYear, setSelectedYear] = useState<string>("2025");
  const { toast } = useToast();

  const { data: syncStatus, isLoading: syncStatusLoading } = useQuery<FinancialSyncStatus[]>({
    queryKey: ["/api/financials/sync-status"],
  });

  const { data: bills, isLoading: billsLoading, refetch: refetchBills } = useQuery<JobtreadVendorBill[]>({
    queryKey: ["/api/financials/jobtread-bills", selectedYear],
    queryFn: async () => {
      const res = await fetch(`/api/financials/jobtread-bills?year=${selectedYear}`);
      if (!res.ok) throw new Error("Failed to fetch bills");
      return res.json();
    },
  });

  const { data: invoices, isLoading: invoicesLoading, refetch: refetchInvoices } = useQuery<JobtreadCustomerInvoice[]>({
    queryKey: ["/api/financials/jobtread-invoices", selectedYear],
    queryFn: async () => {
      const res = await fetch(`/api/financials/jobtread-invoices?year=${selectedYear}`);
      if (!res.ok) throw new Error("Failed to fetch invoices");
      return res.json();
    },
  });

  const syncBillsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/financials/sync-jobtread-bills", { year: parseInt(selectedYear) });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/financials/jobtread-bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/financials/sync-status"] });
      toast({
        title: "Bills Synced",
        description: `Successfully synced ${data.count || 0} bills from JobTread.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync bills from JobTread.",
        variant: "destructive",
      });
    },
  });

  const syncInvoicesMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/financials/sync-jobtread-invoices", { year: parseInt(selectedYear) });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/financials/jobtread-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/financials/sync-status"] });
      toast({
        title: "Invoices Synced",
        description: `Successfully synced ${data.count || 0} customer invoices from JobTread.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync invoices from JobTread.",
        variant: "destructive",
      });
    },
  });

  const billsSyncStatus = syncStatus?.find(s => s.system === "jobtread_bills");
  const invoicesSyncStatus = syncStatus?.find(s => s.system === "jobtread_invoices");

  const billsTotal = useMemo(() => {
    if (!bills) return { total: 0, count: 0 };
    return {
      total: bills.reduce((sum, bill) => sum + (bill.total || 0), 0),
      count: bills.length,
    };
  }, [bills]);

  const invoicesTotal = useMemo(() => {
    if (!invoices) return { total: 0, paid: 0, count: 0 };
    return {
      total: invoices.reduce((sum, inv) => sum + (inv.total || 0), 0),
      paid: invoices.reduce((sum, inv) => sum + (inv.amountPaid || 0), 0),
      count: invoices.length,
    };
  }, [invoices]);

  const isSyncing = syncBillsMutation.isPending || syncInvoicesMutation.isPending;

  const handleSyncAll = () => {
    if (activeTab === "bills") {
      syncBillsMutation.mutate();
    } else {
      syncInvoicesMutation.mutate();
    }
  };

  const handleRefresh = () => {
    if (activeTab === "bills") {
      refetchBills();
    } else {
      refetchInvoices();
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">JobTread Data</h1>
          <p className="text-muted-foreground text-sm mt-1">
            View and sync vendor bills and customer invoices from JobTread
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Select value={selectedYear} onValueChange={setSelectedYear} data-testid="select-year">
            <SelectTrigger className="w-[120px]" data-testid="select-year-trigger">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="2024" data-testid="select-year-2024">2024</SelectItem>
              <SelectItem value="2025" data-testid="select-year-2025">2025</SelectItem>
            </SelectContent>
          </Select>
          <Button
            variant="outline"
            onClick={handleRefresh}
            disabled={billsLoading || invoicesLoading}
            data-testid="button-refresh"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${(billsLoading || invoicesLoading) ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={handleSyncAll}
            disabled={isSyncing}
            data-testid="button-sync-jobtread"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? "animate-spin" : ""}`} />
            Sync from JobTread
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2" data-testid="tabs-data-type">
          <TabsTrigger value="bills" className="flex items-center gap-2" data-testid="tab-bills">
            <Receipt className="h-4 w-4" />
            Vendor Bills
            {billsTotal.count > 0 && (
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                {billsTotal.count}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="invoices" className="flex items-center gap-2" data-testid="tab-invoices">
            <FileText className="h-4 w-4" />
            Customer Invoices
            {invoicesTotal.count > 0 && (
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                {invoicesTotal.count}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="bills" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
              <CardTitle className="text-lg">JobTread Vendor Bills</CardTitle>
              {billsSyncStatus && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="status-bills-sync">
                  <Clock className="h-4 w-4" />
                  <span>
                    Last synced: {billsSyncStatus.lastSyncAt 
                      ? format(new Date(billsSyncStatus.lastSyncAt), "dd MMM yyyy HH:mm")
                      : "Never"}
                  </span>
                  <Badge variant="outline" className="ml-2">
                    {billsSyncStatus.recordCount || 0} records
                  </Badge>
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {billsLoading || syncStatusLoading ? (
                <div className="p-6 space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : bills && bills.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Bill Number</TableHead>
                      <TableHead>Vendor Name</TableHead>
                      <TableHead>Job Name</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bills.map((bill) => (
                      <TableRow key={bill.id} data-testid={`row-bill-${bill.id}`}>
                        <TableCell className="font-medium" data-testid={`text-bill-number-${bill.id}`}>
                          {bill.billNumber || "-"}
                        </TableCell>
                        <TableCell data-testid={`text-vendor-name-${bill.id}`}>
                          {bill.vendorName}
                        </TableCell>
                        <TableCell data-testid={`text-job-name-${bill.id}`}>
                          {bill.jobName || "-"}
                        </TableCell>
                        <TableCell data-testid={`text-bill-date-${bill.id}`}>
                          {formatDate(bill.billDate)}
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-total-${bill.id}`}>
                          {formatCurrency(bill.total)}
                        </TableCell>
                        <TableCell data-testid={`badge-status-${bill.id}`}>
                          <Badge variant={getStatusVariant(bill.status)}>
                            {bill.status || "Unknown"}
                          </Badge>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow data-testid="row-bills-totals">
                      <TableCell colSpan={4} className="font-semibold">
                        Totals ({billsTotal.count} bills)
                      </TableCell>
                      <TableCell className="text-right font-semibold" data-testid="text-bills-total-amount">
                        {formatCurrency(billsTotal.total)}
                      </TableCell>
                      <TableCell></TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              ) : (
                <div className="p-12 text-center">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No vendor bills found for {selectedYear}</p>
                  <Button
                    className="mt-4"
                    onClick={() => syncBillsMutation.mutate()}
                    disabled={syncBillsMutation.isPending}
                    data-testid="button-sync-bills-empty"
                  >
                    <RefreshCw className={`h-4 w-4 mr-2 ${syncBillsMutation.isPending ? "animate-spin" : ""}`} />
                    Sync Bills from JobTread
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoices" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
              <CardTitle className="text-lg">JobTread Customer Invoices</CardTitle>
              {invoicesSyncStatus && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="status-invoices-sync">
                  <Clock className="h-4 w-4" />
                  <span>
                    Last synced: {invoicesSyncStatus.lastSyncAt 
                      ? format(new Date(invoicesSyncStatus.lastSyncAt), "dd MMM yyyy HH:mm")
                      : "Never"}
                  </span>
                  <Badge variant="outline" className="ml-2">
                    {invoicesSyncStatus.recordCount || 0} records
                  </Badge>
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {invoicesLoading || syncStatusLoading ? (
                <div className="p-6 space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : invoices && invoices.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice Number</TableHead>
                      <TableHead>Customer Name</TableHead>
                      <TableHead>Job Name</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount Paid</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.map((invoice) => (
                      <TableRow key={invoice.id} data-testid={`row-invoice-${invoice.id}`}>
                        <TableCell className="font-medium" data-testid={`text-invoice-number-${invoice.id}`}>
                          {invoice.invoiceNumber || "-"}
                        </TableCell>
                        <TableCell data-testid={`text-customer-name-${invoice.id}`}>
                          {invoice.customerName}
                        </TableCell>
                        <TableCell data-testid={`text-job-name-${invoice.id}`}>
                          {invoice.jobName || "-"}
                        </TableCell>
                        <TableCell data-testid={`text-invoice-date-${invoice.id}`}>
                          {formatDate(invoice.invoiceDate)}
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-total-${invoice.id}`}>
                          {formatCurrency(invoice.total)}
                        </TableCell>
                        <TableCell data-testid={`badge-status-${invoice.id}`}>
                          <Badge variant={getStatusVariant(invoice.status)}>
                            {invoice.status || "Unknown"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-amount-paid-${invoice.id}`}>
                          {formatCurrency(invoice.amountPaid)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow data-testid="row-invoices-totals">
                      <TableCell colSpan={4} className="font-semibold">
                        Totals ({invoicesTotal.count} invoices)
                      </TableCell>
                      <TableCell className="text-right font-semibold" data-testid="text-invoices-total-amount">
                        {formatCurrency(invoicesTotal.total)}
                      </TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right font-semibold" data-testid="text-invoices-total-paid">
                        {formatCurrency(invoicesTotal.paid)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              ) : (
                <div className="p-12 text-center">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No customer invoices found for {selectedYear}</p>
                  <Button
                    className="mt-4"
                    onClick={() => syncInvoicesMutation.mutate()}
                    disabled={syncInvoicesMutation.isPending}
                    data-testid="button-sync-invoices-empty"
                  >
                    <RefreshCw className={`h-4 w-4 mr-2 ${syncInvoicesMutation.isPending ? "animate-spin" : ""}`} />
                    Sync Invoices from JobTread
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
