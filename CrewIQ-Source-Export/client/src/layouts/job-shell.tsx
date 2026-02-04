import { useState, useEffect, lazy, Suspense, ComponentType, useMemo } from "react";
import { useLocation, useRoute, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useViewAsRole } from "@/contexts/view-as-role-context";
import { 
  Loader2, 
  ArrowLeft, 
  MapPin, 
  Building2,
  LayoutDashboard,
  Calculator,
  DollarSign,
  FileText,
  FolderOpen,
  Clock,
  Settings
} from "lucide-react";
import type { JobtreadJob } from "@shared/client-schema";

// Consolidated tab components - reduced from 12 to 7 main tabs
const JobOverviewTab = lazy(() => import("@/components/job-tabs/job-overview-tab"));
const JobEstimatingTab = lazy(() => import("@/components/job-tabs/job-estimating-tab"));
const JobBudgetTab = lazy(() => import("@/components/job-tabs/job-budget-tab"));
const JobDocumentsTab = lazy(() => import("@/components/job-tabs/job-documents-tab")); // Includes Orders
const JobFilesTab = lazy(() => import("@/components/job-tabs/job-files-tab"));
const JobTimeTab = lazy(() => import("@/components/job-tabs/job-time-tab")); // Includes Schedule
const JobSettingsTab = lazy(() => import("@/components/job-tabs/job-settings-tab"));

function TabLoadingFallback() {
  return (
    <div className="flex items-center justify-center h-full min-h-[300px]">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}

// Canonical tab IDs - consolidated from 12 to 7 main tabs
type JobTab = "overview" | "estimating" | "budget" | "documents" | "files" | "time" | "settings";

const tabConfig: { id: JobTab; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "estimating", label: "Estimating", icon: Calculator },
  { id: "budget", label: "Budget", icon: DollarSign },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "files", label: "Files", icon: FolderOpen },
  { id: "time", label: "Time", icon: Clock },
  { id: "settings", label: "Settings", icon: Settings },
];

const FIELD_WORKER_ALLOWED_TABS: JobTab[] = ["overview", "files", "time"];

// Legacy path mappings for URL normalization
const LEGACY_PATH_MAPPINGS: Record<string, JobTab> = {
  "/takeoffs": "estimating",
  "/orders": "documents",
  "/schedule": "time",
  "/logs": "overview",
  "/messages": "overview",
  "/scope": "estimating",
  "/tasks": "overview",
};

function getTabFromPath(pathname: string): JobTab {
  // Check for legacy paths first and map to canonical tabs
  for (const [legacyPath, canonicalTab] of Object.entries(LEGACY_PATH_MAPPINGS)) {
    if (pathname.includes(legacyPath)) return canonicalTab;
  }
  
  // Match canonical tab paths
  if (pathname.includes("/estimating")) return "estimating";
  if (pathname.includes("/budget")) return "budget";
  if (pathname.includes("/documents")) return "documents";
  if (pathname.includes("/files")) return "files";
  if (pathname.includes("/time")) return "time";
  if (pathname.includes("/settings")) return "settings";
  return "overview";
}

// Check if a path is a legacy path that needs URL normalization
function isLegacyPath(pathname: string): boolean {
  return Object.keys(LEGACY_PATH_MAPPINGS).some(legacyPath => pathname.includes(legacyPath));
}

const CONSTRUCTION_STATUSES = [
  { key: "Lead", color: "red" },
  { key: "Estimating", color: "orange" },
  { key: "Needs Estimate", color: "amber" },
  { key: "Quoted", color: "yellow" },
  { key: "Sold", color: "green" },
  { key: "Complete", color: "cyan" },
] as const;

const STATUS_MAP: Record<string, string> = {
  "created": "Lead",
  "pending": "Estimating",
  "approved": "Sold",
  "closed": "Complete",
};

function mapJobStatus(status: string | null): string {
  if (!status) return "Estimating";
  const lowerStatus = status.toLowerCase();
  if (STATUS_MAP[lowerStatus]) {
    return STATUS_MAP[lowerStatus];
  }
  const matchedStatus = CONSTRUCTION_STATUSES.find(
    s => s.key.toLowerCase() === lowerStatus
  );
  return matchedStatus ? matchedStatus.key : "Estimating";
}

function getStatusColor(status: string | null): string {
  const mappedStatus = mapJobStatus(status);
  const statusConfig = CONSTRUCTION_STATUSES.find(s => s.key === mappedStatus);
  return statusConfig?.color || "gray";
}

