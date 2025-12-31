import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { format, startOfWeek, addDays, addWeeks, subWeeks, isSameDay, parseISO } from "date-fns";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { ChevronLeft, ChevronRight, Calendar, Plus, GripVertical, X, User } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { Employee, ScheduleAssignment } from "@shared/schema";

interface JobtreadJob {
  id: number;
  jobtreadId: string;
  name: string;
  number: string | null;
  customerName: string | null;
  address: string | null;
  status: string | null;
}

const TASK_TYPES = ["Battens", "Hanging", "Trowelling", "Cornices", "Insulation", "General"];

const TASK_COLORS: Record<string, string> = {
  "Battens": "bg-blue-100 dark:bg-blue-900/30 border-blue-300 dark:border-blue-700",
  "Hanging": "bg-green-100 dark:bg-green-900/30 border-green-300 dark:border-green-700",
  "Trowelling": "bg-orange-100 dark:bg-orange-900/30 border-orange-300 dark:border-orange-700",
  "Cornices": "bg-purple-100 dark:bg-purple-900/30 border-purple-300 dark:border-purple-700",
  "Insulation": "bg-pink-100 dark:bg-pink-900/30 border-pink-300 dark:border-pink-700",
  "General": "bg-gray-100 dark:bg-gray-800/30 border-gray-300 dark:border-gray-600",
};

