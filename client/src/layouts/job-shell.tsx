import { useState, useEffect, lazy, Suspense, ComponentType, useMemo } from "react";
import { useLocation, useRoute, Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Loader2, 
  ArrowLeft, 
  Star, 
  MapPin, 
  Building2,
  LayoutDashboard,
  Ruler,
  Calculator,
  DollarSign,
  ClipboardList,
  FileText,
  FolderOpen,
  Clock,
  Calendar,
  MessageSquare,
  Settings,
  ClipboardCheck
} from "lucide-react";
import type { JobtreadJob } from "@shared/client-schema";

const JobOverviewTab = lazy(() => import("@/components/job-tabs/job-overview-tab"));
const JobEstimatingTab = lazy(() => import("@/components/job-tabs/job-estimating-tab"));
const JobTakeoffsTab = lazy(() => import("@/components/job-tabs/job-takeoffs-tab"));
const JobBudgetTab = lazy(() => import("@/components/job-tabs/job-budget-tab"));
const JobOrdersTab = lazy(() => import("@/components/job-tabs/job-orders-tab"));
const JobDocumentsTab = lazy(() => import("@/components/job-tabs/job-documents-tab"));
const JobFilesTab = lazy(() => import("@/components/job-tabs/job-files-tab"));
const JobTimeTab = lazy(() => import("@/components/job-tabs/job-time-tab"));
const JobScheduleTab = lazy(() => import("@/components/job-tabs/job-schedule-tab"));
const JobMessagesTab = lazy(() => import("@/components/job-tabs/job-messages-tab"));
const JobLogsTab = lazy(() => import("@/components/job-tabs/job-logs-tab"));
const JobSettingsTab = lazy(() => import("@/components/job-tabs/job-settings-tab"));

function TabLoadingFallback() {
  return (
    <div className="flex items-center justify-center h-full min-h-[300px]">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}

type JobTab = "overview" | "estimating" | "takeoffs" | "budget" | "orders" | "documents" | "files" | "time" | "schedule" | "logs" | "messages" | "settings";

const tabConfig: { id: JobTab; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "estimating", label: "Estimating", icon: Calculator },
  { id: "takeoffs", label: "Takeoffs", icon: Ruler },
  { id: "budget", label: "Budget", icon: DollarSign },
  { id: "orders", label: "Orders", icon: ClipboardList },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "files", label: "Files", icon: FolderOpen },
  { id: "time", label: "Time", icon: Clock },
  { id: "schedule", label: "Schedule", icon: Calendar },
  { id: "logs", label: "Job Logs", icon: ClipboardCheck },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "settings", label: "Settings", icon: Settings },
];

const FIELD_WORKER_ALLOWED_TABS: JobTab[] = ["overview", "files", "time", "schedule", "logs", "messages"];

