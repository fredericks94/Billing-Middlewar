import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Search, 
  FileText, 
  CheckCircle2,
  Eye,
  ExternalLink,
  ArrowRight
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { ProcessedEmail } from "@shared/schema";

function formatCurrency(amount: number | string | null | undefined): string {
  if (amount == null) return "$0.00";
  const num = typeof amount === "string" ? parseFloat(amount) : amount;
  if (isNaN(num)) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(num);
}

function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "-";
  const d = new Date(date);
  return d.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export default function ApprovedInvoicesPage() {
  const [searchQuery, setSearchQuery] = useState("");

  const { data: emails, isLoading } = useQuery<ProcessedEmail[]>({
    queryKey: ["/api/emails?status=approved"],
  });

  const filteredInvoices = useMemo(() => {
    if (!emails) return [];
    
    let filtered = emails.filter(e => e.status === "approved");

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(invoice => 
        (invoice.invoiceNumber && invoice.invoiceNumber.toLowerCase().includes(query)) ||
        (invoice.vendorName && invoice.vendorName.toLowerCase().includes(query)) ||
        (invoice.subject && invoice.subject.toLowerCase().includes(query))
      );
    }

    return filtered.sort((a, b) => 
      new Date(b.updatedAt || b.receivedAt || 0).getTime() - 
      new Date(a.updatedAt || a.receivedAt || 0).getTime()
    );
  }, [emails, searchQuery]);

  const totalValue = useMemo(() => {
    return filteredInvoices.reduce((sum, inv) => {
      const amount = typeof inv.total === "string" ? parseFloat(inv.total) : (inv.total || 0);
      return sum + (isNaN(amount) ? 0 : amount);
    }, 0);
  }, [filteredInvoices]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Approved Invoices</h1>
          <p className="text-sm text-muted-foreground">
            View all approved vendor invoices. For invoice review and approval, visit the{" "}
            <Link href="/financial/vendor-bills" className="text-primary hover:underline">
              Financial section
            </Link>.
          </p>
        </div>
        <Button variant="outline" asChild data-testid="link-financial-bills">
          <Link href="/financial/vendor-bills">
            <span>Go to Vendor Bills</span>
            <ArrowRight className="h-4 w-4 ml-2" />
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="card-lift stat-card stat-card-success">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved Invoices</CardTitle>
            <div className="icon-gradient-success rounded-md p-2">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-approved-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : filteredInvoices.length}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Synced to JobTread/Xero</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-accent">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Value</CardTitle>
            <div className="icon-gradient-accent rounded-md p-2">
              <FileText className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-total-value">
              {isLoading ? <Skeleton className="h-9 w-24" /> : formatCurrency(totalValue)}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Combined invoice total</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle>All Approved Invoices</CardTitle>
              <CardDescription>View-only list of invoices that have been approved and synced</CardDescription>
            </div>
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by invoice #, vendor..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-invoices"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : filteredInvoices.length === 0 ? (
            <div className="p-12 text-center" data-testid="text-no-invoices">
              <div className="icon-gradient-muted rounded-full p-4 w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                <FileText className="h-8 w-8" />
              </div>
              <p className="font-medium text-foreground">No approved invoices</p>
              <p className="text-sm text-muted-foreground mt-1">
                {searchQuery ? "No invoices match your search" : "Approved invoices will appear here"}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="font-semibold">Invoice #</TableHead>
                    <TableHead className="font-semibold">From (Sender)</TableHead>
                    <TableHead className="font-semibold hidden lg:table-cell">Job</TableHead>
                    <TableHead className="font-semibold hidden xl:table-cell">Job Address</TableHead>
                    <TableHead className="font-semibold text-right">Amount</TableHead>
                    <TableHead className="font-semibold hidden sm:table-cell">Received</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="font-semibold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredInvoices.map((invoice, index) => (
                    <TableRow 
                      key={invoice.id} 
                      className={cn("table-row-premium", `stagger-${Math.min(index + 1, 4)}`)}
                      data-testid={`row-invoice-${invoice.id}`}
                    >
                      <TableCell className="font-medium">
                        {invoice.invoiceNumber || "-"}
                      </TableCell>
                      <TableCell data-testid={`text-vendor-${invoice.id}`}>
                        <div>
                          <div className="font-medium">{invoice.vendorName || "-"}</div>
                          {invoice.fromEmail && (
                            <div className="text-xs text-muted-foreground">{invoice.fromEmail}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <div>
                          <div>{invoice.jobName || "-"}</div>
                          {invoice.extractedReferences?.jobNumber && (
                            <div className="text-xs text-muted-foreground">#{invoice.extractedReferences.jobNumber}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-sm text-muted-foreground max-w-[200px] truncate" title={invoice.extractedJobAddress || ""}>
                        {invoice.extractedJobAddress || "-"}
                      </TableCell>
                      <TableCell className="text-right font-semibold kpi-value" data-testid={`text-total-${invoice.id}`}>
                        {formatCurrency(invoice.total)}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell" data-testid={`text-date-${invoice.id}`}>
                        {formatDate(invoice.receivedAt)}
                      </TableCell>
                      <TableCell>
                        <Badge className="badge-gradient-success">
                          <CheckCircle2 className="h-3 w-3 mr-1" />
                          Approved
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            asChild
                            data-testid={`button-view-${invoice.id}`}
                          >
                            <Link href={`/financial/vendor-bills/${invoice.id}`}>
                              <Eye className="h-4 w-4" />
                            </Link>
                          </Button>
                          {invoice.attachmentPath && (
                            <Button
                              variant="ghost"
                              size="icon"
                              asChild
                              data-testid={`button-attachment-${invoice.id}`}
                            >
                              <a href={`/api/emails/${invoice.id}/pdf`} target="_blank" rel="noopener noreferrer">
                                <ExternalLink className="h-4 w-4" />
                              </a>
                            </Button>
                          )}
                        </div>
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
  );
}