function getStatusBadgeClass(status: string | null): string {
  const color = getStatusColor(status);
  const colorMap: Record<string, string> = {
    red: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
    orange: "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300",
    amber: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
    yellow: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300",
    green: "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300",
    cyan: "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-300",
    gray: "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-300",
  };
  return `text-xs font-medium px-2 py-0.5 rounded-full ${colorMap[color] || colorMap.gray}`;
}

interface JobShellProps {
  jobId: string;
}

export default function JobShell({ jobId }: JobShellProps) {
  const [location, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<JobTab>(() => getTabFromPath(location));
  const { viewAsRole } = useViewAsRole();

  const { data: job, isLoading: jobLoading } = useQuery<JobtreadJob>({
    queryKey: ["/api/jobtread/jobs", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/jobtread/jobs/${jobId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch job");
      return res.json();
    },
    staleTime: 60000, // 1 minute
  });

  const filteredTabConfig = useMemo(() => {
    console.log('[JobShell] viewAsRole:', viewAsRole, 'showing', viewAsRole === 'field_worker' ? 6 : 'all', 'tabs');
    if (viewAsRole === "field_worker") {
      return tabConfig.filter((tab) => FIELD_WORKER_ALLOWED_TABS.includes(tab.id));
    }
    return tabConfig;
  }, [viewAsRole]);

  useEffect(() => {
    const newTab = getTabFromPath(location);
    
    // Normalize legacy URLs to canonical paths (replace URL without adding to history)
    if (isLegacyPath(location)) {
      setActiveTab(newTab);
      setLocation(`/jobs/${jobId}/${newTab}`, { replace: true });
      return;
    }
    
    // Field workers can only access certain tabs
    if (viewAsRole === "field_worker" && !FIELD_WORKER_ALLOWED_TABS.includes(newTab)) {
      const defaultTab = FIELD_WORKER_ALLOWED_TABS[0];
      setActiveTab(defaultTab);
      setLocation(`/jobs/${jobId}/${defaultTab}`);
      return;
    }
    
    if (newTab !== activeTab) {
      setActiveTab(newTab);
    }
  }, [location, activeTab, viewAsRole, jobId, setLocation]);

  const handleTabChange = (value: string) => {
    const tab = value as JobTab;
    setActiveTab(tab);
    setLocation(`/jobs/${jobId}/${tab}`);
  };

  if (jobLoading) {
    return (
      <div className="h-full flex flex-col overflow-hidden bg-background">
        <div className="bg-card border-b px-4 py-3">
          <div className="flex items-center gap-3 mb-3">
            <Skeleton className="h-9 w-9 rounded-md" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="h-full flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Job not found</p>
        <Button variant="outline" onClick={() => setLocation("/jobs")}>
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Jobs
        </Button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden bg-background">
      <div className="bg-card border-b px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center gap-3 mb-3">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setLocation("/jobs")}
            data-testid="button-back-to-jobs"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-semibold truncate" data-testid="job-shell-title">
                {job.name}
              </h1>
              {job.number && (
                <Badge variant="outline" className="font-mono text-xs">#{job.number}</Badge>
              )}
              <Badge className={getStatusBadgeClass(job.status)} data-testid="job-shell-status">
                {mapJobStatus(job.status)}
              </Badge>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
              {job.customerName && (
                <span className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5" />
                  {job.customerName}
                </span>
              )}
              {job.address && (
                <span className="flex items-center gap-1.5 truncate">
                  <MapPin className="h-3.5 w-3.5" />
                  {job.address}
                </span>
              )}
            </div>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList className="h-auto flex-wrap gap-1 bg-muted/50 p-1 rounded-lg">
            {filteredTabConfig.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  data-testid={`tab-job-${tab.id}`}
                  className="gap-1.5 px-3 py-1.5 text-sm rounded-md data-[state=active]:bg-background data-[state=active]:shadow-sm"
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      </div>

      <div className="flex-1 overflow-auto">
        <Suspense fallback={<TabLoadingFallback />}>
          {activeTab === "overview" && <JobOverviewTab jobId={jobId} job={job} />}
          {activeTab === "estimating" && <JobEstimatingTab jobId={jobId} job={job} />}
          {activeTab === "budget" && <JobBudgetTab jobId={jobId} job={job} />}
          {activeTab === "documents" && <JobDocumentsTab jobId={jobId} job={job} />}
          {activeTab === "files" && <JobFilesTab jobId={jobId} job={job} />}
          {activeTab === "time" && <JobTimeTab jobId={jobId} job={job} />}
          {activeTab === "settings" && <JobSettingsTab jobId={jobId} job={job} />}
        </Suspense>
      </div>
    </div>
  );
}
