import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Receipt, FileSpreadsheet, AlertTriangle, DollarSign, Clock, CheckCircle, Send, Eye, FileText } from "lucide-react";
import type { JobtreadJob, Quote } from "@shared/schema";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface JobDocumentsTabProps {
  jobId: string;
  job: JobtreadJob;
}

const documentFormSchema = z.object({
  type: z.enum(["quote", "invoice", "variation"]),
  title: z.string().min(1, "Title is required"),
});

type DocumentFormData = z.infer<typeof documentFormSchema>;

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

export default function JobDocumentsTab({ jobId, job }: JobDocumentsTabProps) {
  const [, setLocation] = useLocation();
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const { toast } = useToast();

  const form = useForm<DocumentFormData>({
    resolver: zodResolver(documentFormSchema),
    defaultValues: {
      type: "quote",
      title: "",
    },
  });

  const { data: allQuotes, isLoading } = useQuery<Quote[]>({
    queryKey: ["/api/quotes"],
  });

  const jobQuotes = allQuotes?.filter(
    (q) => String(q.jobId) === String(jobId) || q.jobName === job.name
  ) || [];

  const acceptedQuotes = jobQuotes.filter(q => q.status === "accepted");
  const sentQuotes = jobQuotes.filter(q => q.status === "sent");
  const draftQuotes = jobQuotes.filter(q => q.status === "draft");

  const createQuoteMutation = useMutation({
    mutationFn: async (data: DocumentFormData) => {
      const payload = {
        jobId: Number(jobId),
        jobName: job.name,
        customerName: job.customerName || "",
        title: data.title,
        status: "draft",
        subtotal: 0,
        tax: 0,
        total: 0,
        lineItems: [],
      };
      return apiRequest("POST", "/api/quotes", payload);
    },
    onSuccess: async (response) => {
      const quote = await response.json();
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({
        title: "Quote Created",
        description: "Your new quote has been created.",
      });
      setCreateDialogOpen(false);
      form.reset();
      setLocation(`/documents/quotes/${quote.id}`);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create quote",
        variant: "destructive",
      });
    },
  });

  const createInvoiceMutation = useMutation({
    mutationFn: async (data: DocumentFormData) => {
      const payload = {
        jobId: Number(jobId),
        jobName: job.name,
        customerName: job.customerName || "",
        title: data.title,
        status: "draft",
        subtotal: 0,
        tax: 0,
        total: 0,
        lineItems: [],
        type: "invoice",
      };
      return apiRequest("POST", "/api/quotes", payload);
    },
    onSuccess: async (response) => {
      const invoice = await response.json();
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      toast({
        title: "Invoice Created",
        description: "Your new invoice has been created.",
      });
      setCreateDialogOpen(false);
      form.reset();
      setLocation(`/documents/quotes/${invoice.id}`);
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create invoice",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: DocumentFormData) => {
    if (data.type === "quote") {
      createQuoteMutation.mutate(data);
    } else if (data.type === "invoice") {
      createInvoiceMutation.mutate(data);
    } else {
      toast({
        title: "Coming Soon",
        description: "Variation creation is coming soon.",
      });
      setCreateDialogOpen(false);
    }
  };

  const openCreateDialog = (type: "quote" | "invoice" | "variation") => {
    form.reset({
      type,
      title: type === "quote" ? `Quote - ${job.name}` : type === "invoice" ? `Invoice - ${job.name}` : `Variation - ${job.name}`,
    });
    setCreateDialogOpen(true);
  };

  const isPending = createQuoteMutation.isPending || createInvoiceMutation.isPending;

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold">Documents</h2>
          <p className="text-sm text-muted-foreground">
            Quotes, invoices, and variations for this job
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => openCreateDialog("quote")} data-testid="button-new-quote">
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            New Quote
          </Button>
          <Button onClick={() => openCreateDialog("invoice")} data-testid="button-new-invoice">
            <Receipt className="h-4 w-4 mr-2" />
            New Invoice
          </Button>
        </div>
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
                <Button variant="outline" onClick={() => openCreateDialog("quote")} data-testid="button-create-quote">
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
                        onClick={() => setLocation(`/documents/quotes/${quote.id}`)}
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
                                setLocation(`/documents/quotes/${quote.id}`);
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
                        onClick={() => setLocation(`/documents/quotes/${quote.id}`)}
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
                                setLocation(`/documents/quotes/${quote.id}`);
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
                        onClick={() => setLocation(`/documents/quotes/${quote.id}`)}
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
                                setLocation(`/documents/quotes/${quote.id}`);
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
                Create invoices for completed work to bill your customers.
              </p>
              <Button onClick={() => openCreateDialog("invoice")} data-testid="button-create-invoice">
                <Receipt className="h-4 w-4 mr-2" />
                Create Invoice
              </Button>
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
              <Button variant="outline" onClick={() => openCreateDialog("variation")} data-testid="button-create-variation">
                <Plus className="h-4 w-4 mr-2" />
                Create Variation
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {form.watch("type") === "quote" ? "Create Quote" : 
               form.watch("type") === "invoice" ? "Create Invoice" : "Create Variation"}
            </DialogTitle>
            <DialogDescription>
              {form.watch("type") === "quote" 
                ? "Create a new quote to send to your customer." 
                : form.watch("type") === "invoice"
                ? "Create an invoice for completed work."
                : "Create a variation or change order."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Document Type</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-doc-type">
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="quote">Quote</SelectItem>
                        <SelectItem value="invoice">Invoice</SelectItem>
                        <SelectItem value="variation">Variation</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter document title" data-testid="input-doc-title" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setCreateDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending} data-testid="button-submit-doc">
                  {isPending ? "Creating..." : "Create"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