export default function Schedule() {
  const { toast } = useToast();
  const [currentWeekStart, setCurrentWeekStart] = useState(() => 
    startOfWeek(new Date(), { weekStartsOn: 1 }) // Monday start
  );
  const [draggedAssignment, setDraggedAssignment] = useState<ScheduleAssignment | null>(null);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<number | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [newAssignment, setNewAssignment] = useState({ jobId: "", taskType: "" });

  // Generate week days
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));
  }, [currentWeekStart]);

  const startDate = format(weekDays[0], "yyyy-MM-dd");
  const endDate = format(weekDays[6], "yyyy-MM-dd");

  // Fetch employees
  const { data: employees = [], isLoading: loadingEmployees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  // Fetch jobs for assignment dropdown
  const { data: jobs = [] } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/jobs"],
  });

  // Fetch schedule assignments for the week
  const { data: assignments = [], isLoading: loadingAssignments } = useQuery<ScheduleAssignment[]>({
    queryKey: ["/api/schedule-assignments", { startDate, endDate }],
  });

  // Create assignment mutation
  const createMutation = useMutation({
    mutationFn: async (data: { employeeId: number; jobId: string; assignedDate: string; taskType: string }) => {
      return apiRequest("POST", "/api/schedule-assignments", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule-assignments"] });
      setIsAddDialogOpen(false);
      setNewAssignment({ jobId: "", taskType: "" });
      toast({ title: "Assignment created" });
    },
  });

  // Update assignment mutation (for drag-drop)
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<ScheduleAssignment> }) => {
      return apiRequest("PATCH", `/api/schedule-assignments/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule-assignments"] });
      toast({ title: "Assignment moved" });
    },
    onError: (error) => {
      toast({ title: "Failed to move assignment", variant: "destructive" });
      console.error("Update error:", error);
    },
  });

  // Delete assignment mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/schedule-assignments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/schedule-assignments"] });
      toast({ title: "Assignment removed" });
    },
  });

  // Get active employees only
  const activeEmployees = useMemo(() => 
    employees.filter(e => e.status === "active"),
    [employees]
  );

  // Get job info by ID
  const getJobInfo = (jobId: string) => {
    const job = jobs.find(j => j.jobtreadId === jobId);
    return job || null;
  };

  // Get assignments for a specific employee on a specific date
  const getAssignmentsForCell = (employeeId: number, date: Date) => {
    const dateStr = format(date, "yyyy-MM-dd");
    return assignments.filter(
      a => a.employeeId === employeeId && a.assignedDate === dateStr
    );
  };

  // Drag handlers
  const handleDragStart = (e: React.DragEvent, assignment: ScheduleAssignment) => {
    setDraggedAssignment(assignment);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (e: React.DragEvent, employeeId: number, date: Date) => {
    e.preventDefault();
    if (!draggedAssignment) return;

    const newDateStr = format(date, "yyyy-MM-dd");
    
    // Only update if something changed
    if (draggedAssignment.employeeId !== employeeId || draggedAssignment.assignedDate !== newDateStr) {
      updateMutation.mutate({
        id: draggedAssignment.id,
        data: {
          employeeId,
          assignedDate: newDateStr,
        },
      });
    }
    setDraggedAssignment(null);
  };

  const handleAddClick = (employeeId: number, date: Date) => {
    setSelectedEmployee(employeeId);
    setSelectedDate(format(date, "yyyy-MM-dd"));
    setIsAddDialogOpen(true);
  };

  const handleCreateAssignment = () => {
    if (!selectedEmployee || !selectedDate || !newAssignment.jobId) return;
    
    createMutation.mutate({
      employeeId: selectedEmployee,
      jobId: newAssignment.jobId,
      assignedDate: selectedDate,
      taskType: newAssignment.taskType || "General",
    });
  };

  const isLoading = loadingEmployees || loadingAssignments;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 p-4 border-b bg-background sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <Calendar className="h-5 w-5 text-muted-foreground" />
          <h1 className="text-xl font-semibold">Weekly Schedule</h1>
        </div>
        
        <div className="flex items-center gap-2">
          <Button 
            variant="outline" 
            size="icon"
            onClick={() => setCurrentWeekStart(subWeeks(currentWeekStart, 1))}
            data-testid="button-prev-week"
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          
          <Button
            variant="outline"
            onClick={() => setCurrentWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}
            data-testid="button-today"
          >
            Today
          </Button>
          
          <span className="min-w-[200px] text-center font-medium">
            {format(weekDays[0], "MMM d")} - {format(weekDays[6], "MMM d, yyyy")}
          </span>
          
          <Button 
            variant="outline" 
            size="icon"
            onClick={() => setCurrentWeekStart(addWeeks(currentWeekStart, 1))}
            data-testid="button-next-week"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Schedule Grid */}
      <ScrollArea className="flex-1">
        <div className="min-w-[1200px]">
          {/* Day Headers */}
          <div className="grid grid-cols-[200px_repeat(7,1fr)] gap-px bg-border sticky top-0 z-10">
            <div className="bg-muted p-3 font-medium text-muted-foreground">
              Employee
            </div>
            {weekDays.map((day, i) => {
              const isToday = isSameDay(day, new Date());
              return (
                <div 
                  key={i}
                  className={`p-3 text-center font-medium ${
                    isToday 
                      ? "bg-primary/10 text-primary" 
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  <div className="text-sm">{format(day, "EEE")}</div>
                  <div className={`text-lg ${isToday ? "font-bold" : ""}`}>
                    {format(day, "d")}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Employee Rows */}
          {isLoading ? (
            <div className="p-4 space-y-2">
              {[1, 2, 3, 4, 5].map(i => (
                <Skeleton key={i} className="h-24 w-full" />
              ))}
            </div>
          ) : activeEmployees.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              No active employees found. Add employees first to schedule work.
            </div>
          ) : (
            activeEmployees.map((employee) => (
              <div 
                key={employee.id}
                className="grid grid-cols-[200px_repeat(7,1fr)] gap-px bg-border"
              >
                {/* Employee Name Cell */}
                <div className="bg-card p-3 flex items-start gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <User className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium truncate">
                      {employee.firstName} {employee.lastName}
                    </div>
                    <div className="text-xs text-muted-foreground capitalize">
                      {employee.role?.replace("_", " ")}
                    </div>
                  </div>
                </div>

                {/* Day Cells */}
                {weekDays.map((day, dayIndex) => {
                  const cellAssignments = getAssignmentsForCell(employee.id, day);
                  const isToday = isSameDay(day, new Date());
                  
                  return (
                    <div
                      key={dayIndex}
                      className={`bg-card p-2 min-h-[100px] transition-colors ${
                        isToday ? "bg-primary/5" : ""
                      }`}
                      onDragOver={handleDragOver}
                      onDrop={(e) => handleDrop(e, employee.id, day)}
                      data-testid={`cell-${employee.id}-${format(day, "yyyy-MM-dd")}`}
                    >
                      <div className="space-y-1">
                        {cellAssignments.map((assignment) => {
                          const job = getJobInfo(assignment.jobId);
                          const taskColor = TASK_COLORS[assignment.taskType || "General"] || TASK_COLORS.General;
                          
                          return (
                            <div
                              key={assignment.id}
                              draggable
                              onDragStart={(e) => handleDragStart(e, assignment)}
                              className={`group relative rounded-md border p-2 cursor-grab active:cursor-grabbing ${taskColor} transition-all hover:shadow-md`}
                              data-testid={`assignment-${assignment.id}`}
                            >
                              <div className="flex items-start gap-1">
                                <GripVertical className="h-3 w-3 text-muted-foreground flex-shrink-0 mt-0.5 opacity-50 group-hover:opacity-100" />
                                <div className="flex-1 min-w-0">
                                  <div className="font-medium text-xs truncate">
                                    {job?.name || assignment.jobId}
                                  </div>
                                  {job?.number && (
                                    <div className="text-[10px] text-muted-foreground">
                                      #{job.number}
                                    </div>
                                  )}
                                  {assignment.taskType && (
                                    <Badge variant="secondary" className="mt-1 text-[10px] px-1 py-0">
                                      {assignment.taskType}
                                    </Badge>
                                  )}
                                </div>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0"
                                  onClick={() => deleteMutation.mutate(assignment.id)}
                                  data-testid={`button-delete-assignment-${assignment.id}`}
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                        
                        {/* Add Button */}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full h-6 text-xs opacity-0 hover:opacity-100 focus:opacity-100 transition-opacity"
                          onClick={() => handleAddClick(employee.id, day)}
                          data-testid={`button-add-${employee.id}-${format(day, "yyyy-MM-dd")}`}
                        >
                          <Plus className="h-3 w-3 mr-1" />
                          Add
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Add Assignment Dialog */}
      <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Job Assignment</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4 pt-4">
            <div className="space-y-2">
              <Label>Employee</Label>
              <div className="text-sm text-muted-foreground">
                {selectedEmployee && activeEmployees.find(e => e.id === selectedEmployee)
                  ? `${activeEmployees.find(e => e.id === selectedEmployee)?.firstName} ${activeEmployees.find(e => e.id === selectedEmployee)?.lastName}`
                  : ""}
              </div>
            </div>
            
            <div className="space-y-2">
              <Label>Date</Label>
              <div className="text-sm text-muted-foreground">
                {selectedDate ? format(parseISO(selectedDate), "EEEE, MMMM d, yyyy") : ""}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="job">Job</Label>
              <Select
                value={newAssignment.jobId}
                onValueChange={(value) => setNewAssignment(prev => ({ ...prev, jobId: value }))}
              >
                <SelectTrigger data-testid="select-job">
                  <SelectValue placeholder="Select a job" />
                </SelectTrigger>
                <SelectContent>
                  {jobs.map((job) => (
                    <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                      {job.name} {job.number && `(#${job.number})`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="taskType">Task Type</Label>
              <Select
                value={newAssignment.taskType}
                onValueChange={(value) => setNewAssignment(prev => ({ ...prev, taskType: value }))}
              >
                <SelectTrigger data-testid="select-task-type">
                  <SelectValue placeholder="Select task type" />
                </SelectTrigger>
                <SelectContent>
                  {TASK_TYPES.map((type) => (
                    <SelectItem key={type} value={type}>
                      {type}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex justify-end gap-2 pt-4">
              <Button variant="outline" onClick={() => setIsAddDialogOpen(false)}>
                Cancel
              </Button>
              <Button 
                onClick={handleCreateAssignment}
                disabled={!newAssignment.jobId || createMutation.isPending}
                data-testid="button-save-assignment"
              >
                {createMutation.isPending ? "Saving..." : "Add Assignment"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
