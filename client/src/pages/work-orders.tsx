import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { 
  ClipboardList, 
  Plus, 
  Pencil, 
  Trash2, 
  Search, 
  Check,
  Clock,
  X,
  CalendarIcon,
  ChevronRight,
  User,
  MapPin,
  Play,
  AlertTriangle
} from "lucide-react";
import type { JobOrder, InsertJobOrder, JobtreadJob, Employee } from "@shared/schema";

const workOrderFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  jobId: z.string().min(1, "Job is required"),
  jobName: z.string().optional(),
  assignedToId: z.coerce.number().optional(),
  assignedToName: z.string().optional(),
  scheduledDate: z.date().optional(),
  estimatedHours: z.coerce.number().min(0).optional(),
  description: z.string().optional(),
  siteAddress: z.string().optional(),
  priority: z.enum(["low", "normal", "high", "urgent"]).default("normal"),
});

type WorkOrderFormData = z.infer<typeof workOrderFormSchema>;

function getStatusBadgeVariant(status: string): "outline" | "default" | "secondary" | "destructive" {
  switch (status) {
    case "draft":
      return "outline";
    case "scheduled":
      return "default";
    case "in_progress":
      return "secondary";
    case "completed":
      return "default";
    case "cancelled":
      return "destructive";
    default:
      return "outline";
  }
}

function getStatusBadgeClass(status: string): string {
  switch (status) {
    case "draft":
      return "";
    case "scheduled":
      return "badge-gradient-primary";
    case "in_progress":
      return "badge-gradient-warning";
    case "completed":
      return "badge-gradient-success";
    case "cancelled":
      return "badge-gradient-destructive";
    default:
      return "";
  }
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "draft":
      return "Draft";
    case "scheduled":
      return "Scheduled";
    case "in_progress":
      return "In Progress";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    default:
      return status;
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case "draft":
      return <Pencil className="h-3 w-3" />;
    case "scheduled":
      return <CalendarIcon className="h-3 w-3" />;
    case "in_progress":
      return <Play className="h-3 w-3" />;
    case "completed":
      return <Check className="h-3 w-3" />;
    case "cancelled":
      return <X className="h-3 w-3" />;
    default:
      return <Clock className="h-3 w-3" />;
  }
}

function getPriorityBadgeVariant(priority: string): "outline" | "default" | "secondary" | "destructive" {
  switch (priority) {
    case "low":
      return "secondary";
    case "normal":
      return "outline";
    case "high":
      return "default";
    case "urgent":
      return "destructive";
    default:
      return "outline";
  }
}

function getPriorityBadgeClass(priority: string): string {
  switch (priority) {
    case "low":
      return "";
    case "normal":
      return "";
    case "high":
      return "badge-gradient-warning";
    case "urgent":
      return "badge-gradient-destructive";
    default:
      return "";
  }
}

function getPriorityLabel(priority: string): string {
  switch (priority) {
    case "low":
      return "Low";
    case "normal":
      return "Normal";
    case "high":
      return "High";
    case "urgent":
      return "Urgent";
    default:
      return priority;
  }
}

