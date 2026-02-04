import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  FileText, 
  Plus, 
  Pencil, 
  Trash2, 
  Search, 
  Send, 
  Check, 
  X,
  Clock,
  Eye
} from "lucide-react";
import type { Quote, InsertQuote, JobtreadJob } from "@shared/schema";

const quoteFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  customerName: z.string().min(1, "Customer name is required"),
  customerEmail: z.string().email("Invalid email").or(z.literal("")).optional(),
  customerPhone: z.string().optional(),
  customerAddress: z.string().optional(),
  jobId: z.string().optional(),
  jobName: z.string().optional(),
});

type QuoteFormData = z.infer<typeof quoteFormSchema>;

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "approved":
      return "badge-gradient-success";
    case "pending":
      return "badge-gradient-primary";
    case "declined":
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
    case "pending":
      return "Pending";
    case "approved":
      return "Approved";
    case "declined":
      return "Declined";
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

export default function QuotesPage() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("__all__");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingQuote, setEditingQuote] = useState<Quote | null>(null);
  const [deletingQuote, setDeletingQuote] = useState<Quote | null>(null);

  const { data: quotes, isLoading } = useQuery<Quote[]>({
    queryKey: ["/api/quotes"],
  });

  const { data: jobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const form = useForm<QuoteFormData>({
    resolver: zodResolver(quoteFormSchema),
    defaultValues: {
      title: "",
      customerName: "",
      customerEmail: "",
      customerPhone: "",
      customerAddress: "",
      jobId: "",
      jobName: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Partial<InsertQuote>) => {
      const response = await apiRequest("POST", "/api/quotes", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Quote created",
        description: "New quote has been saved as draft.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create quote.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertQuote> }) => {
      const response = await apiRequest("PATCH", `/api/quotes/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      setIsDialogOpen(false);
      setEditingQuote(null);
      form.reset();
      toast({
        title: "Quote updated",
        description: "Quote has been updated successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update quote.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/quotes/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/quotes"] });
      setDeletingQuote(null);
      toast({
        title: "Quote deleted",
        description: "Quote has been removed successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete quote.",
        variant: "destructive",
      });
    },
  });

  const handleOpenDialog = (quote?: Quote) => {
    if (quote) {
      setEditingQuote(quote);
      form.reset({
        title: quote.title,
        customerName: quote.customerName,
        customerEmail: quote.customerEmail || "",
        customerPhone: quote.customerPhone || "",
        customerAddress: quote.customerAddress || "",
        jobId: quote.jobId || "",
        jobName: quote.jobName || "",
      });
    } else {
      setEditingQuote(null);
      form.reset({
        title: "",
        customerName: "",
        customerEmail: "",
        customerPhone: "",
        customerAddress: "",
        jobId: "",
        jobName: "",
      });
    }
    setIsDialogOpen(true);
  };

  const handleJobSelect = (jobId: string) => {
    const selectedJob = jobs?.find(j => j.jobtreadId === jobId);
    if (selectedJob) {
      form.setValue("jobId", selectedJob.jobtreadId);
      form.setValue("jobName", selectedJob.name);
      if (selectedJob.customerName && !form.getValues("customerName")) {
        form.setValue("customerName", selectedJob.customerName);
      }
    } else if (jobId === "__none__") {
      form.setValue("jobId", "");
      form.setValue("jobName", "");
    }
  };

  const handleSubmit = (data: QuoteFormData) => {
    const payload: Partial<InsertQuote> = {
      title: data.title,
      customerName: data.customerName,
      customerEmail: data.customerEmail || null,
      customerPhone: data.customerPhone || null,
      customerAddress: data.customerAddress || null,
      jobId: data.jobId || null,
      jobName: data.jobName || null,
      status: "draft",
    };

    if (editingQuote) {
      updateMutation.mutate({ id: editingQuote.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const filteredQuotes = useMemo(() => {
    if (!quotes) return [];
    
    let filtered = quotes;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(quote => 
        quote.quoteNumber.toLowerCase().includes(query) ||
        quote.customerName.toLowerCase().includes(query) ||
        quote.title.toLowerCase().includes(query)
      );
    }

    if (statusFilter && statusFilter !== "__all__") {
      filtered = filtered.filter(quote => quote.status === statusFilter);
    }

    return filtered.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [quotes, searchQuery, statusFilter]);

  const totalQuotes = quotes?.length || 0;
  const draftCount = quotes?.filter(q => q.status === "draft").length || 0;
  const pendingCount = quotes?.filter(q => q.status === "pending").length || 0;
  const approvedCount = quotes?.filter(q => q.status === "approved").length || 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Quotes</h1>
          <p className="text-sm text-muted-foreground">View and manage customer quotes. Quotes can only be created from a job.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="card-lift stat-card stat-card-accent">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Quotes</CardTitle>
            <div className="icon-gradient-accent rounded-md p-2">
              <FileText className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-total-quotes">
              {isLoading ? <Skeleton className="h-9 w-16" /> : totalQuotes}
            </div>
            <p className="text-xs text-muted-foreground mt-1">All quotes</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Draft</CardTitle>
            <div className="icon-gradient-muted rounded-md p-2">
              <Pencil className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-draft-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : draftCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Pending completion</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-primary">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending</CardTitle>
            <div className="icon-gradient-primary rounded-md p-2">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-pending-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : pendingCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Awaiting response</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-success">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Approved</CardTitle>
            <div className="icon-gradient-success rounded-md p-2">
              <Check className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-approved-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : approvedCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Won quotes</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <CardTitle>All Quotes</CardTitle>
              <CardDescription>View and manage all customer quotes</CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by quote #, customer..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-quotes"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[150px]" data-testid="select-status-filter">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Statuses</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                  <SelectItem value="approved">Approved</SelectItem>
                  <SelectItem value="declined">Declined</SelectItem>
                </SelectContent>
              </Select>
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
          ) : filteredQuotes.length === 0 ? (
            <div className="p-12 text-center" data-testid="text-no-quotes">
              <div className="icon-gradient-muted rounded-full p-4 w-16 h-16 mx-auto mb-4 flex items-center justify-center">
                <FileText className="h-8 w-8" />
              </div>
              <p className="font-medium text-foreground">No quotes found</p>
              <p className="text-sm text-muted-foreground mt-1">Quotes can be created from within a job</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/30">
                    <TableHead className="font-semibold">Quote #</TableHead>
                    <TableHead className="font-semibold">To (Recipient)</TableHead>
                    <TableHead className="font-semibold hidden lg:table-cell">Job Address</TableHead>
                    <TableHead className="font-semibold text-right">Amount</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="font-semibold hidden md:table-cell">Issue Date</TableHead>
                    <TableHead className="font-semibold hidden md:table-cell">Expiry</TableHead>
                    <TableHead className="font-semibold text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredQuotes.map((quote) => (
                    <TableRow key={quote.id} className="table-row-premium" data-testid={`row-quote-${quote.id}`}>
                      <TableCell>
                        <Link 
                          href={`/quotes/${quote.id}`}
                          className="font-medium text-foreground hover:underline"
                          data-testid={`link-quote-${quote.id}`}
                        >
                          {quote.quoteNumber}
                        </Link>
                        <div className="text-xs text-muted-foreground">{quote.title}</div>
                      </TableCell>
                      <TableCell data-testid={`text-customer-${quote.id}`}>
                        <div>
                          <div className="font-medium">{quote.customerName}</div>
                          {quote.customerEmail && (
                            <div className="text-xs text-muted-foreground">{quote.customerEmail}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm text-muted-foreground max-w-[200px] truncate" title={quote.customerAddress || ""}>
                        {quote.customerAddress || "-"}
                      </TableCell>
                      <TableCell className="text-right font-semibold kpi-value" data-testid={`text-total-${quote.id}`}>
                        {formatCurrency(quote.total)}
                      </TableCell>
                      <TableCell>
                        <span 
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium ${getStatusBadgeClass(quote.status)}`}
                          data-testid={`badge-status-${quote.id}`}
                        >
                          {getStatusLabel(quote.status)}
                        </span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell" data-testid={`text-issue-date-${quote.id}`}>
                        {formatDate(quote.issueDate)}
                      </TableCell>
                      <TableCell className="hidden md:table-cell" data-testid={`text-expiry-date-${quote.id}`}>
                        {formatDate(quote.expiryDate)}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            asChild
                            data-testid={`button-view-${quote.id}`}
                          >
                            <Link href={`/quotes/${quote.id}`}>
                              <Eye className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleOpenDialog(quote)}
                            data-testid={`button-edit-${quote.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setDeletingQuote(quote)}
                            data-testid={`button-delete-${quote.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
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

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingQuote ? "Edit Quote" : "Create New Quote"}</DialogTitle>
            <DialogDescription>
              {editingQuote 
                ? "Update the quote details below." 
                : "Fill in the details to create a new quote."}
            </DialogDescription>
          </DialogHeader>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quote Title</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="e.g., Kitchen Renovation Quote" 
                        {...field} 
                        data-testid="input-quote-title"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="customerName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Customer Name</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Customer name" 
                        {...field} 
                        data-testid="input-customer-name"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="customerEmail"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input 
                          type="email"
                          placeholder="email@example.com" 
                          {...field} 
                          data-testid="input-customer-email"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="customerPhone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Phone number" 
                          {...field} 
                          data-testid="input-customer-phone"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="customerAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Customer address" 
                        {...field} 
                        data-testid="input-customer-address"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="jobId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Link to Job (Optional)</FormLabel>
                    <Select
                      value={field.value || "__none__"}
                      onValueChange={handleJobSelect}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-job">
                          <SelectValue placeholder="Select a job..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">No job selected</SelectItem>
                        {jobs?.map((job) => (
                          <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                            {job.number ? `${job.number} - ` : ""}{job.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-save-quote"
                >
                  {createMutation.isPending || updateMutation.isPending
                    ? "Saving..."
                    : editingQuote
                    ? "Update Quote"
                    : "Save as Draft"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingQuote} onOpenChange={() => setDeletingQuote(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Quote</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete quote "{deletingQuote?.quoteNumber}"? 
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingQuote && deleteMutation.mutate(deletingQuote.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
