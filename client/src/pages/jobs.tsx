import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { 
  Briefcase, 
  Star,
  Search,
  MapPin,
  Building2,
  RefreshCw,
  Eye,
  Plus,
  ArrowRight
} from "lucide-react";
import type { JobtreadJob, FavoriteJob } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

function getStatusBadgeClass(status: string | null): string {
  if (!status) return "";
  const s = status.toLowerCase();
  if (s === "active" || s === "in progress") return "badge-gradient-success";
  if (s === "completed" || s === "closed") return "badge-gradient-accent";
  if (s === "pending" || s === "on hold") return "badge-gradient-warning";
  if (s === "cancelled" || s === "lost") return "badge-gradient-destructive";
  return "badge-gradient-primary";
}

export default function JobsPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, navigate] = useLocation();
  
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("__all__");
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  
  const [showAddJobDialog, setShowAddJobDialog] = useState(false);
  const [newJobName, setNewJobName] = useState("");
  const [newJobCustomer, setNewJobCustomer] = useState("");
  const [newJobAddress, setNewJobAddress] = useState("");

  const { data: jobs, isLoading: jobsLoading } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const { data: favorites, isLoading: favoritesLoading } = useQuery<FavoriteJob[]>({
    queryKey: ["/api/jobs/favorites"],
    enabled: !!user,
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/scheduler/sync-jobtread");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      toast({
        title: "Sync Started",
        description: "JobTread data is being synced.",
      });
    },
    onError: (error) => {
      toast({
        title: "Sync Failed",
        description: error.message || "Failed to sync JobTread data.",
        variant: "destructive",
      });
    },
  });

  const addFavoriteMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await apiRequest("POST", `/api/jobs/${encodeURIComponent(jobId)}/favorite`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs/favorites"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add favorite.",
        variant: "destructive",
      });
    },
  });

  const removeFavoriteMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await apiRequest("DELETE", `/api/jobs/${encodeURIComponent(jobId)}/favorite`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs/favorites"] });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to remove favorite.",
        variant: "destructive",
      });
    },
  });

  const createJobMutation = useMutation({
    mutationFn: async (data: { name: string; customerName: string; address: string }) => {
      const res = await apiRequest("POST", "/api/jobs", data);
      return res.json();
    },
    onSuccess: (newJob: JobtreadJob) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      setShowAddJobDialog(false);
      setNewJobName("");
      setNewJobCustomer("");
      setNewJobAddress("");
      toast({
        title: "Job Created",
        description: `${newJob.name} has been created successfully.`,
      });
      navigate(`/jobs/${newJob.jobtreadId}`);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create job.",
        variant: "destructive",
      });
    },
  });

  const handleCreateJob = () => {
    if (!newJobName.trim()) {
      toast({
        title: "Error",
        description: "Job name is required.",
        variant: "destructive",
      });
      return;
    }
    createJobMutation.mutate({
      name: newJobName.trim(),
      customerName: newJobCustomer.trim(),
      address: newJobAddress.trim(),
    });
  };

  const favoriteJobIds = useMemo(() => {
    return new Set(favorites?.map(f => f.jobId) || []);
  }, [favorites]);

  const uniqueStatuses = useMemo(() => {
    if (!jobs) return [];
    const statuses = new Set<string>();
    jobs.forEach(job => {
      if (job.status) statuses.add(job.status);
    });
    return Array.from(statuses).sort();
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    if (!jobs) return [];
    
    let filtered = jobs;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(job => 
        job.name.toLowerCase().includes(query) ||
        job.number?.toLowerCase().includes(query) ||
        job.customerName?.toLowerCase().includes(query)
      );
    }

    if (statusFilter && statusFilter !== "__all__") {
      filtered = filtered.filter(job => job.status === statusFilter);
    }

    if (showFavoritesOnly) {
      filtered = filtered.filter(job => favoriteJobIds.has(job.jobtreadId));
    }

    return filtered.sort((a, b) => {
      const aIsFavorite = favoriteJobIds.has(a.jobtreadId);
      const bIsFavorite = favoriteJobIds.has(b.jobtreadId);
      if (aIsFavorite && !bIsFavorite) return -1;
      if (!aIsFavorite && bIsFavorite) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [jobs, searchQuery, statusFilter, showFavoritesOnly, favoriteJobIds]);

  const toggleFavorite = (jobId: string) => {
    if (favoriteJobIds.has(jobId)) {
      removeFavoriteMutation.mutate(jobId);
    } else {
      addFavoriteMutation.mutate(jobId);
    }
  };

  const isLoading = jobsLoading || favoritesLoading;

  const totalJobs = jobs?.length || 0;
  const activeJobs = jobs?.filter(j => j.status?.toLowerCase() === "active").length || 0;
  const favoritesCount = favoriteJobIds.size;

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("__all__");
    setShowFavoritesOnly(false);
  };

  const hasFilters = searchQuery || (statusFilter && statusFilter !== "__all__") || showFavoritesOnly;

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in gradient-mesh min-h-full">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Jobs</h1>
          <p className="text-sm text-muted-foreground">Manage your construction projects</p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            onClick={() => setShowAddJobDialog(true)}
            className="btn-primary-glow"
            data-testid="button-add-job"
          >
            <Plus className="h-4 w-4 mr-2" />
            Add New
          </Button>
          <Button 
            variant="outline"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            data-testid="button-refresh-jobs"
          >
            <RefreshCw className={`h-4 w-4 mr-2 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
            Sync JobTread
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="premium-card-elevated dark:glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Jobs</CardTitle>
            <div className="h-8 w-8 rounded-md icon-gradient-primary flex items-center justify-center neon-glow-sm">
              <Briefcase className="h-4 w-4 text-white" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-3xl font-bold neon-text" data-testid="text-total-jobs">{totalJobs}</div>
            )}
          </CardContent>
        </Card>

        <Card className="premium-card-elevated dark:glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Jobs</CardTitle>
            <div className="h-8 w-8 rounded-md icon-gradient-success flex items-center justify-center neon-glow-sm">
              <Building2 className="h-4 w-4 text-white" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-3xl font-bold text-green-600 dark:text-green-400" data-testid="text-active-jobs">{activeJobs}</div>
            )}
          </CardContent>
        </Card>

        <Card className="premium-card-elevated dark:glass-card">
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Favorites</CardTitle>
            <div className="h-8 w-8 rounded-md icon-gradient-warning flex items-center justify-center neon-glow-sm">
              <Star className="h-4 w-4 text-white" />
            </div>
          </CardHeader>
          <CardContent>
            {isLoading ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-3xl font-bold text-yellow-600 dark:text-yellow-400" data-testid="text-favorites-count">{favoritesCount}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card className="premium-card dark:glass-card">
        <CardHeader className="pb-4">
          <div className="flex flex-col lg:flex-row lg:items-center gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, number, or customer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search-jobs"
              />
            </div>
            
            <div className="flex flex-wrap items-center gap-4">
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-[160px]" data-testid="select-status-filter">
                  <SelectValue placeholder="All Statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">All Statuses</SelectItem>
                  {uniqueStatuses.map((status) => (
                    <SelectItem key={status} value={status}>{status}</SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <div className="flex items-center gap-2">
                <Switch
                  id="favorites-toggle"
                  checked={showFavoritesOnly}
                  onCheckedChange={setShowFavoritesOnly}
                  data-testid="switch-favorites-only"
                />
                <Label htmlFor="favorites-toggle" className="text-sm cursor-pointer">
                  Favorites only
                </Label>
              </div>

              {hasFilters && (
                <Button variant="ghost" size="sm" onClick={clearFilters} data-testid="button-clear-filters">
                  Clear filters
                </Button>
              )}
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
          ) : filteredJobs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
                <Briefcase className="h-8 w-8 text-muted-foreground" />
              </div>
              <h2 className="text-xl font-semibold mb-2" data-testid="text-empty-title">
                {hasFilters ? "No matching jobs" : "No jobs found"}
              </h2>
              <p className="text-muted-foreground max-w-md mb-4" data-testid="text-empty-description">
                {hasFilters 
                  ? "Try adjusting your search or filters." 
                  : "Click Refresh to sync jobs from JobTread."
                }
              </p>
              {hasFilters && (
                <Button variant="outline" onClick={clearFilters} data-testid="button-clear-filters-empty">
                  Clear filters
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="jt-table-header">
                    <TableHead className="w-12"></TableHead>
                    <TableHead className="font-semibold">Job Number</TableHead>
                    <TableHead className="font-semibold">Job Name</TableHead>
                    <TableHead className="font-semibold">Customer</TableHead>
                    <TableHead className="font-semibold">Status</TableHead>
                    <TableHead className="font-semibold">Address</TableHead>
                    <TableHead className="w-20 font-semibold">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredJobs.map((job) => {
                    const isFavorite = favoriteJobIds.has(job.jobtreadId);
                    const isToggling = addFavoriteMutation.isPending || removeFavoriteMutation.isPending;

                    return (
                      <TableRow 
                        key={job.jobtreadId} 
                        className="jt-data-row group cursor-pointer hover:bg-muted/50 transition-colors" 
                        data-testid={`row-job-${job.jobtreadId}`}
                        onClick={() => navigate(`/jobs/${job.jobtreadId}`)}
                      >
                        <TableCell onClick={(e) => e.stopPropagation()}>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => toggleFavorite(job.jobtreadId)}
                            disabled={isToggling || !user}
                            className="transition-all duration-200"
                            title={isFavorite ? "Remove from favorites" : "Add to favorites"}
                            data-testid={`button-favorite-${job.jobtreadId}`}
                          >
                            <Star className={`h-4 w-4 transition-all duration-200 ${isFavorite ? 'fill-yellow-500 text-yellow-500' : 'text-muted-foreground'}`} />
                          </Button>
                        </TableCell>
                        <TableCell className="font-medium" data-testid={`text-job-number-${job.jobtreadId}`}>
                          {job.number || "-"}
                        </TableCell>
                        <TableCell data-testid={`text-job-name-${job.jobtreadId}`}>
                          <span className="text-primary font-medium">{job.name}</span>
                        </TableCell>
                        <TableCell data-testid={`text-job-customer-${job.jobtreadId}`}>
                          {job.customerName || "-"}
                        </TableCell>
                        <TableCell>
                          {job.status ? (
                            <Badge 
                              variant="outline"
                              className={getStatusBadgeClass(job.status)}
                              data-testid={`badge-status-${job.jobtreadId}`}
                            >
                              {job.status}
                            </Badge>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          {job.address ? (
                            <div className="flex items-center gap-1 text-sm text-muted-foreground max-w-xs truncate">
                              <MapPin className="h-3 w-3 flex-shrink-0" />
                              <span className="truncate" data-testid={`text-job-address-${job.jobtreadId}`}>
                                {job.address}
                              </span>
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={(e) => e.stopPropagation()}
                              asChild
                              data-testid={`button-view-${job.jobtreadId}`}
                            >
                              <Link href={`/jobs/${job.jobtreadId}`}>
                                <Eye className="h-4 w-4" />
                              </Link>
                            </Button>
                            <ArrowRight className="h-4 w-4 text-primary opacity-0 group-hover:opacity-100 mr-2 group-hover:mr-0 group-hover:ml-1 transition-all duration-200" />
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showAddJobDialog} onOpenChange={setShowAddJobDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Create New Job</DialogTitle>
            <DialogDescription>
              Enter the job details to create a new project.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="job-name">Job Name *</Label>
              <Input
                id="job-name"
                placeholder="e.g., 123 Main Street Renovation"
                value={newJobName}
                onChange={(e) => setNewJobName(e.target.value)}
                data-testid="input-new-job-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="customer-name">Customer Name</Label>
              <Input
                id="customer-name"
                placeholder="e.g., John Smith"
                value={newJobCustomer}
                onChange={(e) => setNewJobCustomer(e.target.value)}
                data-testid="input-new-job-customer"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="job-address">Address</Label>
              <Input
                id="job-address"
                placeholder="e.g., 123 Main Street, Sydney NSW 2000"
                value={newJobAddress}
                onChange={(e) => setNewJobAddress(e.target.value)}
                data-testid="input-new-job-address"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowAddJobDialog(false)}
              data-testid="button-cancel-new-job"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateJob}
              disabled={createJobMutation.isPending || !newJobName.trim()}
              data-testid="button-create-job"
            >
              {createJobMutation.isPending ? "Creating..." : "Create Job"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
