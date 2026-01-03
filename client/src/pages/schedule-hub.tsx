import { useState, useEffect, lazy, Suspense, ComponentType } from "react";
import { useLocation } from "wouter";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Calendar, Briefcase, Users, Clock, ClipboardList, DollarSign } from "lucide-react";

const SchedulePage = lazy(() => import("@/pages/schedule"));
const TimeClockPage = lazy(() => import("@/pages/time-clock"));
const TimesheetsPage = lazy(() => import("@/pages/timesheets"));
const PayrollPage = lazy(() => import("@/pages/payroll"));

function TabLoadingFallback() {
  return (
    <div className="flex items-center justify-center h-full min-h-[300px]">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}

type ScheduleTab = "company" | "jobs" | "crew" | "time-clock" | "timesheets" | "payroll";

const tabConfig: { id: ScheduleTab; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: "company", label: "Company", icon: Calendar },
  { id: "jobs", label: "Jobs", icon: Briefcase },
  { id: "crew", label: "Crew", icon: Users },
  { id: "time-clock", label: "Time Clock", icon: Clock },
  { id: "timesheets", label: "Timesheets", icon: ClipboardList },
  { id: "payroll", label: "Payroll", icon: DollarSign },
];

function getTabFromPath(pathname: string): ScheduleTab {
  if (pathname.includes("/schedule/company")) return "company";
  if (pathname.includes("/schedule/job/") || pathname.includes("/schedule/jobs")) return "jobs";
  if (pathname.includes("/schedule/crew")) return "crew";
  if (pathname.includes("/schedule/time-clock")) return "time-clock";
  if (pathname.includes("/schedule/timesheets")) return "timesheets";
  if (pathname.includes("/schedule/payroll")) return "payroll";
  return "company";
}

function ScheduleContent({ view }: { view: "company" | "jobs" | "crew" }) {
  return <SchedulePage initialView={view} />;
}

export default function ScheduleHub() {
  const [location, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<ScheduleTab>(() => getTabFromPath(location));

  useEffect(() => {
    const newTab = getTabFromPath(location);
    if (newTab !== activeTab) {
      setActiveTab(newTab);
    }
  }, [location, activeTab]);

  const handleTabChange = (value: string) => {
    const tab = value as ScheduleTab;
    setActiveTab(tab);
    setLocation(`/schedule/${tab}`);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="border-b bg-background px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold">Schedule</h1>
        </div>
        <Tabs value={activeTab} onValueChange={handleTabChange} className="mt-3">
          <TabsList className="h-auto flex-wrap gap-1 bg-transparent p-0">
            {tabConfig.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  data-testid={`tab-schedule-${tab.id}`}
                  className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary gap-1.5 px-3 py-1.5 text-sm"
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
          {activeTab === "company" && <ScheduleContent view="company" />}
          {activeTab === "jobs" && <ScheduleContent view="jobs" />}
          {activeTab === "crew" && <ScheduleContent view="crew" />}
          {activeTab === "time-clock" && <TimeClockPage />}
          {activeTab === "timesheets" && <TimesheetsPage />}
          {activeTab === "payroll" && <PayrollPage />}
        </Suspense>
      </div>
    </div>
  );
}
