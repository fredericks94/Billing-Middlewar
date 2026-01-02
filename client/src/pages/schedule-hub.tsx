import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  Calendar,
  Briefcase,
  Users,
  Clock,
  ClipboardList,
  DollarSign
} from "lucide-react";

const scheduleSections = [
  { 
    id: "company", 
    label: "Company Schedule", 
    description: "View and manage company-wide schedule",
    icon: Calendar, 
    path: "/schedule/company" 
  },
  { 
    id: "jobs", 
    label: "Jobs Schedule", 
    description: "View schedules by job and project",
    icon: Briefcase, 
    path: "/schedule/jobs" 
  },
  { 
    id: "crew", 
    label: "Crew Schedule", 
    description: "Manage crew assignments and availability",
    icon: Users, 
    path: "/schedule/crew" 
  },
  { 
    id: "time-clock", 
    label: "Time Clock", 
    description: "Clock in/out and track work hours",
    icon: Clock, 
    path: "/schedule/time-clock" 
  },
  { 
    id: "timesheets", 
    label: "Timesheets", 
    description: "Review and approve employee timesheets",
    icon: ClipboardList, 
    path: "/schedule/timesheets" 
  },
  { 
    id: "payroll", 
    label: "Payroll", 
    description: "Process payroll and export reports",
    icon: DollarSign, 
    path: "/schedule/payroll" 
  },
];

export default function ScheduleHub() {
  const [, setLocation] = useLocation();

  return (
    <div className="h-full flex flex-col overflow-hidden animate-fade-in">
      <div className="border-b bg-background px-6 py-4">
        <h1 className="text-2xl font-semibold">Schedule</h1>
        <p className="text-muted-foreground">
          Manage company schedule, time tracking, and payroll
        </p>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {scheduleSections.map((section) => {
            const Icon = section.icon;
            return (
              <Card 
                key={section.id}
                className="hover-elevate cursor-pointer transition-colors"
                onClick={() => setLocation(section.path)}
                data-testid={`card-schedule-${section.id}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-md bg-primary/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <CardTitle className="text-base">{section.label}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <CardDescription>{section.description}</CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
