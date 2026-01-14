import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Users,
  Camera,
  X,
  Save,
  HardHat,
  FileText,
  Trash2,
  Upload,
  Image,
  Loader2,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Wrench,
  Package,
  Shield,
  Sparkles,
  Check,
  RotateCcw,
} from "lucide-react";

interface DailyLogDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: number | string;
  jobName: string;
  jobAddress?: string;
  existingLogId?: number;
  timeEntryId?: number;
}

interface DailyLogPhoto {
  id: number;
  dailyLogId: number;
  photoPath: string;
  photoType: string;
  caption: string | null;
  takenAt: string | null;
  takenBy: number | null;
  sortOrder: number;
  createdAt: string;
}

interface Employee {
  id: number;
  firstName: string;
  lastName: string;
  role: string;
  status: string;
}

export function DailyLogDrawer({ open, onOpenChange, jobId, jobName, jobAddress, existingLogId, timeEntryId }: DailyLogDrawerProps) {
  const { toast } = useToast();
  const today = new Date().toISOString().split("T")[0];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentLogId, setCurrentLogId] = useState<number | undefined>(existingLogId);
  const [logDate, setLogDate] = useState(today);
  const [isUploading, setIsUploading] = useState(false);
  const [photoUrls, setPhotoUrls] = useState<Record<number, string>>({});
  
  // Staged photos - allow adding photos before saving the log
  const [stagedPhotos, setStagedPhotos] = useState<Array<{ file: File; preview: string }>>([]);
  const MAX_PHOTOS = 15;
  
  // Form fields matching new schema
  const [supervisorId, setSupervisorId] = useState<string>("");
  const [workPerformed, setWorkPerformed] = useState("");
  const [scheduleStatus, setScheduleStatus] = useState<string>("on_schedule");
  const [hadDisruptions, setHadDisruptions] = useState(false);
  const [disruptions, setDisruptions] = useState("");
  const [outOfScopeTasks, setOutOfScopeTasks] = useState("");
  const [materialsNeeded, setMaterialsNeeded] = useState("");
  const [defectsAndErrors, setDefectsAndErrors] = useState("");
  const [hadSafetyHazards, setHadSafetyHazards] = useState(false);
  const [safetyHazards, setSafetyHazards] = useState("");
  const [swmsFollowed, setSwmsFollowed] = useState(true);
  const [hadNearMisses, setHadNearMisses] = useState(false);
  const [nearMisses, setNearMisses] = useState("");
  const [siteCleanliness, setSiteCleanliness] = useState<string>("good");
  const [workRemaining, setWorkRemaining] = useState("");
  const [isTaskComplete, setIsTaskComplete] = useState(false);
  const [completionNotes, setCompletionNotes] = useState("");
  const [internalNotes, setInternalNotes] = useState("");
  
  // AI Review state
  const [showAiReview, setShowAiReview] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<Record<string, { original: string; improved: string; changed: boolean }> | null>(null);
  const [acceptedFields, setAcceptedFields] = useState<Set<string>>(new Set());
  
  // Scheduling suggestion state
  const [showSchedulingDialog, setShowSchedulingDialog] = useState(false);
  const [schedulingAnalysis, setSchedulingAnalysis] = useState<{ needsMoreTime: boolean; suggestedDays: number; needsHelp: boolean; analysis: string } | null>(null);
  const [schedulingChoice, setSchedulingChoice] = useState<string>("alone");
  const [schedulingNotes, setSchedulingNotes] = useState("");
  const [savedLogId, setSavedLogId] = useState<number | null>(null);
  const [isAnalyzingScheduling, setIsAnalyzingScheduling] = useState(false);

  useEffect(() => {
    setCurrentLogId(existingLogId);
  }, [existingLogId]);

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });

  const internalEmployees = employees.filter((emp) => emp.status === "active");

  const { data: photos = [], refetch: refetchPhotos } = useQuery<DailyLogPhoto[]>({
    queryKey: ["/api/daily-logs", currentLogId, "photos"],
    queryFn: async () => {
      if (!currentLogId) return [];
      const res = await fetch(`/api/daily-logs/${currentLogId}/photos`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!currentLogId,
  });

  useEffect(() => {
    const loadPhotoUrls = async () => {
      const newUrls: Record<number, string> = {};
      for (const photo of photos) {
        try {
          const res = await fetch(`/api/daily-log-photos/${photo.id}/url`);
          if (res.ok) {
            const data = await res.json();
            newUrls[photo.id] = data.url;
          }
        } catch (e) {
          console.error("Failed to load photo URL:", e);
        }
      }
      setPhotoUrls(newUrls);
    };
    if (photos.length > 0) {
      loadPhotoUrls();
    }
  }, [photos]);

  const saveMutation = useMutation({
    mutationFn: async (data: any): Promise<{ id: number } | null> => {
      if (currentLogId) {
        const res = await apiRequest("PATCH", `/api/daily-logs/${currentLogId}`, data);
        return res.json();
      }
      const res = await apiRequest("POST", "/api/daily-logs", data);
      return res.json();
    },
    onSuccess: async (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/daily-logs"] });
      const logId = currentLogId || result?.id;
      
      // Upload any staged photos
      if (logId && stagedPhotos.length > 0) {
        setIsUploading(true);
        const uploadedCount = await uploadStagedPhotos(logId);
        setIsUploading(false);
        await refetchPhotos();
        
        if (uploadedCount > 0) {
          toast({
            title: "Job Log Saved",
            description: `Log saved with ${uploadedCount} photo${uploadedCount > 1 ? 's' : ''}.`,
          });
        } else {
          toast({
            title: "Log Saved, Photos Failed",
            description: "Log was saved but some photos failed to upload.",
            variant: "destructive",
          });
        }
        
        // Check if task is incomplete and trigger scheduling flow
        if (!isTaskComplete && logId && workRemaining?.trim()) {
          setSavedLogId(logId);
          setIsAnalyzingScheduling(true);
          try {
            const res = await fetch("/api/daily-logs/analyze-scheduling", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ 
                workRemaining, 
                workPerformed, 
                jobName,
                employeeName 
              }),
            });
            const analysis = await res.json();
            setSchedulingAnalysis(analysis);
            if (analysis.needsMoreTime) {
              setShowSchedulingDialog(true);
            } else {
              onOpenChange(false);
            }
          } catch (e) {
            console.error("Failed to analyze scheduling:", e);
            onOpenChange(false);
          } finally {
            setIsAnalyzingScheduling(false);
          }
        } else {
          onOpenChange(false);
        }
      } else if (!currentLogId && result?.id) {
        // New log was created - set the ID so photos can be added
        setCurrentLogId(result.id);
        toast({
          title: "Job Log Saved",
          description: `Log for ${logDate} has been saved successfully.`,
        });
        
        // Check if task is incomplete and trigger scheduling flow
        if (!isTaskComplete && result.id && workRemaining?.trim()) {
          setSavedLogId(result.id);
          setIsAnalyzingScheduling(true);
          try {
            const res = await fetch("/api/daily-logs/analyze-scheduling", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ 
                workRemaining, 
                workPerformed, 
                jobName,
                employeeName 
              }),
            });
            const analysis = await res.json();
            setSchedulingAnalysis(analysis);
            if (analysis.needsMoreTime) {
              setShowSchedulingDialog(true);
            } else {
              onOpenChange(false);
            }
          } catch (e) {
            console.error("Failed to analyze scheduling:", e);
            onOpenChange(false);
          } finally {
            setIsAnalyzingScheduling(false);
          }
        } else {
          onOpenChange(false);
        }
      } else {
        toast({
          title: "Job Log Saved",
          description: `Log for ${logDate} has been saved successfully.`,
        });
        
        // Check if task is incomplete and trigger scheduling flow
        if (!isTaskComplete && logId && workRemaining?.trim()) {
          setSavedLogId(logId);
          setIsAnalyzingScheduling(true);
          try {
            const res = await fetch("/api/daily-logs/analyze-scheduling", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ 
                workRemaining, 
                workPerformed, 
                jobName,
                employeeName 
              }),
            });
            const analysis = await res.json();
            setSchedulingAnalysis(analysis);
            if (analysis.needsMoreTime) {
              setShowSchedulingDialog(true);
            } else {
              onOpenChange(false);
            }
          } catch (e) {
            console.error("Failed to analyze scheduling:", e);
            onOpenChange(false);
          } finally {
            setIsAnalyzingScheduling(false);
          }
        } else {
          onOpenChange(false);
        }
      }
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save job log. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (photoId: number) => {
      return apiRequest("DELETE", `/api/daily-log-photos/${photoId}`, undefined);
    },
    onSuccess: () => {
      refetchPhotos();
      queryClient.invalidateQueries({ queryKey: ["/api/daily-logs", currentLogId, "photos"] });
      toast({ title: "Photo deleted" });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to delete photo.",
        variant: "destructive",
      });
    },
  });

  // Get employee name for scheduling dialog
  const currentEmployee = internalEmployees.find(e => e.id === parseInt(supervisorId));
  const employeeName = currentEmployee ? `${currentEmployee.firstName}` : "Worker";

  // Create scheduling suggestion mutation
  const createSchedulingSuggestionMutation = useMutation({
    mutationFn: async (data: { 
      logId: number; 
      workerChoice: string; 
      workerNotes: string; 
      aiAnalysis: string; 
      suggestedDays: number;
      additionalEmployeesNeeded: number;
    }) => {
      const response = await apiRequest("POST", `/api/daily-logs/${data.logId}/scheduling-suggestion`, {
        workerChoice: data.workerChoice,
        workerNotes: data.workerNotes,
        aiAnalysis: data.aiAnalysis,
        suggestedDays: data.suggestedDays,
        additionalEmployeesNeeded: data.additionalEmployeesNeeded,
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Scheduling Request Sent",
        description: "Your scheduling preference has been sent to the admin team.",
      });
      setShowSchedulingDialog(false);
      onOpenChange(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save scheduling preference. The log was saved.",
        variant: "destructive",
      });
      setShowSchedulingDialog(false);
      onOpenChange(false);
    },
  });

  const handleSchedulingSubmit = () => {
    if (!savedLogId) return;
    
    createSchedulingSuggestionMutation.mutate({
      logId: savedLogId,
      workerChoice: schedulingChoice,
      workerNotes: schedulingChoice === "other" ? schedulingNotes : "",
      aiAnalysis: schedulingAnalysis?.analysis || "",
      suggestedDays: schedulingAnalysis?.suggestedDays || 1,
      additionalEmployeesNeeded: schedulingChoice === "with_help" ? 1 : 0,
    });
  };

  const handleSkipScheduling = () => {
    setShowSchedulingDialog(false);
    onOpenChange(false);
    toast({
      title: "Job Log Saved",
      description: "Log saved successfully.",
    });
  };

  // AI Analyze mutation
  const aiAnalyzeMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", "/api/daily-logs/ai-analyze", {
        workPerformed,
        disruptions: hadDisruptions ? disruptions : null,
        outOfScopeTasks: outOfScopeTasks || null,
        materialsNeeded: materialsNeeded || null,
        defectsAndErrors: defectsAndErrors || null,
        safetyHazards: hadSafetyHazards ? safetyHazards : null,
        nearMisses: hadNearMisses ? nearMisses : null,
        workRemaining,
        completionNotes: isTaskComplete ? completionNotes : null,
        internalNotes: internalNotes || null,
        jobName,
      });
      return response.json();
    },
    onSuccess: (data) => {
      // Handle quality issues (returned when content is too short or gibberish)
      if (data.qualityIssues && data.qualityIssues.length > 0) {
        const issues = data.qualityIssues.map((q: { label: string; issue: string }) => q.issue).join('\n');
        toast({
          title: "More Detail Needed",
          description: data.qualityIssues[0].issue,
          variant: "destructive",
        });
        return;
      }
      
      if (data.success && data.fields) {
        setAiSuggestions(data.fields);
        // Auto-accept all changed fields by default
        const changedFields = Object.entries(data.fields)
          .filter(([_, v]: [string, any]) => v.changed)
          .map(([k]) => k);
        setAcceptedFields(new Set(changedFields));
        setShowAiReview(true);
      } else {
        toast({
          title: "No Improvements Needed",
          description: "Your log looks good as written!",
        });
      }
    },
    onError: (error) => {
      console.error("AI analysis error:", error);
      toast({
        title: "AI Review Failed",
        description: "Could not analyze your log. You can still save it as-is.",
        variant: "destructive",
      });
    },
  });

  const handleAiReview = () => {
    if (!workPerformed.trim()) {
      toast({
        title: "Required Field",
        description: "Please fill in the work performed before AI review.",
        variant: "destructive",
      });
      return;
    }
    aiAnalyzeMutation.mutate();
  };

  const applyAiSuggestions = () => {
    if (!aiSuggestions) return;
    
    // Apply accepted suggestions
    if (acceptedFields.has("workPerformed") && aiSuggestions.workPerformed) {
      setWorkPerformed(aiSuggestions.workPerformed.improved);
    }
    if (acceptedFields.has("disruptions") && aiSuggestions.disruptions) {
      setDisruptions(aiSuggestions.disruptions.improved);
    }
    if (acceptedFields.has("outOfScopeTasks") && aiSuggestions.outOfScopeTasks) {
      setOutOfScopeTasks(aiSuggestions.outOfScopeTasks.improved);
    }
    if (acceptedFields.has("materialsNeeded") && aiSuggestions.materialsNeeded) {
      setMaterialsNeeded(aiSuggestions.materialsNeeded.improved);
    }
    if (acceptedFields.has("defectsAndErrors") && aiSuggestions.defectsAndErrors) {
      setDefectsAndErrors(aiSuggestions.defectsAndErrors.improved);
    }
    if (acceptedFields.has("safetyHazards") && aiSuggestions.safetyHazards) {
      setSafetyHazards(aiSuggestions.safetyHazards.improved);
    }
    if (acceptedFields.has("nearMisses") && aiSuggestions.nearMisses) {
      setNearMisses(aiSuggestions.nearMisses.improved);
    }
    if (acceptedFields.has("workRemaining") && aiSuggestions.workRemaining) {
      setWorkRemaining(aiSuggestions.workRemaining.improved);
    }
    if (acceptedFields.has("completionNotes") && aiSuggestions.completionNotes) {
      setCompletionNotes(aiSuggestions.completionNotes.improved);
    }
    if (acceptedFields.has("internalNotes") && aiSuggestions.internalNotes) {
      setInternalNotes(aiSuggestions.internalNotes.improved);
    }

    setShowAiReview(false);
    setAiSuggestions(null);
    toast({
      title: "Suggestions Applied",
      description: `Applied ${acceptedFields.size} improvement${acceptedFields.size !== 1 ? 's' : ''} to your log.`,
    });
  };

  const toggleFieldAcceptance = (fieldKey: string) => {
    setAcceptedFields((prev) => {
      const next = new Set(prev);
      if (next.has(fieldKey)) {
        next.delete(fieldKey);
      } else {
        next.add(fieldKey);
      }
      return next;
    });
  };

  const fieldLabels: Record<string, string> = {
    workPerformed: "Work Completed Today",
    disruptions: "Disruptions",
    outOfScopeTasks: "Out of Scope Tasks",
    materialsNeeded: "Materials Needed",
    defectsAndErrors: "Defects & Errors",
    safetyHazards: "Safety Hazards",
    nearMisses: "Near Misses",
    workRemaining: "Work Remaining",
    completionNotes: "Completion Notes",
    internalNotes: "Internal Notes",
  };

  const handleSave = () => {
    if (!workPerformed.trim()) {
      toast({
        title: "Required Field",
        description: "Please fill in Scope of Works Completed Today.",
        variant: "destructive",
      });
      return;
    }
    if (!supervisorId) {
      toast({
        title: "Required Field",
        description: "Please select who is in charge of the jobsite.",
        variant: "destructive",
      });
      return;
    }
    if (!workRemaining.trim()) {
      toast({
        title: "Required Field",
        description: "Please fill in What is left to complete.",
        variant: "destructive",
      });
      return;
    }

    const logData = {
      jobId: String(jobId),
      jobName: jobName,
      jobAddress: jobAddress || null,
      date: logDate,
      supervisorId: parseInt(supervisorId),
      createdById: parseInt(supervisorId), // Will be overridden by session user
      timeEntryId: timeEntryId || null,
      workPerformed,
      scheduleStatus,
      hadDisruptions,
      disruptions: hadDisruptions ? disruptions : null,
      outOfScopeTasks: outOfScopeTasks || null,
      materialsNeeded: materialsNeeded || null,
      defectsAndErrors: defectsAndErrors || null,
      hadSafetyHazards,
      safetyHazards: hadSafetyHazards ? safetyHazards : null,
      swmsFollowed,
      hadNearMisses,
      nearMisses: hadNearMisses ? nearMisses : null,
      siteCleanliness,
      workRemaining,
      isTaskComplete,
      completionNotes: isTaskComplete ? completionNotes : null,
      internalNotes: internalNotes || null,
      totalWorkersOnSite: 1,
    };
    saveMutation.mutate(logData);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) {
      return;
    }
    
    const currentTotal = photos.length + stagedPhotos.length;
    const remainingSlots = MAX_PHOTOS - currentTotal;
    
    if (remainingSlots <= 0) {
      toast({
        title: "Photo Limit Reached",
        description: `Maximum ${MAX_PHOTOS} photos allowed.`,
        variant: "destructive",
      });
      return;
    }
    
    // Stage the photos with previews (up to remaining slots)
    const filesToAdd = Array.from(files).slice(0, remainingSlots);
    const newStagedPhotos = filesToAdd.map(file => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    
    setStagedPhotos(prev => [...prev, ...newStagedPhotos]);
    
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    
    if (filesToAdd.length < files.length) {
      toast({
        title: "Some Photos Skipped",
        description: `Added ${filesToAdd.length} of ${files.length} photos (limit: ${MAX_PHOTOS} total)`,
      });
    }
  };
  
  const removeStagedPhoto = (index: number) => {
    setStagedPhotos(prev => {
      const newPhotos = [...prev];
      // Revoke the object URL to free memory
      URL.revokeObjectURL(newPhotos[index].preview);
      newPhotos.splice(index, 1);
      return newPhotos;
    });
  };
  
  const uploadStagedPhotos = async (logId: number): Promise<number> => {
    let successCount = 0;
    
    for (const { file } of stagedPhotos) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("photoType", "progress");
      
      try {
        const res = await fetch(`/api/daily-logs/${logId}/photos/upload`, {
          method: "POST",
          body: formData,
          credentials: "include",
        });
        
        if (res.ok) {
          successCount++;
        } else {
          const error = await res.json();
          console.error("Upload failed:", error);
        }
      } catch (error) {
        console.error("Upload error:", error);
      }
    }
    
    // Clean up object URLs
    stagedPhotos.forEach(({ preview }) => URL.revokeObjectURL(preview));
    setStagedPhotos([]);
    
    return successCount;
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl p-0 flex flex-col">
        <SheetHeader className="p-6 pb-4 border-b shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <SheetTitle className="text-xl" data-testid="drawer-title-daily-log">
                Daily Job Log
              </SheetTitle>
              <SheetDescription className="mt-1 truncate">
                {jobName}
              </SheetDescription>
            </div>
            <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} data-testid="button-close-drawer">
              <X className="h-5 w-5" />
            </Button>
          </div>
        </SheetHeader>

        <ScrollArea className="flex-1">
          <div className="p-6 space-y-6">
            {/* Job Address Display */}
            {jobAddress && (
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-start gap-3">
                    <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                    <div>
                      <Label className="text-sm font-medium">Work Address</Label>
                      <p className="text-sm text-muted-foreground mt-1">{jobAddress}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Date */}
            <div>
              <Label htmlFor="logDate">Date</Label>
              <Input
                id="logDate"
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
                className="mt-1.5"
                data-testid="input-log-date"
              />
            </div>

            {/* Who is in charge */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-5 w-5" />
                  Who is in charge of your jobsite? *
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Select value={supervisorId} onValueChange={setSupervisorId}>
                  <SelectTrigger data-testid="select-supervisor">
                    <SelectValue placeholder="Select supervisor" />
                  </SelectTrigger>
                  <SelectContent>
                    {internalEmployees.map((emp) => (
                      <SelectItem key={emp.id} value={String(emp.id)}>
                        {emp.firstName} {emp.lastName} ({emp.role})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>

            {/* Scope of Works Completed */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardList className="h-5 w-5" />
                  Scope of Works Completed Today *
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Describe the work completed today..."
                  value={workPerformed}
                  onChange={(e) => setWorkPerformed(e.target.value)}
                  className="min-h-24"
                  data-testid="textarea-work-completed"
                />
              </CardContent>
            </Card>

            {/* Schedule Status */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Clock className="h-5 w-5" />
                  Is the job running ahead / on schedule / behind? *
                </CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup value={scheduleStatus} onValueChange={setScheduleStatus} className="flex flex-wrap gap-4">
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="ahead" id="ahead" data-testid="radio-ahead" />
                    <Label htmlFor="ahead" className="cursor-pointer">Ahead</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="on_schedule" id="on_schedule" data-testid="radio-on-schedule" />
                    <Label htmlFor="on_schedule" className="cursor-pointer">On Schedule</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="behind" id="behind" data-testid="radio-behind" />
                    <Label htmlFor="behind" className="cursor-pointer">Behind</Label>
                  </div>
                </RadioGroup>
              </CardContent>
            </Card>

            {/* Disruptions */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertTriangle className="h-5 w-5" />
                  Were there any disruptions?
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="hadDisruptions"
                    checked={hadDisruptions}
                    onCheckedChange={(checked) => setHadDisruptions(checked === true)}
                    data-testid="checkbox-disruptions"
                  />
                  <Label htmlFor="hadDisruptions" className="cursor-pointer">Yes, there were disruptions</Label>
                </div>
                {hadDisruptions && (
                  <Textarea
                    placeholder="Describe the disruptions..."
                    value={disruptions}
                    onChange={(e) => setDisruptions(e.target.value)}
                    className="min-h-20"
                    data-testid="textarea-disruptions"
                  />
                )}
              </CardContent>
            </Card>

            {/* Out of Scope Tasks */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Wrench className="h-5 w-5" />
                  Any tasks performed today outside the quoted scope?
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="List any out-of-scope tasks performed..."
                  value={outOfScopeTasks}
                  onChange={(e) => setOutOfScopeTasks(e.target.value)}
                  className="min-h-20"
                  data-testid="textarea-out-of-scope"
                />
              </CardContent>
            </Card>

            {/* Materials Needed */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Package className="h-5 w-5" />
                  What materials are running low or required?
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="List materials running low or needed..."
                  value={materialsNeeded}
                  onChange={(e) => setMaterialsNeeded(e.target.value)}
                  className="min-h-20"
                  data-testid="textarea-materials-needed"
                />
              </CardContent>
            </Card>

            {/* Defects and Errors */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertTriangle className="h-5 w-5" />
                  List any defects, damages, or errors needing rectification:
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Describe any defects, damages, or errors..."
                  value={defectsAndErrors}
                  onChange={(e) => setDefectsAndErrors(e.target.value)}
                  className="min-h-20"
                  data-testid="textarea-defects"
                />
              </CardContent>
            </Card>

            {/* Safety Hazards */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Shield className="h-5 w-5" />
                  Any safety hazards identified? Corrective actions taken:
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="hadSafetyHazards"
                    checked={hadSafetyHazards}
                    onCheckedChange={(checked) => setHadSafetyHazards(checked === true)}
                    data-testid="checkbox-safety-hazards"
                  />
                  <Label htmlFor="hadSafetyHazards" className="cursor-pointer">Yes, hazards were identified</Label>
                </div>
                {hadSafetyHazards && (
                  <Textarea
                    placeholder="Describe hazards and corrective actions taken..."
                    value={safetyHazards}
                    onChange={(e) => setSafetyHazards(e.target.value)}
                    className="min-h-20"
                    data-testid="textarea-safety-hazards"
                  />
                )}
              </CardContent>
            </Card>

            {/* SWMS Followed */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <HardHat className="h-5 w-5" />
                  SWMS followed?
                </CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup 
                  value={swmsFollowed ? "yes" : "no"} 
                  onValueChange={(v) => setSwmsFollowed(v === "yes")} 
                  className="flex gap-6"
                >
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="yes" id="swms-yes" data-testid="radio-swms-yes" />
                    <Label htmlFor="swms-yes" className="cursor-pointer">Yes</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="no" id="swms-no" data-testid="radio-swms-no" />
                    <Label htmlFor="swms-no" className="cursor-pointer">No</Label>
                  </div>
                </RadioGroup>
              </CardContent>
            </Card>

            {/* Near Misses */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertTriangle className="h-5 w-5" />
                  Any near misses or incidents?
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="hadNearMisses"
                    checked={hadNearMisses}
                    onCheckedChange={(checked) => setHadNearMisses(checked === true)}
                    data-testid="checkbox-near-misses"
                  />
                  <Label htmlFor="hadNearMisses" className="cursor-pointer">Yes, there were near misses or incidents</Label>
                </div>
                {hadNearMisses && (
                  <Textarea
                    placeholder="Describe near misses or incidents..."
                    value={nearMisses}
                    onChange={(e) => setNearMisses(e.target.value)}
                    className="min-h-20"
                    data-testid="textarea-near-misses"
                  />
                )}
              </CardContent>
            </Card>

            {/* Site Cleanliness */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="h-5 w-5" />
                  Site Cleanliness
                </CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup value={siteCleanliness} onValueChange={setSiteCleanliness} className="flex flex-wrap gap-4">
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="poor" id="clean-poor" data-testid="radio-clean-poor" />
                    <Label htmlFor="clean-poor" className="cursor-pointer">Poor</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="fair" id="clean-fair" data-testid="radio-clean-fair" />
                    <Label htmlFor="clean-fair" className="cursor-pointer">Fair</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="good" id="clean-good" data-testid="radio-clean-good" />
                    <Label htmlFor="clean-good" className="cursor-pointer">Good</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <RadioGroupItem value="excellent" id="clean-excellent" data-testid="radio-clean-excellent" />
                    <Label htmlFor="clean-excellent" className="cursor-pointer">Excellent</Label>
                  </div>
                </RadioGroup>
              </CardContent>
            </Card>

            {/* Work Remaining */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="h-5 w-5" />
                  What is left to complete? *
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Describe remaining work..."
                  value={workRemaining}
                  onChange={(e) => setWorkRemaining(e.target.value)}
                  className="min-h-20"
                  data-testid="textarea-work-remaining"
                />
              </CardContent>
            </Card>

            {/* Completion Check */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <CheckCircle2 className="h-5 w-5" />
                  Completion Check (End-of-task Only)
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-3">
                  <Checkbox
                    id="isTaskComplete"
                    checked={isTaskComplete}
                    onCheckedChange={(checked) => setIsTaskComplete(checked === true)}
                    data-testid="checkbox-task-complete"
                  />
                  <Label htmlFor="isTaskComplete" className="cursor-pointer">This task/phase is now complete</Label>
                </div>
                {isTaskComplete && (
                  <Textarea
                    placeholder="Any completion notes..."
                    value={completionNotes}
                    onChange={(e) => setCompletionNotes(e.target.value)}
                    className="min-h-16"
                    data-testid="textarea-completion-notes"
                  />
                )}
              </CardContent>
            </Card>

            {/* Internal Notes */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="h-5 w-5" />
                  Internal Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Private notes for internal use only..."
                  value={internalNotes}
                  onChange={(e) => setInternalNotes(e.target.value)}
                  className="min-h-20"
                  data-testid="textarea-internal-notes"
                />
              </CardContent>
            </Card>

            {/* Photos Upload (Mandatory) */}
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Camera className="h-5 w-5" />
                  Photos Upload
                  {photos.length > 0 && (
                    <Badge variant="secondary" className="ml-2">{photos.length}</Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent>
                {!currentLogId ? (
                  <div className="text-center py-6 text-muted-foreground border-2 border-dashed rounded-lg" data-testid="photos-save-first">
                    <Image className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm font-medium">Save the log first to add photos</p>
                    <p className="text-xs mt-1">Click Save below, then you can upload photos</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileSelect}
                      className="hidden"
                      data-testid="input-photo-file"
                    />
                    
                    <div className="grid grid-cols-3 gap-2">
                      {/* Existing uploaded photos */}
                      {photos.map((photo) => (
                        <div
                          key={photo.id}
                          className="relative aspect-square rounded-md overflow-hidden bg-muted group"
                          data-testid={`photo-${photo.id}`}
                        >
                          {photoUrls[photo.id] ? (
                            <img
                              src={photoUrls[photo.id]}
                              alt={photo.caption || "Daily log photo"}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                            </div>
                          )}
                          <Button
                            variant="destructive"
                            size="icon"
                            className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => deleteMutation.mutate(photo.id)}
                            data-testid={`button-delete-photo-${photo.id}`}
                          >
                            <Trash2 className="h-3 w-3" />
                          </Button>
                          <Badge
                            variant="secondary"
                            className="absolute bottom-1 left-1 text-[10px] px-1 py-0"
                          >
                            {photo.photoType}
                          </Badge>
                        </div>
                      ))}
                      
                      {/* Staged photos (not yet uploaded) */}
                      {stagedPhotos.map((staged, index) => (
                        <div
                          key={`staged-${index}`}
                          className="relative aspect-square rounded-md overflow-hidden bg-muted group ring-2 ring-primary/50"
                          data-testid={`staged-photo-${index}`}
                        >
                          <img
                            src={staged.preview}
                            alt={`Staged photo ${index + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <Button
                            variant="destructive"
                            size="icon"
                            className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                            onClick={() => removeStagedPhoto(index)}
                            data-testid={`button-remove-staged-${index}`}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                          <Badge
                            variant="default"
                            className="absolute bottom-1 left-1 text-[10px] px-1 py-0"
                          >
                            pending
                          </Badge>
                        </div>
                      ))}
                      
                      {/* Add photo button */}
                      {photos.length + stagedPhotos.length < MAX_PHOTOS && (
                        <Button
                          variant="outline"
                          className="aspect-square flex flex-col items-center justify-center gap-2 border-dashed"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploading}
                          data-testid="button-upload-photo"
                        >
                          {isUploading ? (
                            <Loader2 className="h-6 w-6 animate-spin" />
                          ) : (
                            <>
                              <Camera className="h-6 w-6" />
                              <span className="text-xs">Add Photos</span>
                              <span className="text-[10px] text-muted-foreground">
                                {photos.length + stagedPhotos.length}/{MAX_PHOTOS}
                              </span>
                            </>
                          )}
                        </Button>
                      )}
                    </div>

                    {photos.length === 0 && stagedPhotos.length === 0 && (
                      <p className="text-sm text-amber-600 dark:text-amber-400 flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4" />
                        At least one photo is required
                      </p>
                    )}
                    
                    {stagedPhotos.length > 0 && (
                      <p className="text-sm text-muted-foreground flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4 text-primary" />
                        {stagedPhotos.length} photo{stagedPhotos.length > 1 ? 's' : ''} ready to upload when you save
                      </p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </ScrollArea>

        <div className="p-4 border-t shrink-0 flex gap-3">
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel">
            Cancel
          </Button>
          <Button 
            variant="secondary"
            onClick={handleAiReview}
            disabled={aiAnalyzeMutation.isPending || !workPerformed.trim()}
            data-testid="button-ai-review"
          >
            {aiAnalyzeMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Sparkles className="h-4 w-4 mr-2" />
            )}
            AI Review
          </Button>
          <Button 
            className="flex-1" 
            onClick={handleSave}
            disabled={saveMutation.isPending}
            data-testid="button-save-log"
          >
            {saveMutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            {currentLogId ? "Update Log" : "Save Log"}
          </Button>
        </div>
      </SheetContent>

      {/* AI Review Dialog */}
      <Dialog open={showAiReview} onOpenChange={setShowAiReview}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              AI Suggestions
            </DialogTitle>
            <DialogDescription>
              Review the suggested improvements below. Click on each item to accept or reject it.
            </DialogDescription>
          </DialogHeader>
          
          <ScrollArea className="flex-1 pr-4">
            <div className="space-y-4">
              {aiSuggestions && Object.entries(aiSuggestions)
                .filter(([_, value]) => value.changed)
                .map(([fieldKey, { original, improved }]) => (
                  <Card 
                    key={fieldKey} 
                    className={`cursor-pointer transition-all ${
                      acceptedFields.has(fieldKey) 
                        ? "ring-2 ring-primary bg-primary/5" 
                        : "opacity-60"
                    }`}
                    onClick={() => toggleFieldAcceptance(fieldKey)}
                    data-testid={`ai-suggestion-${fieldKey}`}
                  >
                    <CardHeader className="py-3">
                      <CardTitle className="text-sm font-medium flex items-center justify-between gap-2">
                        <span>{fieldLabels[fieldKey] || fieldKey}</span>
                        {acceptedFields.has(fieldKey) ? (
                          <Badge variant="default" className="gap-1">
                            <Check className="h-3 w-3" />
                            Accepted
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Rejected</Badge>
                        )}
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="py-2 space-y-3">
                      <div>
                        <Label className="text-xs text-muted-foreground">Original</Label>
                        <p className="text-sm bg-muted p-2 rounded-md mt-1 line-through opacity-70">
                          {original}
                        </p>
                      </div>
                      <div>
                        <Label className="text-xs text-primary">Improved</Label>
                        <p className="text-sm bg-primary/10 p-2 rounded-md mt-1 border border-primary/20">
                          {improved}
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              
              {aiSuggestions && Object.entries(aiSuggestions).filter(([_, v]) => v.changed).length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <CheckCircle2 className="h-12 w-12 mx-auto mb-3 text-green-500" />
                  <p className="font-medium">Your log looks great!</p>
                  <p className="text-sm">No improvements needed.</p>
                </div>
              )}
            </div>
          </ScrollArea>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowAiReview(false)} data-testid="button-close-ai-review">
              <RotateCcw className="h-4 w-4 mr-2" />
              Keep Original
            </Button>
            <Button 
              onClick={applyAiSuggestions} 
              disabled={acceptedFields.size === 0}
              data-testid="button-apply-suggestions"
            >
              <Check className="h-4 w-4 mr-2" />
              Apply {acceptedFields.size} Change{acceptedFields.size !== 1 ? 's' : ''}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Scheduling Follow-up Dialog */}
      <Dialog open={showSchedulingDialog} onOpenChange={setShowSchedulingDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-primary" />
              Need More Time?
            </DialogTitle>
            <DialogDescription>
              {employeeName}, do you need another day here by yourself, or with another employee?
            </DialogDescription>
          </DialogHeader>
          
          {schedulingAnalysis?.analysis && (
            <Card className="bg-muted/50">
              <CardContent className="pt-4">
                <p className="text-sm text-muted-foreground">{schedulingAnalysis.analysis}</p>
                {schedulingAnalysis.suggestedDays > 1 && (
                  <p className="text-xs text-muted-foreground mt-2">
                    Estimated: ~{schedulingAnalysis.suggestedDays} additional days
                  </p>
                )}
              </CardContent>
            </Card>
          )}

          <RadioGroup value={schedulingChoice} onValueChange={setSchedulingChoice} className="space-y-3">
            <div className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer">
              <RadioGroupItem value="alone" id="alone" data-testid="radio-scheduling-alone" />
              <Label htmlFor="alone" className="cursor-pointer flex-1">
                By myself
              </Label>
            </div>
            <div className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer">
              <RadioGroupItem value="with_help" id="with_help" data-testid="radio-scheduling-with-help" />
              <Label htmlFor="with_help" className="cursor-pointer flex-1">
                With another employee
              </Label>
            </div>
            <div className="flex items-center space-x-3 p-3 rounded-lg border hover-elevate cursor-pointer">
              <RadioGroupItem value="other" id="other" data-testid="radio-scheduling-other" />
              <Label htmlFor="other" className="cursor-pointer flex-1">
                Other (specify)
              </Label>
            </div>
          </RadioGroup>

          {schedulingChoice === "other" && (
            <Textarea
              placeholder="Describe what you need..."
              value={schedulingNotes}
              onChange={(e) => setSchedulingNotes(e.target.value)}
              className="mt-2"
              data-testid="textarea-scheduling-notes"
            />
          )}

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={handleSkipScheduling} data-testid="button-skip-scheduling">
              Skip
            </Button>
            <Button 
              onClick={handleSchedulingSubmit}
              disabled={createSchedulingSuggestionMutation.isPending || (schedulingChoice === "other" && !schedulingNotes.trim())}
              data-testid="button-submit-scheduling"
            >
              {createSchedulingSuggestionMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
              ) : (
                <Check className="h-4 w-4 mr-2" />
              )}
              Submit
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Sheet>
  );
}
