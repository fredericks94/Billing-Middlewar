import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "wouter";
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
import { Textarea } from "@/components/ui/textarea";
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
  Ruler,
  Plus,
  FileImage,
  Eye,
  Clock,
  CheckCircle2,
  Upload,
  ArrowRight,
  X,
} from "lucide-react";
import type { Takeoff, InsertTakeoff } from "@shared/schema";

interface TakeoffDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: number;
  jobName: string;
  jobtreadId?: string;
}

const takeoffFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  notes: z.string().optional(),
});

type TakeoffFormData = z.infer<typeof takeoffFormSchema>;

function getStatusBadgeVariant(status: string): "default" | "secondary" | "outline" {
  switch (status) {
    case "completed":
      return "default";
    case "in_progress":
      return "secondary";
    default:
      return "outline";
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

export function TakeoffDrawer({
  open,
  onOpenChange,
  jobId,
  jobName,
  jobtreadId,
}: TakeoffDrawerProps) {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);

  const { data: allTakeoffs, isLoading } = useQuery<Takeoff[]>({
    queryKey: ["/api/takeoffs"],
    enabled: open,
  });

  const jobTakeoffs = allTakeoffs?.filter(
    (t) => t.jobId === jobtreadId || t.jobId === String(jobId)
  ) || [];

  const form = useForm<TakeoffFormData>({
    resolver: zodResolver(takeoffFormSchema),
    defaultValues: {
      name: "",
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
      setShowForm(false);
      form.reset();
      toast({
        title: "Takeoff Created",
        description: "New digital takeoff has been created for this job.",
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

  const handleSubmit = (data: TakeoffFormData) => {
    const payload: Partial<InsertTakeoff> = {
      name: data.name,
      jobId: jobtreadId || String(jobId),
      jobName: jobName,
      notes: data.notes || null,
      status: "in_progress",
    };

    createMutation.mutate(payload);
  };

  const handleClose = () => {
    setShowForm(false);
    form.reset();
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="pb-4 border-b">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
              <Ruler className="h-5 w-5 text-primary" />
            </div>
            <div className="flex-1">
              <SheetTitle className="text-left">Digital Takeoffs</SheetTitle>
              <p className="text-sm text-muted-foreground text-left">{jobName}</p>
            </div>
          </div>
        </SheetHeader>

        <div className="py-6 space-y-6">
          {!showForm ? (
            <>
              <div className="flex items-center justify-between">
                <h3 className="font-medium">Job Takeoffs</h3>
                <Button
                  size="sm"
                  onClick={() => setShowForm(true)}
                  data-testid="button-new-takeoff"
                >
                  <Plus className="h-4 w-4 mr-1" />
                  New Takeoff
                </Button>
              </div>

              {isLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
              ) : jobTakeoffs.length > 0 ? (
                <div className="space-y-3">
                  {jobTakeoffs.map((takeoff) => (
                    <Card
                      key={takeoff.id}
                      className="hover-elevate"
                      data-testid={`card-takeoff-${takeoff.id}`}
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 flex-1 min-w-0">
                            <div className="h-10 w-10 rounded-md bg-muted flex items-center justify-center shrink-0">
                              <FileImage className="h-5 w-5 text-muted-foreground" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p
                                className="font-medium truncate"
                                data-testid={`text-takeoff-name-${takeoff.id}`}
                              >
                                {takeoff.name}
                              </p>
                              <div className="flex items-center gap-2 mt-1 flex-wrap">
                                <Badge
                                  variant={getStatusBadgeVariant(takeoff.status || "draft")}
                                  className="text-xs"
                                  data-testid={`badge-takeoff-status-${takeoff.id}`}
                                >
                                  {takeoff.status === "in_progress" && (
                                    <Clock className="h-3 w-3 mr-1" />
                                  )}
                                  {takeoff.status === "completed" && (
                                    <CheckCircle2 className="h-3 w-3 mr-1" />
                                  )}
                                  {getStatusLabel(takeoff.status || "draft")}
                                </Badge>
                                <span className="text-xs text-muted-foreground">
                                  {formatDate(takeoff.createdAt)}
                                </span>
                              </div>
                              {takeoff.notes && (
                                <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                  {takeoff.notes}
                                </p>
                              )}
                            </div>
                          </div>
                          <Link href={`/takeoff-viewer/${takeoff.id}`}>
                            <Button
                              size="sm"
                              variant="outline"
                              data-testid={`button-view-takeoff-${takeoff.id}`}
                            >
                              <Eye className="h-4 w-4 mr-1" />
                              Open
                            </Button>
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <Card>
                  <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                      <Upload className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium mb-2">No Takeoffs Yet</h3>
                    <p className="text-sm text-muted-foreground max-w-xs mb-4">
                      Upload PDF plans to start measuring. Scale calibration, length, area,
                      and count tools will be available.
                    </p>
                    <Button onClick={() => setShowForm(true)} data-testid="button-create-first-takeoff">
                      <Plus className="h-4 w-4 mr-2" />
                      Create Takeoff
                    </Button>
                  </CardContent>
                </Card>
              )}

              {jobTakeoffs.length > 0 && (
                <div className="pt-4 border-t">
                  <Link href="/takeoffs">
                    <Button variant="outline" className="w-full" data-testid="button-view-all-takeoffs">
                      View All Takeoffs
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </Button>
                  </Link>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-medium">New Takeoff</h3>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => {
                    setShowForm(false);
                    form.reset();
                  }}
                  data-testid="button-cancel-form"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Takeoff Name</FormLabel>
                        <FormControl>
                          <Input
                            placeholder={`${jobName} - Plans`}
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
                    name="notes"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Notes (Optional)</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="Add any notes about this takeoff..."
                            rows={3}
                            {...field}
                            data-testid="input-takeoff-notes"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="flex gap-2 pt-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setShowForm(false);
                        form.reset();
                      }}
                      data-testid="button-cancel-takeoff"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1"
                      disabled={createMutation.isPending}
                      data-testid="button-submit-takeoff"
                    >
                      {createMutation.isPending ? "Creating..." : "Create Takeoff"}
                    </Button>
                  </div>
                </form>
              </Form>

              <Card className="bg-muted/50">
                <CardContent className="p-4">
                  <p className="text-sm text-muted-foreground">
                    After creating the takeoff, you'll be able to upload PDF plans and start
                    measuring areas, lengths, and counts directly on the plans.
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
