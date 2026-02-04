import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Ruler, 
  Plus, 
  Trash2, 
  Eye, 
  FileImage,
  Search,
  Clock,
  CheckCircle2
} from "lucide-react";
import type { Takeoff, InsertTakeoff, JobtreadJob, Quote } from "@shared/schema";

const takeoffFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  jobId: z.string().optional(),
  jobName: z.string().optional(),
  quoteId: z.string().optional(),
  notes: z.string().optional(),
});

type TakeoffFormData = z.infer<typeof takeoffFormSchema>;

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "completed":
      return "badge-gradient-success";
    case "in_progress":
      return "badge-gradient-warning";
    default:
      return "badge-gradient-muted";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "in_progress":
      return "In Progress";
    case "completed":
      return "Complete";
    default:
      return status;
  }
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

export default function TakeoffsPage() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("__all__");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [deletingTakeoff, setDeletingTakeoff] = useState<Takeoff | null>(null);

  const { data: takeoffs, isLoading } = useQuery<Takeoff[]>({
    queryKey: ["/api/takeoffs"],
  });

  const { data: jobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const { data: quotes } = useQuery<Quote[]>({
    queryKey: ["/api/quotes"],
  });

  const form = useForm<TakeoffFormData>({
    resolver: zodResolver(takeoffFormSchema),
    defaultValues: {
      name: "",
      jobId: "",
      jobName: "",
      quoteId: "",
      notes: "",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Partial<InsertTakeoff>) => {
      const response = await apiRequest("POST", "/api/takeoffs", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Takeoff created",
        description: "New digital takeoff has been created.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create takeoff.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/takeoffs/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/takeoffs"] });
      setDeletingTakeoff(null);
      toast({
        title: "Takeoff deleted",
        description: "Takeoff has been removed successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete takeoff.",
        variant: "destructive",
      });
    },
  });

  const handleOpenDialog = () => {
    form.reset({
      name: "",
      jobId: "",
      jobName: "",
      quoteId: "",
      notes: "",
    });
    setIsDialogOpen(true);
  };

  const handleJobSelect = (jobId: string) => {
    if (jobId === "__none__") {
      form.setValue("jobId", "");
      form.setValue("jobName", "");
    } else {
      const selectedJob = jobs?.find(j => j.jobtreadId === jobId);
      if (selectedJob) {
        form.setValue("jobId", selectedJob.jobtreadId);
        form.setValue("jobName", selectedJob.name);
      }
    }
  };

  const handleSubmit = (data: TakeoffFormData) => {
    const payload: Partial<InsertTakeoff> = {
      name: data.name,
      jobId: data.jobId || null,
      jobName: data.jobName || null,
      quoteId: data.quoteId ? parseInt(data.quoteId) : null,
      notes: data.notes || null,
      status: "in_progress",
    };

    createMutation.mutate(payload);
  };

  const filteredTakeoffs = useMemo(() => {
    if (!takeoffs) return [];
    
    let filtered = takeoffs;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(takeoff => 
        takeoff.name.toLowerCase().includes(query) ||
        takeoff.jobName?.toLowerCase().includes(query)
      );
    }

    if (statusFilter && statusFilter !== "__all__") {
      filtered = filtered.filter(takeoff => takeoff.status === statusFilter);
    }

    return filtered.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [takeoffs, searchQuery, statusFilter]);

  const totalTakeoffs = takeoffs?.length || 0;
  const inProgressCount = takeoffs?.filter(t => t.status === "in_progress").length || 0;
  const completedCount = takeoffs?.filter(t => t.status === "completed").length || 0;

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("__all__");
  };

  const hasFilters = searchQuery || (statusFilter && statusFilter !== "__all__");

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Digital Takeoffs</h1>
          <p className="text-muted-foreground">Measure and calculate quantities from construction plans</p>
        </div>
        <Button onClick={handleOpenDialog} data-testid="button-new-takeoff">
          <Plus className="h-4 w-4 mr-2" />
          New Takeoff
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="stat-card stat-card-primary">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Takeoffs</CardTitle>
            <div className="icon-gradient-primary h-9 w-9 rounded-md flex items-center justify-center">
              <Ruler className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="stat-value-premium" data-testid="text-total-takeoffs">{totalTakeoffs}</div>
            )}
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-warning">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <div className="icon-gradient-warning h-9 w-9 rounded-md flex items-center justify-center">
              <Clock className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="stat-value-premium" data-testid="text-in-progress-count">{inProgressCount}</div>
            )}
          </CardContent>
        </Card>

        <Card className="stat-card stat-card-success">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <div className="icon-gradient-success h-9 w-9 rounded-md flex items-center justify-center">
              <CheckCircle2 className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="stat-value-premium" data-testid="text-completed-count">{completedCount}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Takeoffs</CardTitle>
          <CardDescription>View and manage your digital takeoff measurements</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col sm:flex-row flex-wrap gap-3 mb-6">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search takeoffs..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-takeoffs"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]" data-testid="select-status-filter">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Statuses</SelectItem>
                <SelectItem value="draft">Draft</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="completed">Complete</SelectItem>
              </SelectContent>
            </Select>
            {hasFilters && (
              <Button variant="ghost" onClick={clearFilters} data-testid="button-clear-filters">
                Clear
              </Button>
            )}
          </div>

          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-5 w-3/4" />
                        <Skeleton className="h-4 w-1/2" />
                      </div>
                      <Skeleton className="h-5 w-20" />
                    </div>
                    <Skeleton className="h-4 w-1/3 mb-4" />
                    <div className="flex justify-end gap-2 pt-2 border-t border-border/50">
                      <Skeleton className="h-8 w-16" />
                      <Skeleton className="h-8 w-8" />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : filteredTakeoffs.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground">
              <div className="icon-gradient-muted h-16 w-16 rounded-full flex items-center justify-center mx-auto mb-4">
                <FileImage className="h-8 w-8" />
              </div>
              <p className="text-lg font-semibold text-foreground">No takeoffs found</p>
              <p className="text-sm mt-1">
                {hasFilters ? "Try adjusting your filters" : "Create your first takeoff to get started"}
              </p>
              {!hasFilters && (
                <Button onClick={handleOpenDialog} className="mt-4" data-testid="button-empty-new-takeoff">
                  <Plus className="h-4 w-4 mr-2" />
                  New Takeoff
                </Button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredTakeoffs.map((takeoff, index) => (
                <Card 
                  key={takeoff.id} 
                  className="card-lift" 
                  style={{ animationDelay: `${index * 50}ms` }}
                  data-testid={`card-takeoff-${takeoff.id}`}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold truncate" data-testid={`text-takeoff-name-${takeoff.id}`}>
                          {takeoff.name}
                        </h3>
                        {takeoff.jobName && (
                          <p className="text-sm text-muted-foreground truncate mt-1">
                            {takeoff.jobName}
                          </p>
                        )}
                      </div>
                      <Badge 
                        variant="outline"
                        className={getStatusBadgeClass(takeoff.status)} 
                        data-testid={`badge-status-${takeoff.id}`}
                      >
                        {getStatusLabel(takeoff.status)}
                      </Badge>
                    </div>
                    
                    <div className="flex items-center gap-4 text-xs text-muted-foreground mb-4">
                      <span>Created {formatDate(takeoff.createdAt)}</span>
                      {(takeoff as Takeoff & { measurementsCount?: number }).measurementsCount !== undefined && 
                        (takeoff as Takeoff & { measurementsCount?: number }).measurementsCount! > 0 && (
                        <span className="flex items-center gap-1">
                          <Ruler className="h-3 w-3" />
                          {(takeoff as Takeoff & { measurementsCount?: number }).measurementsCount} measurements
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/50">
                      <Button
                        variant="outline"
                        size="sm"
                        asChild
                        data-testid={`button-view-takeoff-${takeoff.id}`}
                      >
                        <Link href={`/takeoffs/${takeoff.id}`}>
                          <Eye className="h-4 w-4 mr-1" />
                          View
                        </Link>
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setDeletingTakeoff(takeoff)}
                        data-testid={`button-delete-takeoff-${takeoff.id}`}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent data-testid="dialog-create-takeoff">
          <DialogHeader>
            <DialogTitle>Create New Takeoff</DialogTitle>
            <DialogDescription>
              Start a new digital takeoff to measure quantities from construction plans.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input 
                        placeholder="Enter takeoff name" 
                        {...field} 
                        data-testid="input-takeoff-name"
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
                          <SelectValue placeholder="Select a job" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">No job selected</SelectItem>
                        {jobs?.map((job) => (
                          <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                            {job.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="quoteId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Link to Quote (Optional)</FormLabel>
                    <Select
                      value={field.value || "__none__"}
                      onValueChange={(val) => field.onChange(val === "__none__" ? "" : val)}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-quote">
                          <SelectValue placeholder="Select a quote" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">No quote selected</SelectItem>
                        {quotes?.map((quote) => (
                          <SelectItem key={quote.id} value={quote.id.toString()}>
                            {quote.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes (Optional)</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Add any notes about this takeoff..."
                        className="resize-none"
                        {...field}
                        data-testid="textarea-notes"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                  data-testid="button-cancel-create"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createMutation.isPending}
                  data-testid="button-submit-create"
                >
                  {createMutation.isPending ? "Creating..." : "Create Takeoff"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingTakeoff} onOpenChange={(open) => !open && setDeletingTakeoff(null)}>
        <AlertDialogContent data-testid="dialog-confirm-delete">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Takeoff</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deletingTakeoff?.name}"? This action cannot be undone
              and all measurements will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingTakeoff && deleteMutation.mutate(deletingTakeoff.id)}
              className="bg-destructive text-destructive-foreground"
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