function getTabFromPath(pathname: string): JobTab {
  if (pathname.includes("/takeoffs")) return "takeoffs";
  if (pathname.includes("/scope")) return "estimating"; // Redirect AI Scope to Estimating (now unified)
  if (pathname.includes("/estimating")) return "estimating";
  if (pathname.includes("/budget")) return "budget";
  if (pathname.includes("/orders")) return "orders";
  if (pathname.includes("/documents")) return "documents";
  if (pathname.includes("/files")) return "files";
  if (pathname.includes("/schedule")) return "schedule";
  if (pathname.includes("/logs")) return "logs";
  if (pathname.includes("/time")) return "time";
  if (pathname.includes("/tasks")) return "overview";
  if (pathname.includes("/messages")) return "messages";
  if (pathname.includes("/settings")) return "settings";
  return "overview";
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

  const { data: job, isLoading: jobLoading } = useQuery<JobtreadJob>({
    queryKey: ["/api/jobtread/jobs", jobId],
    queryFn: async () => {
      const res = await fetch(`/api/jobtread/jobs/${jobId}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch job");
      return res.json();
    },
    staleTime: 60000, // 1 minute
  });

  const { data: roleData, isLoading: roleLoading } = useQuery<{ role: string }>({
    queryKey: ["/api/dashboard/role"],
    queryFn: async () => {
      const res = await fetch("/api/dashboard/role", { credentials: "include" });
      if (!res.ok) {
        const error = new Error("Role fetch failed") as any;
        error.status = res.status;
        throw error;
      }
      return res.json();
    },
    staleTime: 300000, // 5 minutes
    retry: (failureCount, error: any) => {
      // Retry on 401 (auth not ready) up to 10 times
      if (error?.status === 401) return failureCount < 10;
      return failureCount < 3;
    },
    retryDelay: (attemptIndex) => Math.min(500 * (attemptIndex + 1), 3000),
  });

  const filteredTabConfig = useMemo(() => {
    // While role is loading, show all tabs to prevent flash of restricted view
    if (roleLoading || !roleData?.role) {
      console.log('[JobShell] Role loading or no data, showing all tabs:', { roleLoading, roleData });
      return tabConfig;
    }
    const userRole = roleData.role;
    console.log('[JobShell] Role determined:', userRole, 'showing', userRole === 'field_worker' ? 6 : 'all', 'tabs');
    if (userRole === "field_worker") {
      return tabConfig.filter((tab) => FIELD_WORKER_ALLOWED_TABS.includes(tab.id));
    }
    return tabConfig;
  }, [roleData?.role, roleLoading]);

  useEffect(() => {
    const newTab = getTabFromPath(location);
    
    // Don't redirect while role is loading - wait for auth to complete
    if (roleLoading || !roleData?.role) {
      if (newTab !== activeTab) {
        setActiveTab(newTab);
      }
      return;
    }
    
    const userRole = roleData.role;
    if (userRole === "field_worker" && !FIELD_WORKER_ALLOWED_TABS.includes(newTab)) {
      const defaultTab = FIELD_WORKER_ALLOWED_TABS[0];
      setActiveTab(defaultTab);
      setLocation(`/jobs/${jobId}/${defaultTab}`);
      return;
    }
    
    if (newTab !== activeTab) {
      setActiveTab(newTab);
    }
  }, [location, activeTab, roleData?.role, roleLoading, jobId, setLocation]);

  const handleTabChange = (value: string) => {
    const tab = value as JobTab;
    setActiveTab(tab);
    setLocation(`/jobs/${jobId}/${tab}`);
  };

  if (jobLoading) {
    return (
      <div className="h-full flex flex-col overflow-hidden gradient-mesh">
        <div className="glass-panel border-b px-4 py-3">
          <div className="flex items-center gap-3 mb-3">
            <Skeleton className="h-9 w-9" />
            <div className="space-y-2">
              <Skeleton className="h-5 w-48" />
              <Skeleton className="h-4 w-32" />
            </div>
          </div>
          <Skeleton className="h-10 w-full" />
        </div>
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary neon-pulse" />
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
    <div className="h-full flex flex-col overflow-hidden gradient-mesh">
      <div className="glass-panel border-b px-4 py-3 sticky top-0 z-10">
        <div className="flex items-center gap-3 mb-3">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => setLocation("/jobs")}
            data-testid="button-back-to-jobs"
            className="hover-glow"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-semibold truncate" data-testid="job-shell-title">
                {job.name}
              </h1>
              {job.number && (
                <span className="text-sm font-mono neon-text font-semibold">#{job.number}</span>
              )}
              <span 
                className={getStatusBadgeClass(job.status)}
                data-testid="job-shell-status"
              >
                {mapJobStatus(job.status)}
              </span>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
              {job.customerName && (
                <span className="flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-primary" />
                  {job.customerName}
                </span>
              )}
              {job.address && (
                <span className="flex items-center gap-1.5 truncate">
                  <MapPin className="h-3.5 w-3.5 text-primary" />
                  {job.address}
                </span>
              )}
            </div>
          </div>
        </div>

        <Tabs value={activeTab} onValueChange={handleTabChange}>
          <TabsList className="h-auto flex-wrap gap-1 glass-card p-1.5 rounded-lg">
            {filteredTabConfig.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  data-testid={`tab-job-${tab.id}`}
                  className={`gap-1.5 px-3 py-1.5 text-sm rounded-md transition-all hover-glow ${
                    isActive 
                      ? "bg-primary text-primary-foreground shadow-sm neon-glow-sm" 
                      : "data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                  }`}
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
          {activeTab === "takeoffs" && <JobTakeoffsTab jobId={jobId} job={job} />}
          {activeTab === "budget" && <JobBudgetTab jobId={jobId} job={job} />}
          {activeTab === "orders" && <JobOrdersTab jobId={jobId} job={job} />}
          {activeTab === "documents" && <JobDocumentsTab jobId={jobId} job={job} />}
          {activeTab === "files" && <JobFilesTab jobId={jobId} job={job} />}
          {activeTab === "time" && <JobTimeTab jobId={jobId} job={job} />}
          {activeTab === "schedule" && <JobScheduleTab jobId={jobId} job={job} />}
          {activeTab === "logs" && <JobLogsTab jobId={jobId} job={job} />}
          {activeTab === "messages" && <JobMessagesTab jobId={jobId} job={job} />}
          {activeTab === "settings" && <JobSettingsTab jobId={jobId} job={job} />}
        </Suspense>
      </div>
    </div>
  );
}
