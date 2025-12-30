import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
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
} from "@/components/ui/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  RefreshCw, 
  FileText, 
  Building2, 
  Receipt, 
  AlertTriangle, 
  Sparkles,
  ChevronRight,
  ExternalLink,
} from "lucide-react";

interface DiscrepancyItem {
  invoiceNumber: string | null;
  vendorName: string | null;
  bridgeAmount?: number | null;
  xeroAmount?: number | null;
  jobtreadAmount?: number | null;
  amount?: number | null;
  date: string | null;
  status?: string;
  bridgeId?: number;
  source?: 'jobtread' | 'xero';
  sourceId?: string;
}

interface ComparisonResult {
  year: number;
  summary: {
    bridgeCount: number;
    bridgeTotal: number;
    xeroCount: number;
    xeroTotal: number;
    jobtreadCount: number;
    jobtreadTotal: number;
    totalDiscrepancies: number;
  };
  discrepancies: {
    missingInJobtread: DiscrepancyItem[];
    missingInXero: DiscrepancyItem[];
    missingInBridge: DiscrepancyItem[];
    amountMismatches: DiscrepancyItem[];
  };
  aiSummary: string | null;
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

export default function FinancialComparisonPage() {
  const [selectedYear, setSelectedYear] = useState<string>("2025");
  const [activeTab, setActiveTab] = useState<string>("missing-jobtread");
  const [comparisonResult, setComparisonResult] = useState<ComparisonResult | null>(null);
  const { toast } = useToast();

  const compareMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/financials/compare", { 
        year: parseInt(selectedYear),
        useAI: true,
      });
      return res.json();
    },
    onSuccess: (data: ComparisonResult) => {
      setComparisonResult(data);
      toast({
        title: "Comparison Complete",
        description: `Found ${data.summary.totalDiscrepancies} discrepancies for ${data.year}.`,
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Comparison Failed",
        description: error.message || "Failed to run financial comparison.",
        variant: "destructive",
      });
    },
  });

  const isLoading = compareMutation.isPending;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Financial Comparison</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Compare invoices across Bridge, JobTread, and Xero to identify discrepancies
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
            onClick={() => compareMutation.mutate()}
            disabled={isLoading}
            data-testid="button-run-comparison"
          >
            {isLoading ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4 mr-2" />
            )}
            Run AI Comparison
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card data-testid="card-bridge-count">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
            <CardTitle className="text-sm font-medium">Bridge Invoices</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : comparisonResult ? (
              <>
                <div className="text-2xl font-bold" data-testid="text-bridge-count">
                  {comparisonResult.summary.bridgeCount}
                </div>
                <p className="text-xs text-muted-foreground">
                  {formatCurrency(comparisonResult.summary.bridgeTotal)} total
                </p>
              </>
            ) : (
              <div className="text-muted-foreground text-sm">Run comparison to view</div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-jobtread-count">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
            <CardTitle className="text-sm font-medium">JobTread Bills</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : comparisonResult ? (
              <>
                <div className="text-2xl font-bold" data-testid="text-jobtread-count">
                  {comparisonResult.summary.jobtreadCount}
                </div>
                <p className="text-xs text-muted-foreground">
                  {formatCurrency(comparisonResult.summary.jobtreadTotal)} total
                </p>
              </>
            ) : (
              <div className="text-muted-foreground text-sm">Run comparison to view</div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-xero-count">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
            <CardTitle className="text-sm font-medium">Xero Bills</CardTitle>
            <Receipt className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : comparisonResult ? (
              <>
                <div className="text-2xl font-bold" data-testid="text-xero-count">
                  {comparisonResult.summary.xeroCount}
                </div>
                <p className="text-xs text-muted-foreground">
                  {formatCurrency(comparisonResult.summary.xeroTotal)} total
                </p>
              </>
            ) : (
              <div className="text-muted-foreground text-sm">Run comparison to view</div>
            )}
          </CardContent>
        </Card>

        <Card data-testid="card-discrepancies-count">
          <CardHeader className="flex flex-row items-center justify-between gap-4 pb-2">
            <CardTitle className="text-sm font-medium">Discrepancies</CardTitle>
            <AlertTriangle className="h-4 w-4 text-destructive" />
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : comparisonResult ? (
              <>
                <div className="text-2xl font-bold" data-testid="text-discrepancies-count">
                  {comparisonResult.summary.totalDiscrepancies}
                </div>
                <p className="text-xs text-muted-foreground">
                  items need review
                </p>
              </>
            ) : (
              <div className="text-muted-foreground text-sm">Run comparison to view</div>
            )}
          </CardContent>
        </Card>
      </div>

      {comparisonResult?.aiSummary && (
        <Alert data-testid="alert-ai-summary">
          <Sparkles className="h-4 w-4" />
          <AlertTitle>AI Analysis Summary</AlertTitle>
          <AlertDescription className="whitespace-pre-wrap mt-2">
            {comparisonResult.aiSummary}
          </AlertDescription>
        </Alert>
      )}

      {comparisonResult && (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full max-w-2xl grid-cols-4" data-testid="tabs-discrepancy-type">
            <TabsTrigger value="missing-jobtread" className="flex items-center gap-2" data-testid="tab-missing-jobtread">
              Missing in JobTread
              {comparisonResult.discrepancies.missingInJobtread.length > 0 && (
                <Badge variant="secondary" size="sm">
                  {comparisonResult.discrepancies.missingInJobtread.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="missing-xero" className="flex items-center gap-2" data-testid="tab-missing-xero">
              Missing in Xero
              {comparisonResult.discrepancies.missingInXero.length > 0 && (
                <Badge variant="secondary" size="sm">
                  {comparisonResult.discrepancies.missingInXero.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="missing-bridge" className="flex items-center gap-2" data-testid="tab-missing-bridge">
              Missing in Bridge
              {comparisonResult.discrepancies.missingInBridge.length > 0 && (
                <Badge variant="secondary" size="sm">
                  {comparisonResult.discrepancies.missingInBridge.length}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="amount-mismatches" className="flex items-center gap-2" data-testid="tab-amount-mismatches">
              Amount Mismatches
              {comparisonResult.discrepancies.amountMismatches.length > 0 && (
                <Badge variant="destructive" size="sm">
                  {comparisonResult.discrepancies.amountMismatches.length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="missing-jobtread" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Invoices Missing in JobTread</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {comparisonResult.discrepancies.missingInJobtread.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice #</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead className="text-right">Bridge Amount</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {comparisonResult.discrepancies.missingInJobtread.map((item, idx) => (
                        <TableRow key={`missing-jt-${idx}`} data-testid={`row-missing-jobtread-${idx}`}>
                          <TableCell className="font-medium">{item.invoiceNumber || "-"}</TableCell>
                          <TableCell>{item.vendorName || "-"}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.bridgeAmount)}</TableCell>
                          <TableCell>{formatDate(item.date)}</TableCell>
                          <TableCell>
                            <Badge variant={item.status === "approved" ? "default" : "outline"}>
                              {item.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button size="icon" variant="ghost" asChild>
                              <a href={`/review?id=${item.bridgeId}`}>
                                <ChevronRight className="h-4 w-4" />
                              </a>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="p-12 text-center text-muted-foreground">
                    All Bridge invoices are in JobTread
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="missing-xero" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Invoices Missing in Xero</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {comparisonResult.discrepancies.missingInXero.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice #</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead className="text-right">Bridge Amount</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {comparisonResult.discrepancies.missingInXero.map((item, idx) => (
                        <TableRow key={`missing-xero-${idx}`} data-testid={`row-missing-xero-${idx}`}>
                          <TableCell className="font-medium">{item.invoiceNumber || "-"}</TableCell>
                          <TableCell>{item.vendorName || "-"}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.bridgeAmount)}</TableCell>
                          <TableCell>{formatDate(item.date)}</TableCell>
                          <TableCell>
                            <Badge variant={item.status === "approved" ? "default" : "outline"}>
                              {item.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button size="icon" variant="ghost" asChild>
                              <a href={`/review?id=${item.bridgeId}`}>
                                <ChevronRight className="h-4 w-4" />
                              </a>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="p-12 text-center text-muted-foreground">
                    All Bridge invoices are in Xero
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="missing-bridge" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Bills Missing in Bridge</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {comparisonResult.discrepancies.missingInBridge.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice #</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Source</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {comparisonResult.discrepancies.missingInBridge.map((item, idx) => (
                        <TableRow key={`missing-bridge-${idx}`} data-testid={`row-missing-bridge-${idx}`}>
                          <TableCell className="font-medium">{item.invoiceNumber || "-"}</TableCell>
                          <TableCell>{item.vendorName || "-"}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.amount)}</TableCell>
                          <TableCell>{formatDate(item.date)}</TableCell>
                          <TableCell>
                            <Badge variant="outline">
                              {item.source === 'xero' ? 'Xero' : 'JobTread'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Button size="icon" variant="ghost">
                              <ExternalLink className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="p-12 text-center text-muted-foreground">
                    All external bills are in Bridge
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="amount-mismatches" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Amount Mismatches</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {comparisonResult.discrepancies.amountMismatches.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Invoice #</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead className="text-right">Bridge</TableHead>
                        <TableHead className="text-right">Xero</TableHead>
                        <TableHead className="text-right">JobTread</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {comparisonResult.discrepancies.amountMismatches.map((item, idx) => (
                        <TableRow key={`mismatch-${idx}`} data-testid={`row-amount-mismatch-${idx}`}>
                          <TableCell className="font-medium">{item.invoiceNumber || "-"}</TableCell>
                          <TableCell>{item.vendorName || "-"}</TableCell>
                          <TableCell className="text-right">{formatCurrency(item.bridgeAmount)}</TableCell>
                          <TableCell className="text-right">
                            {item.xeroAmount !== null && item.xeroAmount !== undefined ? (
                              <span className={item.xeroAmount !== item.bridgeAmount ? "text-destructive font-medium" : ""}>
                                {formatCurrency(item.xeroAmount)}
                              </span>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {item.jobtreadAmount !== null && item.jobtreadAmount !== undefined ? (
                              <span className={item.jobtreadAmount !== item.bridgeAmount ? "text-destructive font-medium" : ""}>
                                {formatCurrency(item.jobtreadAmount)}
                              </span>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell>{formatDate(item.date)}</TableCell>
                          <TableCell>
                            <Button size="icon" variant="ghost" asChild>
                              <a href={`/review?id=${item.bridgeId}`}>
                                <ChevronRight className="h-4 w-4" />
                              </a>
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="p-12 text-center text-muted-foreground">
                    No amount mismatches found
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {!comparisonResult && !isLoading && (
        <Card>
          <CardContent className="p-12 text-center">
            <Sparkles className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">Ready to Compare</h3>
            <p className="text-muted-foreground mb-4">
              Click "Run AI Comparison" to analyze invoices across Bridge, JobTread, and Xero.
            </p>
            <Button onClick={() => compareMutation.mutate()} data-testid="button-run-comparison-empty">
              <Sparkles className="h-4 w-4 mr-2" />
              Run AI Comparison
            </Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
