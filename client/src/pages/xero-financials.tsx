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
import { RefreshCw, FileText, Receipt, Clock, AlertCircle, Link2, Unlink } from "lucide-react";
import { SiXero } from "react-icons/si";
import type { XeroBill, XeroSalesInvoice, FinancialSyncStatus } from "@shared/schema";

interface XeroStatus {
  connected: boolean;
  configured: boolean;
  tenantName?: string;
  tenantId?: string;
  error?: string;
}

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
      return "default";
    case "AUTHORISED":
    case "SUBMITTED":
      return "secondary";
    case "DRAFT":
      return "outline";
    case "VOIDED":
      return "destructive";
    default:
      return "outline";
  }
}

export default function XeroFinancialsPage() {
  const [activeTab, setActiveTab] = useState<string>("bills");
  const [selectedYear, setSelectedYear] = useState<string>("2025");
  const { toast } = useToast();

  const { data: xeroStatus, isLoading: xeroStatusLoading } = useQuery<XeroStatus>({
    queryKey: ["/api/xero/status"],
  });

  const { data: syncStatus, isLoading: syncStatusLoading } = useQuery<FinancialSyncStatus[]>({
    queryKey: ["/api/financials/sync-status"],
  });

  const connectMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("GET", "/api/xero/authorize");
      return response.json();
    },
    onSuccess: (data: { authUrl: string }) => {
      window.location.href = data.authUrl;
    },
    onError: (error: Error) => {
      toast({
        title: "Connection Failed",
        description: error.message || "Failed to start Xero connection. Check that your Xero credentials are configured.",
        variant: "destructive",
      });
    },
  });

  const disconnectMutation = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/xero/disconnect");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/xero/status"] });
      toast({
        title: "Disconnected",
        description: "Xero has been disconnected successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Disconnect Failed",
        description: error.message || "Failed to disconnect Xero",
        variant: "destructive",
      });
    },
  });

  const { data: bills, isLoading: billsLoading, refetch: refetchBills } = useQuery<XeroBill[]>({
    queryKey: ["/api/financials/xero-bills", selectedYear],
    queryFn: async () => {
      const res = await fetch(`/api/financials/xero-bills?year=${selectedYear}`);
      if (!res.ok) throw new Error("Failed to fetch bills");
      return res.json();
    },
  });

  const { data: sales, isLoading: salesLoading, refetch: refetchSales } = useQuery<XeroSalesInvoice[]>({
    queryKey: ["/api/financials/xero-sales", selectedYear],
    queryFn: async () => {
      const res = await fetch(`/api/financials/xero-sales?year=${selectedYear}`);
      if (!res.ok) throw new Error("Failed to fetch sales");
      return res.json();
    },
  });

  const syncBillsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/financials/sync-xero-bills", { year: parseInt(selectedYear) });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/financials/xero-bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/financials/sync-status"] });
      toast({
        title: "Bills Synced",
        description: `Successfully synced ${data.count || 0} bills from Xero.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync bills from Xero.",
        variant: "destructive",
      });
    },
  });

  const syncSalesMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/financials/sync-xero-sales", { year: parseInt(selectedYear) });
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/financials/xero-sales"] });
      queryClient.invalidateQueries({ queryKey: ["/api/financials/sync-status"] });
      toast({
        title: "Sales Synced",
        description: `Successfully synced ${data.count || 0} sales invoices from Xero.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync sales invoices from Xero.",
        variant: "destructive",
      });
    },
  });

  const billsSyncStatus = syncStatus?.find(s => s.system === "xero_bills");
  const salesSyncStatus = syncStatus?.find(s => s.system === "xero_sales");

  const billsTotal = useMemo(() => {
    if (!bills) return { total: 0, paid: 0, count: 0 };
    return {
      total: bills.reduce((sum, bill) => sum + (bill.total || 0), 0),
      paid: bills.reduce((sum, bill) => sum + (bill.amountPaid || 0), 0),
      count: bills.length,
    };
  }, [bills]);

  const salesTotal = useMemo(() => {
    if (!sales) return { total: 0, paid: 0, count: 0 };
    return {
      total: sales.reduce((sum, inv) => sum + (inv.total || 0), 0),
      paid: sales.reduce((sum, inv) => sum + (inv.amountPaid || 0), 0),
      count: sales.length,
    };
  }, [sales]);

  const isSyncing = syncBillsMutation.isPending || syncSalesMutation.isPending;

  const handleSyncAll = () => {
    if (activeTab === "bills") {
      syncBillsMutation.mutate();
    } else {
      syncSalesMutation.mutate();
    }
  };

  const handleRefresh = () => {
    if (activeTab === "bills") {
      refetchBills();
    } else {
      refetchSales();
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Xero Financials</h1>
          <p className="text-muted-foreground text-sm mt-1">
            View and sync bills and sales invoices from Xero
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
            disabled={billsLoading || salesLoading}
            data-testid="button-refresh"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${(billsLoading || salesLoading) ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button
            onClick={handleSyncAll}
            disabled={isSyncing}
            data-testid="button-sync-xero"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${isSyncing ? "animate-spin" : ""}`} />
            Sync from Xero
          </Button>
        </div>
      </div>

      {/* Connection Status Card */}
      <Card className="border-l-4 border-l-primary">
        <CardContent className="py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <SiXero className="h-5 w-5 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-medium">Xero Connection</span>
                  {xeroStatusLoading ? (
                    <Skeleton className="h-5 w-20" />
                  ) : xeroStatus?.connected ? (
                    <Badge variant="outline" className="bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
                      Connected
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20">
                      Not Connected
                    </Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">
                  {xeroStatus?.connected 
                    ? `Connected to: ${xeroStatus.tenantName || "Xero Organization"}`
                    : xeroStatus?.error || "Connect your Xero account to sync bills and invoices"}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              {xeroStatus?.connected ? (
                <Button 
                  variant="outline" 
                  onClick={() => disconnectMutation.mutate()}
                  disabled={disconnectMutation.isPending}
                  data-testid="button-disconnect-xero"
                >
                  <Unlink className="h-4 w-4 mr-2" />
                  Disconnect
                </Button>
              ) : (
                <Button 
                  onClick={() => connectMutation.mutate()}
                  disabled={connectMutation.isPending}
                  data-testid="button-connect-xero"
                >
                  <Link2 className="h-4 w-4 mr-2" />
                  {connectMutation.isPending ? "Connecting..." : "Connect to Xero"}
                </Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Show message if not connected */}
      {!xeroStatusLoading && !xeroStatus?.connected && (
        <Card className="border-dashed">
          <CardContent className="py-8 text-center">
            <AlertCircle className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
            <h3 className="text-lg font-medium mb-2">Xero Not Connected</h3>
            <p className="text-muted-foreground mb-4">
              Click the "Connect to Xero" button above to authorize CrewIQ to access your Xero account.
              This will allow you to sync bills and sales invoices.
            </p>
            <p className="text-xs text-muted-foreground">
              Note: You will be redirected to Xero to authorize access, then returned here.
            </p>
          </CardContent>
        </Card>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full max-w-md grid-cols-2" data-testid="tabs-financial-type">
          <TabsTrigger value="bills" className="flex items-center gap-2" data-testid="tab-bills">
            <Receipt className="h-4 w-4" />
            Bills (Payable)
            {billsTotal.count > 0 && (
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                {billsTotal.count}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="sales" className="flex items-center gap-2" data-testid="tab-sales">
            <FileText className="h-4 w-4" />
            Sales (Receivable)
            {salesTotal.count > 0 && (
              <Badge variant="secondary" className="ml-1 px-1.5 py-0 text-xs">
                {salesTotal.count}
              </Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="bills" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
              <CardTitle className="text-lg">Xero Bills</CardTitle>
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
                      <TableHead>Invoice Number</TableHead>
                      <TableHead>Vendor Name</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount Paid</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {bills.map((bill) => (
                      <TableRow key={bill.id} data-testid={`row-bill-${bill.id}`}>
                        <TableCell className="font-medium" data-testid={`text-invoice-number-${bill.id}`}>
                          {bill.invoiceNumber || "-"}
                        </TableCell>
                        <TableCell data-testid={`text-vendor-name-${bill.id}`}>
                          {bill.vendorName}
                        </TableCell>
                        <TableCell data-testid={`text-invoice-date-${bill.id}`}>
                          {formatDate(bill.invoiceDate)}
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-total-${bill.id}`}>
                          {formatCurrency(bill.total, bill.currencyCode || "AUD")}
                        </TableCell>
                        <TableCell data-testid={`badge-status-${bill.id}`}>
                          <Badge variant={getStatusVariant(bill.status)}>
                            {bill.status || "Unknown"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-amount-paid-${bill.id}`}>
                          {formatCurrency(bill.amountPaid, bill.currencyCode || "AUD")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow data-testid="row-bills-totals">
                      <TableCell colSpan={3} className="font-semibold">
                        Totals ({billsTotal.count} bills)
                      </TableCell>
                      <TableCell className="text-right font-semibold" data-testid="text-bills-total-amount">
                        {formatCurrency(billsTotal.total)}
                      </TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right font-semibold" data-testid="text-bills-total-paid">
                        {formatCurrency(billsTotal.paid)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              ) : (
                <div className="p-12 text-center">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No bills found for {selectedYear}</p>
                  <Button
                    className="mt-4"
                    onClick={() => syncBillsMutation.mutate()}
                    disabled={syncBillsMutation.isPending}
                    data-testid="button-sync-bills-empty"
                  >
                    <RefreshCw className={`h-4 w-4 mr-2 ${syncBillsMutation.isPending ? "animate-spin" : ""}`} />
                    Sync Bills from Xero
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sales" className="mt-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-4 pb-4">
              <CardTitle className="text-lg">Xero Sales Invoices</CardTitle>
              {salesSyncStatus && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground" data-testid="status-sales-sync">
                  <Clock className="h-4 w-4" />
                  <span>
                    Last synced: {salesSyncStatus.lastSyncAt 
                      ? format(new Date(salesSyncStatus.lastSyncAt), "dd MMM yyyy HH:mm")
                      : "Never"}
                  </span>
                  <Badge variant="outline" className="ml-2">
                    {salesSyncStatus.recordCount || 0} records
                  </Badge>
                </div>
              )}
            </CardHeader>
            <CardContent className="p-0">
              {salesLoading || syncStatusLoading ? (
                <div className="p-6 space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : sales && sales.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Invoice Number</TableHead>
                      <TableHead>Customer Name</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Amount Paid</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sales.map((invoice) => (
                      <TableRow key={invoice.id} data-testid={`row-sales-${invoice.id}`}>
                        <TableCell className="font-medium" data-testid={`text-invoice-number-${invoice.id}`}>
                          {invoice.invoiceNumber || "-"}
                        </TableCell>
                        <TableCell data-testid={`text-customer-name-${invoice.id}`}>
                          {invoice.customerName}
                        </TableCell>
                        <TableCell data-testid={`text-invoice-date-${invoice.id}`}>
                          {formatDate(invoice.invoiceDate)}
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-total-${invoice.id}`}>
                          {formatCurrency(invoice.total, invoice.currencyCode || "AUD")}
                        </TableCell>
                        <TableCell data-testid={`badge-status-${invoice.id}`}>
                          <Badge variant={getStatusVariant(invoice.status)}>
                            {invoice.status || "Unknown"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right" data-testid={`text-amount-paid-${invoice.id}`}>
                          {formatCurrency(invoice.amountPaid, invoice.currencyCode || "AUD")}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                  <TableFooter>
                    <TableRow data-testid="row-sales-totals">
                      <TableCell colSpan={3} className="font-semibold">
                        Totals ({salesTotal.count} invoices)
                      </TableCell>
                      <TableCell className="text-right font-semibold" data-testid="text-sales-total-amount">
                        {formatCurrency(salesTotal.total)}
                      </TableCell>
                      <TableCell></TableCell>
                      <TableCell className="text-right font-semibold" data-testid="text-sales-total-paid">
                        {formatCurrency(salesTotal.paid)}
                      </TableCell>
                    </TableRow>
                  </TableFooter>
                </Table>
              ) : (
                <div className="p-12 text-center">
                  <AlertCircle className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No sales invoices found for {selectedYear}</p>
                  <Button
                    className="mt-4"
                    onClick={() => syncSalesMutation.mutate()}
                    disabled={syncSalesMutation.isPending}
                    data-testid="button-sync-sales-empty"
                  >
                    <RefreshCw className={`h-4 w-4 mr-2 ${syncSalesMutation.isPending ? "animate-spin" : ""}`} />
                    Sync Sales from Xero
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
