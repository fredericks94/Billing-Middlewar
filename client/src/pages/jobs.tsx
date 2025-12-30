import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Briefcase, 
  Star,
  Search,
  MapPin,
  User,
  Hash,
  RefreshCw
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useState, useMemo } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import type { JobtreadJob, FavoriteJob } from "@shared/schema";
import { useAuth } from "@/hooks/use-auth";

export default function JobsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const { user } = useAuth();
  
  const { data: jobs, isLoading: jobsLoading } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });
  
  const { data: favorites, isLoading: favoritesLoading } = useQuery<FavoriteJob[]>({
    queryKey: ["/api/jobs/favorites"],
    enabled: !!user,
  });
  
  const { data: jobtreadStatus } = useQuery<{ isConnected: boolean }>({
    queryKey: ["/api/jobtread/status"],
  });
  
  const syncJobsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/jobtread/sync-jobs");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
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
  });
  
  const removeFavoriteMutation = useMutation({
    mutationFn: async (jobId: string) => {
      const res = await apiRequest("DELETE", `/api/jobs/${encodeURIComponent(jobId)}/favorite`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs/favorites"] });
    },
  });
  
  const favoriteJobIds = useMemo(() => {
    return new Set(favorites?.map(f => f.jobId) || []);
  }, [favorites]);
  
  const filteredJobs = useMemo(() => {
    if (!jobs) return [];
    
    let filtered = jobs;
    
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = jobs.filter(job => 
        job.name.toLowerCase().includes(query) ||
        job.number?.toLowerCase().includes(query) ||
        job.customerName?.toLowerCase().includes(query) ||
        job.address?.toLowerCase().includes(query)
      );
    }
    
    return filtered.sort((a, b) => {
      const aIsFavorite = favoriteJobIds.has(a.jobtreadId);
      const bIsFavorite = favoriteJobIds.has(b.jobtreadId);
      
      if (aIsFavorite && !bIsFavorite) return -1;
      if (!aIsFavorite && bIsFavorite) return 1;
      
      return a.name.localeCompare(b.name);
    });
  }, [jobs, searchQuery, favoriteJobIds]);
  
  const toggleFavorite = (jobId: string) => {
    if (favoriteJobIds.has(jobId)) {
      removeFavoriteMutation.mutate(jobId);
    } else {
      addFavoriteMutation.mutate(jobId);
    }
  };
  
  const isLoading = jobsLoading || favoritesLoading;
  const hasJobs = jobs && jobs.length > 0;
  
  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Jobs</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage your construction projects
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {jobtreadStatus?.isConnected && (
            <Button 
              variant="outline" 
              size="sm"
              onClick={() => syncJobsMutation.mutate()}
              disabled={syncJobsMutation.isPending}
              data-testid="button-sync-jobs"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${syncJobsMutation.isPending ? 'animate-spin' : ''}`} />
              Sync Jobs
            </Button>
          )}
          <Badge variant="outline" className="text-xs">
            {jobs?.length || 0} Jobs
          </Badge>
        </div>
      </div>

      {hasJobs && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search jobs by name, number, customer, or address..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9"
            data-testid="input-search-jobs"
          />
        </div>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : !hasJobs && !jobtreadStatus?.isConnected ? (
        <Card className="shadow-premium">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-16 w-16 rounded-full icon-gradient-primary flex items-center justify-center mb-4">
              <Briefcase className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-semibold mb-2">Connect to JobTread</h2>
            <p className="text-muted-foreground max-w-md mb-6">
              Connect your JobTread account to view and manage your construction jobs.
              Go to Settings to set up the JobTread integration.
            </p>
          </CardContent>
        </Card>
      ) : !hasJobs && jobtreadStatus?.isConnected ? (
        <Card className="shadow-premium">
          <CardContent className="flex flex-col items-center justify-center py-16 text-center">
            <div className="h-16 w-16 rounded-full icon-gradient-primary flex items-center justify-center mb-4">
              <Briefcase className="h-8 w-8" />
            </div>
            <h2 className="text-xl font-semibold mb-2">No Jobs Found</h2>
            <p className="text-muted-foreground max-w-md mb-6">
              No jobs have been synced yet. Click "Sync Jobs" to fetch your jobs from JobTread.
            </p>
            <Button 
              onClick={() => syncJobsMutation.mutate()}
              disabled={syncJobsMutation.isPending}
              data-testid="button-sync-jobs-empty"
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${syncJobsMutation.isPending ? 'animate-spin' : ''}`} />
              Sync Jobs from JobTread
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredJobs.map((job) => {
            const isFavorite = favoriteJobIds.has(job.jobtreadId);
            const isToggling = addFavoriteMutation.isPending || removeFavoriteMutation.isPending;
            
            return (
              <Card key={job.jobtreadId} className="shadow-premium hover-elevate" data-testid={`card-job-${job.jobtreadId}`}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-medium truncate" data-testid={`text-job-name-${job.jobtreadId}`}>
                          {job.name}
                        </h3>
                        {job.status && (
                          <Badge 
                            variant={job.status === 'Active' ? 'default' : 'secondary'} 
                            className="text-xs"
                            data-testid={`badge-job-status-${job.jobtreadId}`}
                          >
                            {job.status}
                          </Badge>
                        )}
                        {isFavorite && (
                          <Badge variant="outline" className="text-xs border-yellow-500 text-yellow-600 dark:text-yellow-400">
                            Pinned
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
                        {job.number && (
                          <div className="flex items-center gap-1">
                            <Hash className="h-3 w-3" />
                            <span data-testid={`text-job-number-${job.jobtreadId}`}>{job.number}</span>
                          </div>
                        )}
                        {job.customerName && (
                          <div className="flex items-center gap-1">
                            <User className="h-3 w-3" />
                            <span data-testid={`text-job-customer-${job.jobtreadId}`}>{job.customerName}</span>
                          </div>
                        )}
                        {job.address && (
                          <div className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            <span className="truncate max-w-xs" data-testid={`text-job-address-${job.jobtreadId}`}>
                              {job.address}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => toggleFavorite(job.jobtreadId)}
                      disabled={isToggling || !user}
                      className={`toggle-elevate ${isFavorite ? 'toggle-elevated text-yellow-500' : ''}`}
                      title={isFavorite ? "Unpin job" : "Pin job"}
                      data-testid={`button-favorite-${job.jobtreadId}`}
                    >
                      <Star className={`h-5 w-5 ${isFavorite ? 'fill-current' : ''}`} />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
          
          {filteredJobs.length === 0 && searchQuery && (
            <Card className="shadow-premium">
              <CardContent className="py-8 text-center text-muted-foreground">
                No jobs match your search criteria.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
