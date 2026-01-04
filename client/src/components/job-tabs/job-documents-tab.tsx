import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, Receipt, FileSpreadsheet, AlertTriangle, Eye, DollarSign, Clock, CheckCircle, Send } from "lucide-react";
import type { JobtreadJob, Quote } from "@shared/schema";
import { QuoteDrawer } from "@/components/job-workflows/quote-drawer";
import { QuoteDetailSheet } from "./QuoteDetailSheet";

interface JobDocumentsTabProps {
  jobId: string;
  job: JobtreadJob;
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "accepted":
      return "badge-gradient-success";
    case "sent":
      return "badge-gradient-primary";
    case "rejected":
    case "expired":
      return "badge-gradient-destructive";
    case "draft":
    default:
      return "badge-gradient-muted";
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case "accepted":
      return <CheckCircle className="h-3.5 w-3.5" />;
    case "sent":
      return <Send className="h-3.5 w-3.5" />;
    default:
      return null;
  }
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
  }).format(amount);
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

export default function JobDocumentsTab({ jobId, job }: JobDocumentsTabProps) {
  const [quoteDrawerOpen, setQuoteDrawerOpen] = useState(false);
  const [selectedQuoteId, setSelectedQuoteId] = useState<number | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);

  const { data: allQuotes, isLoading } = useQuery<Quote[]>({
    queryKey: ["/api/quotes"],
  });

  const jobQuotes = allQuotes?.filter(
    (q) => String(q.jobId) === String(jobId) || q.jobName === job.name
  ) || [];

  const acceptedQuotes = jobQuotes.filter(q => q.status === "accepted");
  const sentQuotes = jobQuotes.filter(q => q.status === "sent");
  const draftQuotes = jobQuotes.filter(q => q.status === "draft");

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Documents</h2>
        <Button onClick={() => setQuoteDrawerOpen(true)} data-testid="button-new-document">
          <Plus className="h-4 w-4 mr-2" />
          New Document
        </Button>
      </div>

      <Tabs defaultValue="quotes">
        <TabsList>
          <TabsTrigger value="quotes" data-testid="tab-doc-quotes">
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Quotes {jobQuotes.length > 0 && `(${jobQuotes.length})`}
          </TabsTrigger>
          <TabsTrigger value="invoices" data-testid="tab-doc-invoices">
            <Receipt className="h-4 w-4 mr-2" />
            Invoices
          </TabsTrigger>
          <TabsTrigger value="variations" data-testid="tab-doc-variations">
            <AlertTriangle className="h-4 w-4 mr-2" />
            Variations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="quotes" className="mt-4">
          {isLoading ? (
            <Card>
              <CardContent className="py-8">
                <div className="animate-pulse space-y-4">
                  <div className="h-20 bg-muted rounded"></div>
                  <div className="h-20 bg-muted rounded"></div>
                </div>
              </CardContent>
            </Card>
          ) : jobQuotes.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-12">
                <FileSpreadsheet className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium mb-2">No Quotes</h3>
                <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                  Create quotes from estimates to send to customers.
                </p>
                <Button variant="outline" onClick={() => setQuoteDrawerOpen(true)} data-testid="button-create-quote">
                  <FileSpreadsheet className="h-4 w-4 mr-2" />
                  Create Quote
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {acceptedQuotes.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Accepted</h3>
                  <div className="space-y-2">
                    {acceptedQuotes.map((quote) => (
                      <Card 
                        key={quote.id}
                        className="hover-elevate cursor-pointer"
                        onClick={() => {
                          setSelectedQuoteId(quote.id);
                          setDetailSheetOpen(true);
                        }}
                        data-testid={`doc-quote-${quote.id}`}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-green-500/10 rounded-lg">
                                <CheckCircle className="h-4 w-4 text-green-500" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-medium">{quote.title}</p>
                                  <Badge className={getStatusBadgeClass(quote.status)}>
                                    {quote.status}
                                  </Badge>
                                </div>
                                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <DollarSign className="h-3.5 w-3.5" />
                                    {formatCurrency(quote.total)}
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5" />
                                    {formatDate(quote.createdAt)}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedQuoteId(quote.id);
                                setDetailSheetOpen(true);
                              }}
                              data-testid={`button-view-doc-quote-${quote.id}`}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              View
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {sentQuotes.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Sent</h3>
                  <div className="space-y-2">
                    {sentQuotes.map((quote) => (
                      <Card 
                        key={quote.id}
                        className="hover-elevate cursor-pointer"
                        onClick={() => {
                          setSelectedQuoteId(quote.id);
                          setDetailSheetOpen(true);
                        }}
                        data-testid={`doc-quote-${quote.id}`}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-primary/10 rounded-lg">
                                <Send className="h-4 w-4 text-primary" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-medium">{quote.title}</p>
                                  <Badge className={getStatusBadgeClass(quote.status)}>
                                    {quote.status}
                                  </Badge>
                                </div>
                                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <DollarSign className="h-3.5 w-3.5" />
                                    {formatCurrency(quote.total)}
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5" />
                                    {formatDate(quote.createdAt)}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedQuoteId(quote.id);
                                setDetailSheetOpen(true);
                              }}
                              data-testid={`button-view-doc-quote-${quote.id}`}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              View
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

              {draftQuotes.length > 0 && (
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-2">Drafts</h3>
                  <div className="space-y-2">
                    {draftQuotes.map((quote) => (
                      <Card 
                        key={quote.id}
                        className="hover-elevate cursor-pointer"
                        onClick={() => {
                          setSelectedQuoteId(quote.id);
                          setDetailSheetOpen(true);
                        }}
                        data-testid={`doc-quote-${quote.id}`}
                      >
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between gap-4">
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-muted rounded-lg">
                                <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-medium">{quote.title}</p>
                                  <Badge className={getStatusBadgeClass(quote.status)}>
                                    {quote.status}
                                  </Badge>
                                </div>
                                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                  <span className="flex items-center gap-1">
                                    <DollarSign className="h-3.5 w-3.5" />
                                    {formatCurrency(quote.total)}
                                  </span>
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-3.5 w-3.5" />
                                    {formatDate(quote.createdAt)}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedQuoteId(quote.id);
                                setDetailSheetOpen(true);
                              }}
                              data-testid={`button-view-doc-quote-${quote.id}`}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              Open
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="invoices" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Receipt className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Invoices</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Invoices for this job will appear here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="variations" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <AlertTriangle className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Variations</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Change orders and variations will appear here.
              </p>
              <Button variant="outline" data-testid="button-create-variation">
                <Plus className="h-4 w-4 mr-2" />
                Create Variation
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <QuoteDrawer
        open={quoteDrawerOpen}
        onOpenChange={setQuoteDrawerOpen}
        jobId={jobId}
        jobName={job.name}
        customerName={job.customerName || undefined}
      />

      <QuoteDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        quoteId={selectedQuoteId}
        jobId={jobId}
      />
    </div>
  );
}