function getPriorityIcon(priority: string) {
  switch (priority) {
    case "urgent":
      return <AlertTriangle className="h-3 w-3" />;
    case "high":
      return <AlertTriangle className="h-3 w-3" />;
    default:
      return null;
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

export default function WorkOrdersPage() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("__all__");
  const [employeeFilter, setEmployeeFilter] = useState<string>("__all__");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<JobOrder | null>(null);
  const [viewingOrder, setViewingOrder] = useState<JobOrder | null>(null);
  const [deletingOrder, setDeletingOrder] = useState<JobOrder | null>(null);

  const { data: workOrders, isLoading } = useQuery<JobOrder[]>({
    queryKey: ["/api/job-orders"],
  });

  const { data: jobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/jobs"],
  });

  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const form = useForm<WorkOrderFormData>({
    resolver: zodResolver(workOrderFormSchema),
    defaultValues: {
      title: "",
      jobId: "",
      jobName: "",
      assignedToId: undefined,
      assignedToName: "",
      scheduledDate: undefined,
      estimatedHours: undefined,
      description: "",
      siteAddress: "",
      priority: "normal",
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: Partial<InsertJobOrder>) => {
      const response = await apiRequest("POST", "/api/job-orders", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-orders"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Work Order created",
        description: "New work order has been saved.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create work order.",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertJobOrder> }) => {
      const response = await apiRequest("PATCH", `/api/job-orders/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-orders"] });
      setIsDialogOpen(false);
      setViewingOrder(null);
      setEditingOrder(null);
      form.reset();
      toast({
        title: "Work Order updated",
        description: "Work order has been updated successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update work order.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/job-orders/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-orders"] });
      setDeletingOrder(null);
      setViewingOrder(null);
      toast({
        title: "Work Order deleted",
        description: "Work order has been removed successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete work order.",
        variant: "destructive",
      });
    },
  });

  const handleOpenDialog = (order?: JobOrder) => {
    if (order) {
      setEditingOrder(order);
      form.reset({
        title: order.title,
        jobId: order.jobId || "",
        jobName: order.jobName || "",
        assignedToId: order.assignedToId || undefined,
        assignedToName: order.assignedToName || "",
        scheduledDate: order.scheduledDate ? new Date(order.scheduledDate) : undefined,
        estimatedHours: order.estimatedHours || undefined,
        description: order.description || "",
        siteAddress: order.siteAddress || "",
        priority: (order.priority as "low" | "normal" | "high" | "urgent") || "normal",
      });
    } else {
      setEditingOrder(null);
      form.reset({
        title: "",
        jobId: "",
        jobName: "",
        assignedToId: undefined,
        assignedToName: "",
        scheduledDate: undefined,
        estimatedHours: undefined,
        description: "",
        siteAddress: "",
        priority: "normal",
      });
    }
    setIsDialogOpen(true);
  };

  const handleJobSelect = (jobId: string) => {
    const selectedJob = jobs?.find(j => j.jobtreadId === jobId);
    if (selectedJob) {
      form.setValue("jobId", selectedJob.jobtreadId);
      form.setValue("jobName", selectedJob.name);
      if (selectedJob.address && !form.getValues("siteAddress")) {
        form.setValue("siteAddress", selectedJob.address);
      }
    }
  };

  const handleEmployeeSelect = (employeeId: string) => {
    if (employeeId === "__none__") {
      form.setValue("assignedToId", undefined);
      form.setValue("assignedToName", "");
    } else {
      const id = parseInt(employeeId, 10);
      const selectedEmployee = employees?.find(e => e.id === id);
      if (selectedEmployee) {
        form.setValue("assignedToId", selectedEmployee.id);
        form.setValue("assignedToName", `${selectedEmployee.firstName} ${selectedEmployee.lastName}`);
      }
    }
  };

  const handleSubmit = (data: WorkOrderFormData) => {
    const payload: Partial<InsertJobOrder> = {
      title: data.title,
      jobId: data.jobId,
      jobName: data.jobName || null,
      assignedToId: data.assignedToId || null,
      assignedToName: data.assignedToName || null,
      scheduledDate: data.scheduledDate || null,
      estimatedHours: data.estimatedHours || null,
      description: data.description || null,
      siteAddress: data.siteAddress || null,
      priority: data.priority,
      status: editingOrder?.status || "draft",
    };

    if (editingOrder) {
      updateMutation.mutate({ id: editingOrder.id, data: payload });
    } else {
      createMutation.mutate(payload);
    }
  };

  const handleRowClick = (order: JobOrder) => {
    setViewingOrder(order);
  };

  const filteredWorkOrders = useMemo(() => {
    if (!workOrders) return [];
    
    let filtered = workOrders;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(order => 
        order.orderNumber.toLowerCase().includes(query) ||
        order.title.toLowerCase().includes(query) ||
        (order.jobName && order.jobName.toLowerCase().includes(query)) ||
        (order.assignedToName && order.assignedToName.toLowerCase().includes(query))
      );
    }

    if (statusFilter && statusFilter !== "__all__") {
      filtered = filtered.filter(order => order.status === statusFilter);
    }

    if (employeeFilter && employeeFilter !== "__all__") {
      const empId = parseInt(employeeFilter, 10);
      filtered = filtered.filter(order => order.assignedToId === empId);
    }

    return filtered.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [workOrders, searchQuery, statusFilter, employeeFilter]);

  const totalOrders = workOrders?.length || 0;
  const scheduledCount = workOrders?.filter(o => o.status === "scheduled").length || 0;
  const inProgressCount = workOrders?.filter(o => o.status === "in_progress").length || 0;
  const completedCount = workOrders?.filter(o => o.status === "completed").length || 0;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Work Orders</h1>
          <p className="text-sm text-muted-foreground">Manage job orders and work assignments for field workers</p>
        </div>
        <Button onClick={() => handleOpenDialog()} data-testid="button-new-work-order">
          <Plus className="h-4 w-4 mr-2" />
          New Work Order
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="card-lift stat-card stat-card-accent">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <div className="icon-gradient-accent rounded-md p-2">
              <ClipboardList className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-total-orders">
              {isLoading ? <Skeleton className="h-9 w-16" /> : totalOrders}
            </div>
            <p className="text-xs text-muted-foreground mt-1">All work orders</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-primary">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Scheduled</CardTitle>
            <div className="icon-gradient-primary rounded-md p-2">
              <CalendarIcon className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-scheduled-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : scheduledCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Ready to start</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-warning">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">In Progress</CardTitle>
            <div className="icon-gradient-warning rounded-md p-2">
              <Play className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-in-progress-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : inProgressCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Currently active</p>
          </CardContent>
        </Card>

        <Card className="card-lift stat-card stat-card-success">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed</CardTitle>
            <div className="icon-gradient-success rounded-md p-2">
              <Check className="h-4 w-4" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold kpi-value" data-testid="text-completed-count">
              {isLoading ? <Skeleton className="h-9 w-16" /> : completedCount}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Finished orders</p>
          </CardContent>
        </Card>
      </div>

      <Card className="card-lift">
        <CardHeader className="pb-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle className="text-sm font-medium">All Work Orders</CardTitle>
            <div className="flex flex-wrap gap-2 items-center">
              <div className="relative flex-1 sm:flex-none">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input 
                  placeholder="Search orders..." 
                  className="pl-9 w-full sm:w-48"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  data-testid="input-search"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[130px]" data-testid="select-status-filter">
                  <SelectValue placeholder="All Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Status</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="scheduled">Scheduled</SelectItem>
                  <SelectItem value="in_progress">In Progress</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                </SelectContent>
              </Select>
              <Select value={employeeFilter} onValueChange={setEmployeeFilter}>
                <SelectTrigger className="w-[150px]" data-testid="select-employee-filter">
                  <SelectValue placeholder="All Workers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Workers</SelectItem>
                  {employees?.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id.toString()}>
                      {emp.firstName} {emp.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredWorkOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center" data-testid="empty-state">
              <div className="rounded-full bg-muted p-4 mb-4">
                <ClipboardList className="h-8 w-8 text-muted-foreground" />
              </div>
              <h3 className="font-medium text-lg mb-1">No work orders</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {searchQuery || statusFilter !== "__all__" || employeeFilter !== "__all__"
                  ? "No work orders match your filters" 
                  : "Get started by creating your first work order"}
              </p>
              {!searchQuery && statusFilter === "__all__" && employeeFilter === "__all__" && (
                <Button onClick={() => handleOpenDialog()} data-testid="button-empty-new-order">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Work Order
                </Button>
              )}
            </div>
          ) : (
            <div className="rounded-md border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="jt-table-header">
                    <TableHead className="font-medium">Order #</TableHead>
                    <TableHead className="font-medium">Title</TableHead>
                    <TableHead className="font-medium hidden md:table-cell">Job</TableHead>
                    <TableHead className="font-medium hidden lg:table-cell">Assigned To</TableHead>
                    <TableHead className="font-medium hidden sm:table-cell">Scheduled</TableHead>
                    <TableHead className="font-medium">Status</TableHead>
                    <TableHead className="font-medium hidden sm:table-cell">Priority</TableHead>
                    <TableHead className="w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredWorkOrders.map((order, index) => (
                    <TableRow 
                      key={order.id} 
                      className={cn(
                        "table-row-premium cursor-pointer hover:bg-muted/50 transition-colors",
                        `stagger-${Math.min(index + 1, 4)}`
                      )}
                      onClick={() => handleRowClick(order)}
                      data-testid={`row-work-order-${order.id}`}
                    >
                      <TableCell className="font-medium">
                        <span className="text-primary">{order.orderNumber}</span>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{order.title}</div>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        {order.jobName ? (
                          <span className="text-sm">{order.jobName}</span>
                        ) : (
                          <span className="text-muted-foreground text-sm">-</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {order.assignedToName ? (
                          <div className="flex items-center gap-2">
                            <User className="h-3 w-3 text-muted-foreground" />
                            <span className="text-sm">{order.assignedToName}</span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground text-sm">Unassigned</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        {formatDate(order.scheduledDate)}
                      </TableCell>
                      <TableCell>
                        <Badge 
                          variant={getStatusBadgeVariant(order.status)}
                          className={cn("flex items-center gap-1 w-fit", getStatusBadgeClass(order.status))}
                        >
                          {getStatusIcon(order.status)}
                          {getStatusLabel(order.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <Badge 
                          variant={getPriorityBadgeVariant(order.priority || "normal")}
                          className={cn("flex items-center gap-1 w-fit", getPriorityBadgeClass(order.priority || "normal"))}
                        >
                          {getPriorityIcon(order.priority || "normal")}
                          {getPriorityLabel(order.priority || "normal")}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <ChevronRight className="h-4 w-4 text-muted-foreground" />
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
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingOrder ? "Edit Work Order" : "Create Work Order"}</DialogTitle>
            <DialogDescription>
              {editingOrder ? "Update the work order details below." : "Fill in the details to create a new work order."}
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title *</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter work order title" {...field} data-testid="input-title" />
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
                    <FormLabel>Job *</FormLabel>
                    <Select onValueChange={handleJobSelect} value={field.value || ""}>
                      <FormControl>
                        <SelectTrigger data-testid="select-job">
                          <SelectValue placeholder="Select a job" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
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
                name="assignedToId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Assigned To</FormLabel>
                    <Select 
                      onValueChange={handleEmployeeSelect} 
                      value={field.value ? field.value.toString() : "__none__"}
                    >
                      <FormControl>
                        <SelectTrigger data-testid="select-assigned-to">
                          <SelectValue placeholder="Select a worker" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="__none__">Unassigned</SelectItem>
                        {employees?.filter(e => e.status === "active").map((emp) => (
                          <SelectItem key={emp.id} value={emp.id.toString()}>
                            {emp.firstName} {emp.lastName}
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
                name="scheduledDate"
                render={({ field }) => (
                  <FormItem className="flex flex-col">
                    <FormLabel>Scheduled Date</FormLabel>
                    <Popover>
                      <PopoverTrigger asChild>
                        <FormControl>
                          <Button
                            variant="outline"
                            className={cn(
                              "w-full pl-3 text-left font-normal",
                              !field.value && "text-muted-foreground"
                            )}
                            data-testid="button-scheduled-date"
                          >
                            {field.value ? format(field.value, "PPP") : "Select date"}
                            <CalendarIcon className="ml-auto h-4 w-4 opacity-50" />
                          </Button>
                        </FormControl>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar
                          mode="single"
                          selected={field.value}
                          onSelect={field.onChange}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="estimatedHours"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Estimated Hours</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        step="0.5"
                        placeholder="e.g., 4" 
                        {...field}
                        value={field.value ?? ""}
                        data-testid="input-estimated-hours" 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-priority">
                          <SelectValue placeholder="Select priority" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="siteAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Site Address</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Enter site address" 
                        className="resize-none" 
                        {...field} 
                        data-testid="input-site-address"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Work order description and instructions" 
                        className="resize-none min-h-[80px]" 
                        {...field} 
                        data-testid="input-description"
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
                  data-testid="button-cancel"
                >
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createMutation.isPending || updateMutation.isPending}
                  data-testid="button-save"
                >
                  {(createMutation.isPending || updateMutation.isPending) ? (
                    <>Saving...</>
                  ) : editingOrder ? (
                    "Update"
                  ) : (
                    "Create"
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={!!viewingOrder} onOpenChange={(open) => !open && setViewingOrder(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Work Order Details</DialogTitle>
            <DialogDescription>
              {viewingOrder?.orderNumber}
            </DialogDescription>
          </DialogHeader>
          {viewingOrder && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-muted-foreground">Title</p>
                  <p className="font-medium">{viewingOrder.title}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Job</p>
                  <p className="font-medium">{viewingOrder.jobName || "-"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Assigned To</p>
                  <p className="font-medium">{viewingOrder.assignedToName || "Unassigned"}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Scheduled Date</p>
                  <p className="font-medium">{formatDate(viewingOrder.scheduledDate)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Status</p>
                  <Badge 
                    variant={getStatusBadgeVariant(viewingOrder.status)}
                    className={cn("flex items-center gap-1 w-fit mt-1", getStatusBadgeClass(viewingOrder.status))}
                  >
                    {getStatusIcon(viewingOrder.status)}
                    {getStatusLabel(viewingOrder.status)}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Priority</p>
                  <Badge 
                    variant={getPriorityBadgeVariant(viewingOrder.priority || "normal")}
                    className={cn("flex items-center gap-1 w-fit mt-1", getPriorityBadgeClass(viewingOrder.priority || "normal"))}
                  >
                    {getPriorityIcon(viewingOrder.priority || "normal")}
                    {getPriorityLabel(viewingOrder.priority || "normal")}
                  </Badge>
                </div>
                {viewingOrder.estimatedHours && (
                  <div>
                    <p className="text-xs text-muted-foreground">Estimated Hours</p>
                    <p className="font-medium">{viewingOrder.estimatedHours}h</p>
                  </div>
                )}
                {viewingOrder.actualHours && (
                  <div>
                    <p className="text-xs text-muted-foreground">Actual Hours</p>
                    <p className="font-medium">{viewingOrder.actualHours}h</p>
                  </div>
                )}
              </div>
              
              {viewingOrder.siteAddress && (
                <div>
                  <p className="text-xs text-muted-foreground">Site Address</p>
                  <p className="text-sm flex items-start gap-2 mt-1">
                    <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
                    {viewingOrder.siteAddress}
                  </p>
                </div>
              )}
              
              {viewingOrder.description && (
                <div>
                  <p className="text-xs text-muted-foreground">Description</p>
                  <p className="text-sm mt-1 whitespace-pre-wrap">{viewingOrder.description}</p>
                </div>
              )}

              <DialogFooter className="gap-2">
                <Button 
                  variant="outline" 
                  size="sm"
                  onClick={() => setDeletingOrder(viewingOrder)}
                  data-testid="button-delete-order"
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Delete
                </Button>
                <Button 
                  size="sm"
                  onClick={() => {
                    setViewingOrder(null);
                    handleOpenDialog(viewingOrder);
                  }}
                  data-testid="button-edit-order"
                >
                  <Pencil className="h-4 w-4 mr-2" />
                  Edit
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deletingOrder} onOpenChange={(open) => !open && setDeletingOrder(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Work Order</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete work order "{deletingOrder?.orderNumber}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deletingOrder && deleteMutation.mutate(deletingOrder.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
