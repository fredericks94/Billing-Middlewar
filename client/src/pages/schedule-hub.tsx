import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocation } from "wouter";
import { 
  Calendar,
  Briefcase,
  Users,
  Clock,
  ClipboardList,
  DollarSign
} from "lucide-react";
import Schedule from "./schedule";
import TimeClockPage from "./time-clock";
import TimesheetsPage from "./timesheets";
import PayrollPage from "./payroll";

const scheduleTabs = [
  { id: "company", label: "Company Schedule", icon: Calendar, path: "/schedule" },
  { id: "jobs", label: "Jobs Schedule", icon: Briefcase, path: "/schedule/jobs" },
  { id: "crew", label: "Crew Schedule", icon: Users, path: "/schedule/crew" },
  { id: "time-clock", label: "Time Clock", icon: Clock, path: "/schedule/time-clock" },
  { id: "timesheets", label: "Timesheets", icon: ClipboardList, path: "/schedule/timesheets" },
  { id: "payroll", label: "Payroll", icon: DollarSign, path: "/schedule/payroll" },
];

export default function ScheduleHub() {
  const [location, setLocation] = useLocation();
  
  const getTabFromLocation = () => {
    if (location.includes("/schedule/jobs")) return "jobs";
    if (location.includes("/schedule/crew")) return "crew";
    if (location.includes("/schedule/time-clock")) return "time-clock";
    if (location.includes("/schedule/timesheets")) return "timesheets";
    if (location.includes("/schedule/payroll")) return "payroll";
    return "company";
  };

  const currentTab = getTabFromLocation();

  const handleTabChange = (tab: string) => {
    const tabConfig = scheduleTabs.find(t => t.id === tab);
    if (tabConfig) {
      setLocation(tabConfig.path);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden animate-fade-in">
      <div className="border-b bg-background px-4 py-3">
        <h1 className="text-xl font-semibold">Schedule</h1>
        <p className="text-muted-foreground text-sm">
          Manage company schedule, time tracking, and payroll
        </p>
      </div>

      <Tabs value={currentTab} onValueChange={handleTabChange} className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b bg-background px-4 overflow-x-auto">
          <TabsList className="h-auto p-0 bg-transparent gap-0 flex-nowrap">
            {scheduleTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-3 gap-2 whitespace-nowrap"
                  data-testid={`tab-schedule-${tab.id}`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden md:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        <div className="flex-1 overflow-auto">
          <TabsContent value="company" className="mt-0 h-full">
            <Schedule />
          </TabsContent>
          <TabsContent value="jobs" className="mt-0 h-full">
            <Schedule />
          </TabsContent>
          <TabsContent value="crew" className="mt-0 h-full">
            <Schedule />
          </TabsContent>
          <TabsContent value="time-clock" className="mt-0 h-full">
            <TimeClockPage />
          </TabsContent>
          <TabsContent value="timesheets" className="mt-0 h-full">
            <TimesheetsPage />
          </TabsContent>
          <TabsContent value="payroll" className="mt-0 h-full">
            <PayrollPage />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
