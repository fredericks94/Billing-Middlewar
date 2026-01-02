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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  Cloud,
  Sun,
  CloudRain,
  Wind,
  Users,
  Clock,
  Camera,
  Plus,
  AlertCircle,
  X,
  Save,
  HardHat,
  Truck,
  FileText,
  Trash2,
  Upload,
  Image,
  Loader2,
} from "lucide-react";

interface DailyLogDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: number;
  jobName: string;
  existingLogId?: number;
}

interface CrewMember {
  employeeId: number;
  name: string;
  role: string;
  hoursWorked: number;
  present: boolean;
}

interface WeatherCondition {
  condition: "sunny" | "cloudy" | "rainy" | "windy" | "stormy";
  tempHigh: number;
  tempLow: number;
  notes: string;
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

export function DailyLogDrawer({ open, onOpenChange, jobId, jobName, existingLogId }: DailyLogDrawerProps) {
  const { toast } = useToast();
  const today = new Date().toISOString().split("T")[0];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentLogId, setCurrentLogId] = useState<number | undefined>(existingLogId);
  const [logDate, setLogDate] = useState(today);
  const [notes, setNotes] = useState("");
  const [workCompleted, setWorkCompleted] = useState("");
  const [issuesEncountered, setIssuesEncountered] = useState("");
  const [materialsUsed, setMaterialsUsed] = useState("");
  const [visitorsOnSite, setVisitorsOnSite] = useState("");
  const [isUploading, setIsUploading] = useState(false);
  const [photoUrls, setPhotoUrls] = useState<Record<number, string>>({});
  
  const [weather, setWeather] = useState<WeatherCondition>({
    condition: "sunny",
    tempHigh: 25,
    tempLow: 15,
    notes: ""
  });

  const [safetyAcknowledged, setSafetyAcknowledged] = useState(false);
  const [siteTidy, setSiteTidy] = useState(false);
  const [hazardsIdentified, setHazardsIdentified] = useState(false);
  const [hazardNotes, setHazardNotes] = useState("");

  const [crewOnSite, setCrewOnSite] = useState<CrewMember[]>([]);

  useEffect(() => {
    setCurrentLogId(existingLogId);
  }, [existingLogId]);

  const { data: employees = [] } = useQuery<any[]>({
    queryKey: ["/api/employees"],
  });

  const { data: timeEntries = [] } = useQuery<any[]>({
    queryKey: ["/api/time-entries"],
  });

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

  const jobTimeEntries = timeEntries.filter((entry: any) => {
    const entryDate = entry.clockIn ? new Date(entry.clockIn).toISOString().split("T")[0] : null;
    return entry.jobId === jobId && entryDate === logDate;
  });

  const saveMutation = useMutation({
    mutationFn: async (data: any): Promise<{ id: number } | null> => {
      if (currentLogId) {
        const res = await apiRequest("PATCH", `/api/daily-logs/${currentLogId}`, data);
        return res.json();
      }
      const res = await apiRequest("POST", "/api/daily-logs", data);
      return res.json();
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ["/api/daily-logs"] });
      if (!currentLogId && result?.id) {
        setCurrentLogId(result.id);
        toast({
          title: "Log Created",
          description: "Daily log saved. You can now add photos.",
        });
      } else {
        toast({
          title: "Daily Log Saved",
          description: `Log for ${logDate} has been saved successfully.`,
        });
        onOpenChange(false);
      }
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save daily log. Please try again.",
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

  const handleSave = () => {
    const logData = {
      jobId: String(jobId),
      jobName: jobName,
      date: logDate,
      supervisorId: 1,
      createdById: 1,
      workPerformed: workCompleted || "Work in progress",
      materialsUsed: materialsUsed || null,
      issuesEncountered: issuesEncountered || null,
      nextDayPlan: notes || null,
      safetyIncidents: hazardsIdentified,
      safetyNotes: hazardNotes || null,
      weatherConditions: `${weather.condition}, High: ${weather.tempHigh}°C, Low: ${weather.tempLow}°C${weather.notes ? ` - ${weather.notes}` : ''}`,
      totalWorkersOnSite: crewOnSite.filter(c => c.present).length || 1,
    };
    saveMutation.mutate(logData);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !currentLogId) return;

    setIsUploading(true);
    
    for (const file of Array.from(files)) {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("photoType", "progress");
      
      try {
        const res = await fetch(`/api/daily-logs/${currentLogId}/photos/upload`, {
          method: "POST",
          body: formData,
        });
        
        if (!res.ok) {
          const error = await res.json();
          throw new Error(error.error || "Upload failed");
        }
      } catch (error) {
        toast({
          title: "Upload Failed",
          description: error instanceof Error ? error.message : "Failed to upload photo",
          variant: "destructive",
        });
      }
    }

    setIsUploading(false);
    refetchPhotos();
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    toast({ title: "Photos uploaded", description: `${files.length} photo(s) uploaded successfully` });
  };

