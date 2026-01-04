import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Calculator,
  Plus,
  Eye,
  Clock,
  X,
  Loader2,
  DollarSign,
  ArrowRight,
} from "lucide-react";
import { Link } from "wouter";
import type { Quote, InsertQuote } from "@shared/schema";
import { QuoteDetailSheet } from "@/components/job-tabs/QuoteDetailSheet";

interface QuoteDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  jobName: string;
  customerName?: string;
}

const quoteFormSchema = z.object({
  title: z.string().min(1, "Quote title is required"),
});

type QuoteFormData = z.infer<typeof quoteFormSchema>;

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

function getStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "sent":
      return "Sent";
    case "accepted":
      return "Accepted";
    case "rejected":
      return "Rejected";
    case "expired":
      return "Expired";
    default:
      return status;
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

export function QuoteDrawer({
  open,
  onOpenChange,
  jobId,
  jobName,
  customerName,
}: QuoteDrawerProps) {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [selectedQuoteId, setSelectedQuoteId] = useState<number | null>(null);
  const [detailSheetOpen, setDetailSheetOpen] = useState(false);

  const { data: allQuotes, isLoading } = useQuery<Quote[]>({
    queryKey: ["/api/quotes"],
    enabled: open,
  });

  const jobQuotes = allQuotes?.filter(
    (q) => String(q.jobId) === String(jobId) || q.jobName === jobName
  ) || [];

  const form = useForm<QuoteFormData>({
    resolver: zodResolver(quoteFormSchema),
    defaultValues: {
      title: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Partial<InsertQuote>) => {
      const response = await apiRequest("POST", "/api/quotes", data);
      return response.json();
    },
    onSuccess: (newQuote) => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({
        title: "Quote Created",
        description: `Quote ${newQuote.quoteNumber} created. Click 'Open' to add line items.`,
      });
      form.reset();
      setShowForm(false);
      // Stay on job page - don't redirect
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create quote",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: QuoteFormData) => {
    createMutation.mutate({
      title: data.title,
      jobId: String(jobId),
      jobName: jobName,
      customerName: customerName || jobName,
      status: "draft",
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl p-0 flex flex-col">
        <SheetHeader className="p-6 pb-4 border-b shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <Calculator className="h-5 w-5 text-primary" />
              </div>
              <div>
                <SheetTitle data-testid="drawer-title-quote">
                  Quotes & Estimates
                </SheetTitle>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {jobName}
                </p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} data-testid="button-close-drawer">
              <X className="h-5 w-5" />
            </Button>
          </div>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6">
          {isLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : !showForm ? (
            <>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-medium">
                  {jobQuotes.length > 0 ? `${jobQuotes.length} Quote${jobQuotes.length !== 1 ? 's' : ''}` : 'No Quotes Yet'}
                </h3>
                <Button onClick={() => setShowForm(true)} size="sm" data-testid="button-create-quote">
                  <Plus className="h-4 w-4 mr-1" />
                  New Quote
                </Button>
              </div>

              {jobQuotes.length > 0 ? (
                <div className="space-y-3">
                  {jobQuotes.map((quote) => (
                    <Card key={quote.id} className="overflow-hidden">
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <h4 className="font-medium truncate">{quote.title}</h4>
                              <Badge className={getStatusBadgeClass(quote.status)}>
                                {getStatusLabel(quote.status)}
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
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setSelectedQuoteId(quote.id);
                                setDetailSheetOpen(true);
                              }}
                              data-testid={`button-view-quote-${quote.id}`}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              Open
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                      <Calculator className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium mb-2">No Quotes Yet</h3>
                    <p className="text-sm text-muted-foreground max-w-xs mb-4">
                      Create quotes with line items, materials, labor, and markup.
                      Link to takeoff measurements for automated calculations.
                    </p>
                    <Button onClick={() => setShowForm(true)} data-testid="button-create-first-quote">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Quote
                    </Button>
                  </CardContent>
                </Card>
              )}

              {jobQuotes.length > 0 && (
                <div className="pt-4 border-t mt-4">
                  <Button variant="outline" className="w-full" asChild data-testid="button-view-all-quotes">
                    <Link href="/quotes">
                      View All Quotes
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Link>
                  </Button>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Create New Quote</h3>
                <Button variant="ghost" size="sm" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
              </div>

              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="title"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Quote Title</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="e.g., Initial Estimate, Variation #1"
                            {...field}
                            data-testid="input-quote-title"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Card className="bg-muted/50">
                    <CardContent className="p-4">
                      <div className="text-sm space-y-1">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Job:</span>
                          <span className="font-medium">{jobName}</span>
                        </div>
                        {customerName && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Customer:</span>
                            <span className="font-medium">{customerName}</span>
                          </div>
                        )}
                      </div>
                    </CardContent>
                  </Card>

                  <Button
                    type="submit"
                    className="w-full"
                    disabled={createMutation.isPending}
                    data-testid="button-submit-quote"
                  >
                    {createMutation.isPending ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Creating...
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        Create Quote
                      </>
                    )}
                  </Button>
                </form>
              </Form>
            </div>
          )}
        </div>

        <div className="p-4 border-t shrink-0">
          <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)} data-testid="button-close">
            Close
          </Button>
        </div>
      </SheetContent>

      <QuoteDetailSheet
        open={detailSheetOpen}
        onOpenChange={setDetailSheetOpen}
        quoteId={selectedQuoteId}
        jobId={String(jobId)}
      />
    </Sheet>
  );
}
