import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, Calculator, FileSpreadsheet, Eye, DollarSign, Clock } from "lucide-react";
import type { JobtreadJob, Quote } from "@shared/schema";
import { QuoteDrawer } from "@/components/job-workflows/quote-drawer";
import { QuoteDetailSheet } from "./QuoteDetailSheet";

interface JobEstimatingTabProps {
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

export default function JobEstimatingTab({ jobId, job }: JobEstimatingTabProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedQuoteId, setSelectedQuoteId] = useState<number | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);

  const { data: allQuotes, isLoading } = useQuery<Quote[]>({
    queryKey: ["/api/quotes"],
  });

  const jobQuotes = allQuotes?.filter(
    (q) => String(q.jobId) === String(jobId) || q.jobName === job.name
  ) || [];

  if (isLoading) {
    return (
      <div className="p-4">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4"></div>
          <div className="h-32 bg-muted rounded"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Estimating</h2>
        <Button onClick={() => setDrawerOpen(true)} data-testid="button-new-estimate">
          <Plus className="h-4 w-4 mr-2" />
          New Estimate
        </Button>
      </div>

      {jobQuotes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Calculator className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No Estimates Yet</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              Create estimates using takeoff measurements and scope of work templates.
            </p>
            <Button variant="outline" onClick={() => setDrawerOpen(true)} data-testid="button-create-estimate">
              <FileSpreadsheet className="h-4 w-4 mr-2" />
              Create Estimate
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {jobQuotes.map((quote) => (
            <Card 
              key={quote.id} 
              className="hover-elevate cursor-pointer"
              onClick={() => {
                setSelectedQuoteId(quote.id);
                setDetailSheetOpen(true);
              }}
              data-testid={`quote-card-${quote.id}`}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="p-2 bg-primary/10 rounded-lg">
                      <FileSpreadsheet className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <p className="font-medium">{quote.title}</p>
                        <Badge className={getStatusBadgeClass(quote.status)}>
                          {quote.status}
                        </Badge>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-muted-foreground">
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
                    data-testid={`button-view-quote-${quote.id}`}
                  >
                    <Eye className="h-4 w-4 mr-1" />
                    Open
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <QuoteDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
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