  const weatherIcons = {
    sunny: Sun,
    cloudy: Cloud,
    rainy: CloudRain,
    windy: Wind,
    stormy: CloudRain,
  };

  const WeatherIcon = weatherIcons[weather.condition];

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-2xl p-0 flex flex-col">
        <SheetHeader className="p-6 pb-4 border-b shrink-0">
          <div className="flex items-center justify-between">
            <div>
              <SheetTitle className="text-xl" data-testid="drawer-title-daily-log">
                Daily Log
              </SheetTitle>
              <SheetDescription className="mt-1">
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

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <WeatherIcon className="h-5 w-5 text-yellow-500" />
                  Weather Conditions
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-2">
                  {(["sunny", "cloudy", "rainy", "windy", "stormy"] as const).map((condition) => {
                    const Icon = weatherIcons[condition];
                    return (
                      <Button
                        key={condition}
                        variant={weather.condition === condition ? "default" : "outline"}
                        size="sm"
                        onClick={() => setWeather({ ...weather, condition })}
                        data-testid={`button-weather-${condition}`}
                      >
                        <Icon className="h-4 w-4 mr-1" />
                        {condition.charAt(0).toUpperCase() + condition.slice(1)}
                      </Button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="tempHigh">High Temp</Label>
                    <div className="flex items-center gap-2 mt-1.5">
                      <Input
                        id="tempHigh"
                        type="number"
                        value={weather.tempHigh}
                        onChange={(e) => setWeather({ ...weather, tempHigh: parseInt(e.target.value) || 0 })}
                        className="w-20"
                        data-testid="input-temp-high"
                      />
                      <span className="text-sm text-muted-foreground">C</span>
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="tempLow">Low Temp</Label>
                    <div className="flex items-center gap-2 mt-1.5">
                      <Input
                        id="tempLow"
                        type="number"
                        value={weather.tempLow}
                        onChange={(e) => setWeather({ ...weather, tempLow: parseInt(e.target.value) || 0 })}
                        className="w-20"
                        data-testid="input-temp-low"
                      />
                      <span className="text-sm text-muted-foreground">C</span>
                    </div>
                  </div>
                </div>
                <div>
                  <Label htmlFor="weatherNotes">Weather Notes</Label>
                  <Input
                    id="weatherNotes"
                    placeholder="Any weather-related notes..."
                    value={weather.notes}
                    onChange={(e) => setWeather({ ...weather, notes: e.target.value })}
                    className="mt-1.5"
                    data-testid="input-weather-notes"
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-5 w-5" />
                  Crew On Site
                </CardTitle>
              </CardHeader>
              <CardContent>
                {jobTimeEntries.length > 0 ? (
                  <div className="space-y-3">
                    {jobTimeEntries.map((entry: any) => {
                      const employee = employees.find((e: any) => e.id === entry.employeeId);
                      return (
                        <div key={entry.id} className="flex items-center justify-between p-3 rounded-md bg-muted/50" data-testid={`crew-entry-${entry.id}`}>
                          <div className="flex items-center gap-3">
                            <Avatar className="h-9 w-9">
                              <AvatarFallback>
                                {employee?.name?.split(" ").map((n: string) => n[0]).join("") || "?"}
                              </AvatarFallback>
                            </Avatar>
                            <div>
                              <p className="font-medium text-sm">{employee?.name || "Unknown"}</p>
                              <p className="text-xs text-muted-foreground">{employee?.role || "Worker"}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <Badge variant="outline">
                              <Clock className="h-3 w-3 mr-1" />
                              {entry.totalHours?.toFixed(1) || "0"} hrs
                            </Badge>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-center py-6 text-muted-foreground" data-testid="no-crew-message">
                    <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No time entries for this date</p>
                    <p className="text-xs mt-1">Crew will appear here when they clock in</p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="h-5 w-5" />
                  Work Completed Today
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Describe work completed today..."
                  value={workCompleted}
                  onChange={(e) => setWorkCompleted(e.target.value)}
                  className="min-h-24"
                  data-testid="textarea-work-completed"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Truck className="h-5 w-5" />
                  Materials Used
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="List materials used on site today..."
                  value={materialsUsed}
                  onChange={(e) => setMaterialsUsed(e.target.value)}
                  className="min-h-20"
                  data-testid="textarea-materials-used"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <AlertCircle className="h-5 w-5" />
                  Issues / Delays
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Document any issues or delays encountered..."
                  value={issuesEncountered}
                  onChange={(e) => setIssuesEncountered(e.target.value)}
                  className="min-h-20"
                  data-testid="textarea-issues"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <HardHat className="h-5 w-5" />
                  Safety Acknowledgements
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="safetyAck"
                    checked={safetyAcknowledged}
                    onCheckedChange={(checked) => setSafetyAcknowledged(checked === true)}
                    data-testid="checkbox-safety-acknowledged"
                  />
                  <div className="space-y-1">
                    <Label htmlFor="safetyAck" className="font-medium cursor-pointer">
                      SWMS Reviewed
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      All crew have reviewed the Safe Work Method Statement
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="siteTidy"
                    checked={siteTidy}
                    onCheckedChange={(checked) => setSiteTidy(checked === true)}
                    data-testid="checkbox-site-tidy"
                  />
                  <div className="space-y-1">
                    <Label htmlFor="siteTidy" className="font-medium cursor-pointer">
                      Site Left Tidy
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      Work area cleaned and secured at end of day
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="hazards"
                    checked={hazardsIdentified}
                    onCheckedChange={(checked) => setHazardsIdentified(checked === true)}
                    data-testid="checkbox-hazards"
                  />
                  <div className="space-y-1">
                    <Label htmlFor="hazards" className="font-medium cursor-pointer">
                      Hazards Identified
                    </Label>
                    <p className="text-xs text-muted-foreground">
                      New hazards were identified and addressed
                    </p>
                  </div>
                </div>
                {hazardsIdentified && (
                  <div className="ml-6">
                    <Textarea
                      placeholder="Describe hazards identified and actions taken..."
                      value={hazardNotes}
                      onChange={(e) => setHazardNotes(e.target.value)}
                      className="min-h-16"
                      data-testid="textarea-hazard-notes"
                    />
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Camera className="h-5 w-5" />
                  Photos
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
                      
                      <Button
                        variant="outline"
                        className="aspect-square flex flex-col gap-1"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploading}
                        data-testid="button-add-photo"
                      >
                        {isUploading ? (
                          <Loader2 className="h-6 w-6 animate-spin" />
                        ) : (
                          <>
                            <Upload className="h-6 w-6" />
                            <span className="text-xs">Add Photo</span>
                          </>
                        )}
                      </Button>
                    </div>
                    
                    <p className="text-xs text-muted-foreground">
                      Tap to add photos from your device. Photos help document daily progress.
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <Users className="h-5 w-5" />
                  Visitors On Site
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Input
                  placeholder="List any visitors on site today..."
                  value={visitorsOnSite}
                  onChange={(e) => setVisitorsOnSite(e.target.value)}
                  data-testid="input-visitors"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <FileText className="h-5 w-5" />
                  Additional Notes
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Textarea
                  placeholder="Any additional notes for this day..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="min-h-20"
                  data-testid="textarea-notes"
                />
              </CardContent>
            </Card>
          </div>
        </ScrollArea>

        <div className="p-4 border-t shrink-0 flex gap-3">
          <Button variant="outline" className="flex-1" onClick={() => onOpenChange(false)} data-testid="button-cancel">
            Cancel
          </Button>
          <Button 
            className="flex-1" 
            onClick={handleSave}
            disabled={saveMutation.isPending}
            data-testid="button-save-daily-log"
          >
            <Save className="h-4 w-4 mr-2" />
            {saveMutation.isPending ? "Saving..." : (currentLogId ? "Save Changes" : "Save Log")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
