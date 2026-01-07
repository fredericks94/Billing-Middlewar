import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Search, 
  RefreshCw, 
  FileText, 
  ArrowRight,
  ArrowLeft,
  Building2,
  Calendar,
  DollarSign,
  Briefcase,
  Check
} from "lucide-react";
import { Link } from "wouter";
import { SiXero } from "react-icons/si";

interface CustomerInvoice {
  id: string;
  name: string;
  number?: string;
  type: string;
  status: string;
  date?: string;
  dueDate?: string;
  total?: number;
  jobId?: string;
  jobName?: string;
  jobNumber?: string;
  customerId?: string;
  customerName?: string;
  lineItems: Array<{
    id: string;
    name?: string;
    description?: string;
    quantity?: number;
    unitPrice?: number;
    total?: number;
  }>;
}

export default function CustomerInvoicesPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const { toast } = useToast();

  const { data: invoices, isLoading, refetch } = useQuery<CustomerInvoice[]>({
    queryKey: ["/api/jobtread/customer-invoices"],
  });

  const { data: xeroStatus } = useQuery<{ connected: boolean }>({
    queryKey: ["/api/xero/status"],
  });

  const syncToXeroMutation = useMutation({
    mutationFn: async (invoiceId: string) => {
      setSyncingId(invoiceId);
      const response = await apiRequest("POST", `/api/jobtread/customer-invoices/${invoiceId}/sync-xero`);
      return response.json();
    },
    onSuccess: (data, invoiceId) => {
      setSyncingId(null);
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/customer-invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/audit-logs"] });
      toast({
        title: "Invoice Synced to Xero",
        description: `Sales invoice created as DRAFT (Invoice #${data.xeroInvoiceNumber || invoiceId})`,
      });
    },
    onError: (error: Error) => {
      setSyncingId(null);
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync invoice to Xero",
        variant: "destructive",
      });
    },
  });

  const filteredInvoices = invoices?.filter((invoice) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      invoice.number?.toLowerCase().includes(query) ||
      invoice.customerName?.toLowerCase().includes(query) ||
      invoice.jobName?.toLowerCase().includes(query) ||
      invoice.jobNumber?.toLowerCase().includes(query)
    );
  });

  const handleSyncToXero = (invoiceId: string) => {
    syncToXeroMutation.mutate(invoiceId);
  };

  const formatCurrency = (amount?: number) => {
    if (amount === undefined || amount === null) return "$0.00";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency: "AUD",
    }).format(amount);
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-AU", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "sent":
      case "approved":
        return "bg-green-500/10 text-green-600 dark:text-green-400";
      case "draft":
        return "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400";
      case "pending":
        return "bg-blue-500/10 text-blue-600 dark:text-blue-400";
      case "overdue":
        return "bg-red-500/10 text-red-600 dark:text-red-400";
      default:
        return "bg-muted text-muted-foreground";
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden">
      <div className="flex items-center gap-3">
        <Link href="/financial">
          <Button variant="ghost" size="icon" data-testid="button-back-to-financial">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-semibold">Client Invoicing</h1>
          <p className="text-muted-foreground text-sm">
            Sales invoices from JobTread — push to Xero when ready
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[200px] max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by customer, job, invoice number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-invoices"
          />
        </div>

        <Button
          variant="outline"
          onClick={() => refetch()}
          disabled={isLoading}
          data-testid="button-refresh-invoices"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {!xeroStatus?.connected && (
        <Card className="border-yellow-500/50 bg-yellow-500/5 shadow-premium">
          <CardContent className="py-4">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md icon-gradient-warning flex items-center justify-center">
                <SiXero className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">Xero Not Connected</p>
                <p className="text-xs text-muted-foreground">
                  Connect to Xero in Settings to push sales invoices
                </p>
              </div>
              <Button variant="outline" size="sm" asChild>
                <a href="/settings">Connect Xero</a>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardHeader className="pb-3">
                <div className="flex justify-between items-start gap-2">
                  <Skeleton className="h-6 w-40" />
                  <Skeleton className="h-5 w-20" />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-9 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredInvoices?.length === 0 ? (
        <Card className="shadow-premium">
          <CardContent className="py-12 text-center">
            <div className="h-16 w-16 rounded-full icon-gradient-muted flex items-center justify-center mx-auto">
              <FileText className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-medium">No Customer Invoices</h3>
            <p className="text-sm text-muted-foreground mt-1">
              {searchQuery 
                ? "No invoices match your search criteria"
                : "No customer invoices found in JobTread"}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredInvoices?.map((invoice) => (
            <Card key={invoice.id} className="shadow-premium hover-elevate" data-testid={`card-invoice-${invoice.id}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <CardTitle className="text-base font-medium truncate flex items-center gap-2">
                      <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                      {invoice.number || invoice.name}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground flex items-center gap-1 mt-1">
                      <Building2 className="h-3 w-3" />
                      {invoice.customerName || "Unknown Customer"}
                    </p>
                  </div>
                  <Badge className={getStatusColor(invoice.status)}>
                    {invoice.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>{formatDate(invoice.date)}</span>
                  </div>
                  <div className="flex items-center gap-2 font-medium">
                    <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                    <span>{formatCurrency(invoice.total)}</span>
                  </div>
                </div>

                {invoice.jobName && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Briefcase className="h-3.5 w-3.5" />
                    <span className="truncate">
                      {invoice.jobNumber && `#${invoice.jobNumber} - `}
                      {invoice.jobName}
                    </span>
                  </div>
                )}

                {invoice.lineItems && invoice.lineItems.length > 0 && (
                  <div className="text-xs text-muted-foreground">
                    {invoice.lineItems.length} line item{invoice.lineItems.length !== 1 ? "s" : ""}
                  </div>
                )}

                <Button
                  className="w-full"
                  disabled={!xeroStatus?.connected || syncingId === invoice.id}
                  onClick={() => handleSyncToXero(invoice.id)}
                  data-testid={`button-sync-xero-${invoice.id}`}
                >
                  {syncingId === invoice.id ? (
                    <>
                      <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                      Syncing...
                    </>
                  ) : (
                    <>
                      <SiXero className="h-4 w-4 mr-2" />
                      Push to Xero
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
