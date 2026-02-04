import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { format } from "date-fns";
import { 
  AlertTriangle, 
  Plus, 
  Search, 
  MapPin,
  User,
  Clock,
  DollarSign,
  Camera,
  Image,
  CheckCircle2,
  XCircle,
  Play,
  Eye,
  Wrench,
  ClipboardCheck,
  ChevronRight,
  ChevronDown,
  Building2,
  X
} from "lucide-react";
import type { JobDefect, InsertJobDefect, DefectPhoto, InsertDefectPhoto, JobtreadJob, Employee } from "@shared/schema";

const defectFormSchema = z.object({
  title: z.string().min(1, "Title is required"),
  description: z.string().min(1, "Description is required"),
  jobId: z.string().optional(),
  jobName: z.string().optional(),
  severity: z.enum(["minor", "moderate", "major", "critical"]).default("minor"),
  responsibleEmployeeId: z.coerce.number().optional(),
  reportedBy: z.string().optional(),
  estimatedFixHours: z.coerce.number().min(0).optional(),
});

type DefectFormData = z.infer<typeof defectFormSchema>;

const SEVERITY_CONFIG = {
  minor: { label: "Minor", badgeClass: "", icon: null },
  moderate: { label: "Moderate", badgeClass: "badge-gradient-warning", icon: AlertTriangle },
  major: { label: "Major", badgeClass: "badge-gradient-accent", icon: AlertTriangle },
  critical: { label: "Critical", badgeClass: "badge-gradient-destructive", icon: AlertTriangle },
};

const STATUS_CONFIG = {
  reported: { label: "Reported", badgeClass: "", icon: ClipboardCheck },
  assigned: { label: "Assigned", badgeClass: "badge-gradient-accent", icon: User },
  in_progress: { label: "In Progress", badgeClass: "badge-gradient-warning", icon: Play },
  fixed: { label: "Fixed", badgeClass: "badge-gradient-primary", icon: Wrench },
  verified: { label: "Verified", badgeClass: "badge-gradient-success", icon: CheckCircle2 },
  closed: { label: "Closed", badgeClass: "", icon: CheckCircle2 },
};

const WORKFLOW_STEPS = ["reported", "assigned", "in_progress", "fixed", "verified", "closed"];

function getSeverityBadge(severity: string) {
  const config = SEVERITY_CONFIG[severity as keyof typeof SEVERITY_CONFIG] || SEVERITY_CONFIG.minor;
  const Icon = config.icon;
  return (
    <Badge variant="outline" className={config.badgeClass}>
      {Icon && <Icon className="h-3 w-3 mr-1" />}
      {config.label}
    </Badge>
  );
}

function getStatusBadge(status: string) {
  const config = STATUS_CONFIG[status as keyof typeof STATUS_CONFIG] || STATUS_CONFIG.reported;
  const Icon = config.icon;
  return (
    <Badge variant="outline" className={config.badgeClass}>
      {Icon && <Icon className="h-3 w-3 mr-1" />}
      {config.label}
    </Badge>
  );
}

function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "-";
  const d = new Date(date);
  return d.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatCurrency(value: number | null | undefined): string {
  if (value === null || value === undefined) return "$0.00";
  return `$${value.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

interface DefectWithPhotos extends JobDefect {
  photos?: DefectPhoto[];
}

function StatusTimeline({ currentStatus }: { currentStatus: string }) {
  const currentIndex = WORKFLOW_STEPS.indexOf(currentStatus);
  
  return (
    <div className="flex items-center gap-1 overflow-x-auto py-2">
      {WORKFLOW_STEPS.map((step, index) => {
        const config = STATUS_CONFIG[step as keyof typeof STATUS_CONFIG];
        const isCompleted = index < currentIndex;
        const isCurrent = index === currentIndex;
        const Icon = config.icon;
        
        return (
          <div key={step} className="flex items-center">
            <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md text-xs ${
              isCurrent 
                ? "bg-primary/10 text-primary font-medium" 
                : isCompleted 
                  ? "text-muted-foreground" 
                  : "text-muted-foreground/50"
            }`}>
              {Icon && <Icon className={`h-3 w-3 ${isCompleted ? "text-green-500" : ""}`} />}
              <span>{config.label}</span>
              {isCompleted && <CheckCircle2 className="h-3 w-3 text-green-500" />}
            </div>
            {index < WORKFLOW_STEPS.length - 1 && (
              <ChevronRight className="h-4 w-4 text-muted-foreground/30 flex-shrink-0" />
            )}
          </div>
        );
      })}
    </div>
  );
}

function PhotoGallery({ photos, onDelete }: { photos: DefectPhoto[]; onDelete?: (id: number) => void }) {
  const photosByType = useMemo(() => {
    return {
      before: photos.filter(p => p.photoType === "before"),
      during: photos.filter(p => p.photoType === "during"),
      after: photos.filter(p => p.photoType === "after"),
    };
  }, [photos]);
  
  const photoTypeLabels = {
    before: { label: "Before", badgeClass: "badge-gradient-destructive" },
    during: { label: "During", badgeClass: "badge-gradient-warning" },
    after: { label: "After", badgeClass: "badge-gradient-success" },
  };
  
  if (photos.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground">
        <Camera className="h-8 w-8 mx-auto mb-2 opacity-50" />
        <p className="text-sm">No photos attached</p>
      </div>
    );
  }
  
  return (
    <div className="space-y-4">
      {(["before", "during", "after"] as const).map(type => {
        const typePhotos = photosByType[type];
        if (typePhotos.length === 0) return null;
        
        return (
          <div key={type}>
            <div className="flex items-center gap-2 mb-2">
              <Badge variant="outline" className={photoTypeLabels[type].badgeClass}>
                {photoTypeLabels[type].label}
              </Badge>
              <span className="text-xs text-muted-foreground">({typePhotos.length} photos)</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {typePhotos.map(photo => (
                <div key={photo.id} className="relative group aspect-square rounded-md overflow-hidden border bg-muted">
                  <img 
                    src={photo.photoPath} 
                    alt={photo.caption || "Defect photo"} 
                    className="w-full h-full object-cover"
                  />
                  {photo.caption && (
                    <div className="absolute bottom-0 left-0 right-0 bg-black/60 text-white text-xs p-1 truncate">
                      {photo.caption}
                    </div>
                  )}
                  {onDelete && (
                    <Button
                      size="icon"
                      variant="destructive"
                      className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => onDelete(photo.id)}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function DefectCard({ 
  defect, 
  employees, 
  isExpanded, 
  onToggle 
}: { 
  defect: DefectWithPhotos; 
  employees: Employee[];
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const responsibleEmployee = employees.find(e => e.id === defect.responsibleEmployeeId);
  const assignedEmployee = employees.find(e => e.id === defect.assignedTo);
  const totalCost = (defect.materialsCost || 0) + (defect.laborCost || 0) + (defect.otherCosts || 0);
  const photoCount = defect.photos?.length || 0;
  
  return (
    <Card className="overflow-hidden">
      <div 
        className="cursor-pointer hover-elevate"
        onClick={onToggle}
        data-testid={`card-defect-${defect.id}`}
      >
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <h3 className="font-medium truncate" data-testid={`text-defect-title-${defect.id}`}>
                  {defect.title}
                </h3>
                {getSeverityBadge(defect.severity)}
                {getStatusBadge(defect.status)}
              </div>
              <p className="text-sm text-muted-foreground line-clamp-2 mb-2">
                {defect.description}
              </p>
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                {defect.jobName && (
                  <div className="flex items-center gap-1">
                    <Building2 className="h-3 w-3" />
                    <span className="truncate max-w-[150px]">{defect.jobName}</span>
                  </div>
                )}
                {defect.location && (
                  <div className="flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    <span>{defect.location}</span>
                  </div>
                )}
                {responsibleEmployee && (
                  <div className="flex items-center gap-1">
                    <User className="h-3 w-3" />
                    <span>Resp: {responsibleEmployee.firstName} {responsibleEmployee.lastName}</span>
                  </div>
                )}
                {assignedEmployee && (
                  <div className="flex items-center gap-1">
                    <Wrench className="h-3 w-3" />
                    <span>Fix: {assignedEmployee.firstName} {assignedEmployee.lastName}</span>
                  </div>
                )}
                {totalCost > 0 && (
                  <div className="flex items-center gap-1">
                    <DollarSign className="h-3 w-3" />
                    <span>{formatCurrency(totalCost)}</span>
                  </div>
                )}
                {photoCount > 0 && (
                  <div className="flex items-center gap-1">
                    <Camera className="h-3 w-3" />
                    <span>{photoCount} photos</span>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center">
              {isExpanded ? (
                <ChevronDown className="h-5 w-5 text-muted-foreground" />
              ) : (
                <ChevronRight className="h-5 w-5 text-muted-foreground" />
              )}
            </div>
          </div>
        </CardContent>
      </div>
    </Card>
  );
}

function DefectDetailPanel({ 
  defect, 
  employees, 
  onClose,
  onStatusChange,
  onPhotoDelete,
  onPhotoUpload
}: { 
  defect: DefectWithPhotos; 
  employees: Employee[];
  onClose: () => void;
  onStatusChange: (newStatus: string, assignedTo?: number) => void;
  onPhotoDelete?: (id: number) => void;
  onPhotoUpload?: (file: File, photoType: string) => void;
}) {
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<string>("");
  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [selectedPhotoType, setSelectedPhotoType] = useState<string>("before");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };
  
  const handleUploadSubmit = () => {
    if (selectedFile && onPhotoUpload) {
      onPhotoUpload(selectedFile, selectedPhotoType);
      setUploadDialogOpen(false);
      setSelectedFile(null);
      setPreviewUrl(null);
      setSelectedPhotoType("before");
    }
  };
  
  const handleUploadClose = () => {
    setUploadDialogOpen(false);
    setSelectedFile(null);
    setPreviewUrl(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
  };
  
  const responsibleEmployee = employees.find(e => e.id === defect.responsibleEmployeeId);
  const assignedEmployee = employees.find(e => e.id === defect.assignedTo);
  
  const handleAssign = () => {
    if (selectedEmployee) {
      onStatusChange("assigned", parseInt(selectedEmployee));
      setAssignDialogOpen(false);
      setSelectedEmployee("");
    }
  };
  
  const handleVerify = (approve: boolean) => {
    if (approve) {
      onStatusChange("verified");
    } else {
      setIsRejecting(true);
      onStatusChange("assigned");
      setIsRejecting(false);
    }
    setVerifyDialogOpen(false);
  };
  
  const getActionButtons = () => {
    switch (defect.status) {
      case "reported":
        return (
          <Button onClick={() => setAssignDialogOpen(true)} data-testid="button-assign-defect">
            <User className="h-4 w-4 mr-2" />
            Assign to Employee
          </Button>
        );
      case "assigned":
        return (
          <Button onClick={() => onStatusChange("in_progress")} data-testid="button-start-fix">
            <Play className="h-4 w-4 mr-2" />
            Start Fix
          </Button>
        );
      case "in_progress":
        return (
          <Button onClick={() => onStatusChange("fixed")} data-testid="button-mark-fixed">
            <Wrench className="h-4 w-4 mr-2" />
            Mark as Fixed
          </Button>
        );
      case "fixed":
        return (
          <Button onClick={() => setVerifyDialogOpen(true)} data-testid="button-verify">
            <Eye className="h-4 w-4 mr-2" />
            Verify Fix
          </Button>
        );
      case "verified":
        return (
          <Button onClick={() => onStatusChange("closed")} data-testid="button-close-defect">
            <CheckCircle2 className="h-4 w-4 mr-2" />
            Close Defect
          </Button>
        );
      default:
        return null;
    }
  };
  
  return (
    <Card className="mt-2 border-primary/20">
      <CardContent className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-medium">Defect Details</h4>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        
        <StatusTimeline currentStatus={defect.status} />
        
        <Separator />
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Description</div>
              <p className="text-sm">{defect.description}</p>
            </div>
            
            {defect.location && (
              <div>
                <div className="text-xs text-muted-foreground mb-1">Location</div>
                <p className="text-sm">{defect.location}</p>
              </div>
            )}
            
            {defect.rootCause && (
              <div>
                <div className="text-xs text-muted-foreground mb-1">Root Cause</div>
                <p className="text-sm">{defect.rootCause}</p>
              </div>
            )}
            
            {defect.preventiveMeasures && (
              <div>
                <div className="text-xs text-muted-foreground mb-1">Preventive Measures</div>
                <p className="text-sm">{defect.preventiveMeasures}</p>
              </div>
            )}
            
            {defect.notes && (
              <div>
                <div className="text-xs text-muted-foreground mb-1">Notes</div>
                <p className="text-sm">{defect.notes}</p>
              </div>
            )}
          </div>
          
          <div className="space-y-3">
            <div>
              <div className="text-xs text-muted-foreground mb-1">Cost Breakdown</div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Materials</span>
                  <span>{formatCurrency(defect.materialsCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Labor</span>
                  <span>{formatCurrency(defect.laborCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Other</span>
                  <span>{formatCurrency(defect.otherCosts)}</span>
                </div>
                <Separator className="my-1" />
                <div className="flex justify-between font-medium">
                  <span>Total</span>
                  <span>{formatCurrency(defect.totalCost)}</span>
                </div>
              </div>
            </div>
            
            {defect.fixHours && (
              <div>
                <div className="text-xs text-muted-foreground mb-1">Fix Time</div>
                <p className="text-sm">{defect.fixHours} hours</p>
              </div>
            )}
            
            <div>
              <div className="text-xs text-muted-foreground mb-1">Timeline</div>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span>Reported</span>
                  <span>{formatDate(defect.reportedAt)}</span>
                </div>
                {defect.fixStartedAt && (
                  <div className="flex justify-between">
                    <span>Fix Started</span>
                    <span>{formatDate(defect.fixStartedAt)}</span>
                  </div>
                )}
                {defect.fixCompletedAt && (
                  <div className="flex justify-between">
                    <span>Fix Completed</span>
                    <span>{formatDate(defect.fixCompletedAt)}</span>
                  </div>
                )}
                {defect.verifiedAt && (
                  <div className="flex justify-between">
                    <span>Verified</span>
                    <span>{formatDate(defect.verifiedAt)}</span>
                  </div>
                )}
              </div>
            </div>
            
            <div className="flex items-center gap-2 pt-2">
              {responsibleEmployee && (
                <div className="text-xs">
                  <span className="text-muted-foreground">Responsible: </span>
                  <span>{responsibleEmployee.firstName} {responsibleEmployee.lastName}</span>
                </div>
              )}
              {assignedEmployee && (
                <div className="text-xs">
                  <span className="text-muted-foreground">Assigned: </span>
                  <span>{assignedEmployee.firstName} {assignedEmployee.lastName}</span>
                </div>
              )}
            </div>
          </div>
        </div>
        
        <Separator />
        
        <div>
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs text-muted-foreground">Photos</div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setUploadDialogOpen(true)}
              data-testid="button-upload-photo"
            >
              <Camera className="h-4 w-4 mr-1" />
              Add Photo
            </Button>
          </div>
          <PhotoGallery photos={defect.photos || []} onDelete={onPhotoDelete} />
        </div>
        
        <Separator />
        
        <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Upload Photo</DialogTitle>
              <DialogDescription>
                Add a photo to document this defect.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div>
                <label className="text-sm font-medium mb-2 block">Photo Type</label>
                <Select value={selectedPhotoType} onValueChange={setSelectedPhotoType}>
                  <SelectTrigger data-testid="select-photo-type">
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="before">Before</SelectItem>
                    <SelectItem value="during">During Fix</SelectItem>
                    <SelectItem value="after">After Fix</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">Select Photo</label>
                <Input 
                  type="file" 
                  accept="image/*" 
                  onChange={handleFileChange}
                  data-testid="input-photo-file"
                />
              </div>
              {previewUrl && (
                <div className="mt-2">
                  <label className="text-sm font-medium mb-2 block">Preview</label>
                  <div className="relative aspect-video rounded-md overflow-hidden border bg-muted">
                    <img 
                      src={previewUrl} 
                      alt="Preview" 
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleUploadClose}>Cancel</Button>
              <Button 
                onClick={handleUploadSubmit} 
                disabled={!selectedFile}
                data-testid="button-confirm-upload"
              >
                Upload Photo
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        
        <div className="flex justify-end gap-2">
          {getActionButtons()}
        </div>
        
        <Dialog open={assignDialogOpen} onOpenChange={setAssignDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Assign Employee</DialogTitle>
              <DialogDescription>
                Select an employee to fix this defect.
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
                <SelectTrigger data-testid="select-assign-employee">
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>
                <SelectContent>
                  {employees.filter(e => e.status === "active").map(emp => (
                    <SelectItem key={emp.id} value={emp.id.toString()}>
                      {emp.firstName} {emp.lastName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAssignDialogOpen(false)}>Cancel</Button>
              <Button onClick={handleAssign} disabled={!selectedEmployee} data-testid="button-confirm-assign">
                Assign
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        
        <AlertDialog open={verifyDialogOpen} onOpenChange={setVerifyDialogOpen}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Verify Fix</AlertDialogTitle>
              <AlertDialogDescription>
                Has this defect been properly fixed? You can approve or reject the fix.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <Button 
                variant="destructive" 
                onClick={() => handleVerify(false)}
                data-testid="button-reject-fix"
              >
                <XCircle className="h-4 w-4 mr-2" />
                Reject (Back to Assigned)
              </Button>
              <Button 
                onClick={() => handleVerify(true)}
                data-testid="button-approve-fix"
              >
                <CheckCircle2 className="h-4 w-4 mr-2" />
                Approve
              </Button>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </CardContent>
    </Card>
  );
}

export default function DefectsPage() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("__all__");
  const [severityFilter, setSeverityFilter] = useState<string>("__all__");
  const [jobFilter, setJobFilter] = useState<string>("__all__");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [expandedDefectId, setExpandedDefectId] = useState<number | null>(null);
  
  const { data: defects, isLoading } = useQuery<DefectWithPhotos[]>({
    queryKey: ["/api/defects"],
  });
  
  const { data: jobs } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });
  
  const { data: employees } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
  });
  
  const form = useForm<DefectFormData>({
    resolver: zodResolver(defectFormSchema),
    defaultValues: {
      title: "",
      description: "",
      jobId: "",
      jobName: "",
      severity: "minor",
      responsibleEmployeeId: undefined,
      reportedBy: "",
      estimatedFixHours: undefined,
    },
  });
  
  const createMutation = useMutation({
    mutationFn: async (data: InsertJobDefect) => {
      const response = await apiRequest("POST", "/api/defects", data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/defects"] });
      setIsDialogOpen(false);
      form.reset();
      toast({
        title: "Defect reported",
        description: "The defect has been created successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create defect.",
        variant: "destructive",
      });
    },
  });
  
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertJobDefect> }) => {
      const response = await apiRequest("PATCH", `/api/defects/${id}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/defects"] });
      toast({
        title: "Defect updated",
        description: "The defect has been updated successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update defect.",
        variant: "destructive",
      });
    },
  });
  
  const deletePhotoMutation = useMutation({
    mutationFn: async (photoId: number) => {
      await apiRequest("DELETE", `/api/defect-photos/${photoId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/defects"] });
      toast({
        title: "Photo deleted",
        description: "The photo has been removed.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete photo.",
        variant: "destructive",
      });
    },
  });
  
  const uploadPhotoMutation = useMutation({
    mutationFn: async ({ defectId, file, photoType }: { defectId: number; file: File; photoType: string }) => {
      const formData = new FormData();
      formData.append("photo", file);
      formData.append("photoType", photoType);
      
      const response = await fetch(`/api/defects/${defectId}/photos`, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      
      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.message || "Failed to upload photo");
      }
      
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/defects"] });
      toast({
        title: "Photo uploaded",
        description: "The photo has been added to this defect.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to upload photo.",
        variant: "destructive",
      });
    },
  });
  
  const handleSubmit = (data: DefectFormData) => {
    const selectedJob = jobs?.find(j => j.jobtreadId === data.jobId);
    const payload: InsertJobDefect = {
      title: data.title,
      description: data.description,
      location: selectedJob?.address || null,
      jobId: data.jobId || null,
      jobName: selectedJob?.name || data.jobName || null,
      severity: data.severity,
      responsibleEmployeeId: data.responsibleEmployeeId || null,
      reportedBy: data.reportedBy || null,
      estimatedFixHours: data.estimatedFixHours || null,
    };
    createMutation.mutate(payload);
  };
  
  const handleStatusChange = (defectId: number, newStatus: string, assignedTo?: number) => {
    const updates: Partial<InsertJobDefect> = { status: newStatus };
    
    if (assignedTo !== undefined) {
      updates.assignedTo = assignedTo;
    }
    
    if (newStatus === "in_progress") {
      updates.fixStartedAt = new Date();
    } else if (newStatus === "fixed") {
      updates.fixCompletedAt = new Date();
    } else if (newStatus === "verified") {
      updates.verifiedAt = new Date();
    }
    
    updateMutation.mutate({ id: defectId, data: updates });
  };
  
  const handlePhotoDelete = (photoId: number) => {
    deletePhotoMutation.mutate(photoId);
  };
  
  const handlePhotoUpload = (defectId: number, file: File, photoType: string) => {
    uploadPhotoMutation.mutate({ defectId, file, photoType });
  };
  
  const filteredDefects = useMemo(() => {
    if (!defects) return [];
    
    return defects.filter(defect => {
      if (statusFilter !== "__all__" && defect.status !== statusFilter) return false;
      if (severityFilter !== "__all__" && defect.severity !== severityFilter) return false;
      if (jobFilter !== "__all__" && defect.jobId !== jobFilter) return false;
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesTitle = defect.title.toLowerCase().includes(query);
        const matchesDesc = defect.description?.toLowerCase().includes(query);
        const matchesJob = defect.jobName?.toLowerCase().includes(query);
        if (!matchesTitle && !matchesDesc && !matchesJob) return false;
      }
      return true;
    });
  }, [defects, statusFilter, severityFilter, jobFilter, searchQuery]);
  
  const stats = useMemo(() => {
    if (!defects) return { total: 0, open: 0, critical: 0, totalCost: 0 };
    
    return {
      total: defects.length,
      open: defects.filter(d => !["verified", "closed"].includes(d.status)).length,
      critical: defects.filter(d => d.severity === "critical" && d.status !== "closed").length,
      totalCost: defects.reduce((sum, d) => sum + (d.totalCost || 0), 0),
    };
  }, [defects]);
  
  const uniqueJobs = useMemo(() => {
    if (!defects) return [];
    const jobMap = new Map<string, string>();
    defects.forEach(d => {
      if (d.jobId && d.jobName) {
        jobMap.set(d.jobId, d.jobName);
      }
    });
    return Array.from(jobMap.entries()).map(([id, name]) => ({ id, name }));
  }, [defects]);
  
  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Defect Tracking</h1>
          <p className="text-muted-foreground">Track and manage job defects</p>
        </div>
        <Button onClick={() => setIsDialogOpen(true)} data-testid="button-report-defect">
          <Plus className="h-4 w-4 mr-2" />
          Report Defect
        </Button>
      </div>
      
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Total Defects</p>
                <p className="text-2xl font-semibold" data-testid="stat-total">{stats.total}</p>
              </div>
              <AlertTriangle className="h-5 w-5 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Open</p>
                <p className="text-2xl font-semibold" data-testid="stat-open">{stats.open}</p>
              </div>
              <Clock className="h-5 w-5 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Critical</p>
                <p className="text-2xl font-semibold text-destructive" data-testid="stat-critical">{stats.critical}</p>
              </div>
              <AlertTriangle className="h-5 w-5 text-destructive" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-muted-foreground">Total Cost</p>
                <p className="text-2xl font-semibold" data-testid="stat-cost">{formatCurrency(stats.totalCost)}</p>
              </div>
              <DollarSign className="h-5 w-5 text-muted-foreground" />
            </div>
          </CardContent>
        </Card>
      </div>
      
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search defects..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
                data-testid="input-search"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-[160px]" data-testid="select-status-filter">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Status</SelectItem>
                <SelectItem value="reported">Reported</SelectItem>
                <SelectItem value="assigned">Assigned</SelectItem>
                <SelectItem value="in_progress">In Progress</SelectItem>
                <SelectItem value="fixed">Fixed</SelectItem>
                <SelectItem value="verified">Verified</SelectItem>
                <SelectItem value="closed">Closed</SelectItem>
              </SelectContent>
            </Select>
            <Select value={severityFilter} onValueChange={setSeverityFilter}>
              <SelectTrigger className="w-full sm:w-[160px]" data-testid="select-severity-filter">
                <SelectValue placeholder="Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Severity</SelectItem>
                <SelectItem value="minor">Minor</SelectItem>
                <SelectItem value="moderate">Moderate</SelectItem>
                <SelectItem value="major">Major</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectContent>
            </Select>
            <Select value={jobFilter} onValueChange={setJobFilter}>
              <SelectTrigger className="w-full sm:w-[200px]" data-testid="select-job-filter">
                <SelectValue placeholder="All Jobs" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">All Jobs</SelectItem>
                {uniqueJobs.map(job => (
                  <SelectItem key={job.id} value={job.id}>
                    {job.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
      
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <Card key={i}>
              <CardContent className="p-4">
                <div className="space-y-3">
                  <Skeleton className="h-5 w-1/3" />
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : filteredDefects.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <AlertTriangle className="h-12 w-12 mx-auto mb-4 text-muted-foreground opacity-50" />
            <h3 className="font-medium mb-2">No defects found</h3>
            <p className="text-sm text-muted-foreground mb-4">
              {searchQuery || statusFilter !== "__all__" || severityFilter !== "__all__" || jobFilter !== "__all__"
                ? "No defects match your filters."
                : "No defects have been reported yet."}
            </p>
            <Button onClick={() => setIsDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" />
              Report First Defect
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filteredDefects.map(defect => (
            <div key={defect.id}>
              <DefectCard
                defect={defect}
                employees={employees || []}
                isExpanded={expandedDefectId === defect.id}
                onToggle={() => setExpandedDefectId(expandedDefectId === defect.id ? null : defect.id)}
              />
              {expandedDefectId === defect.id && (
                <DefectDetailPanel
                  defect={defect}
                  employees={employees || []}
                  onClose={() => setExpandedDefectId(null)}
                  onStatusChange={(status, assignedTo) => handleStatusChange(defect.id, status, assignedTo)}
                  onPhotoDelete={handlePhotoDelete}
                  onPhotoUpload={(file, photoType) => handlePhotoUpload(defect.id, file, photoType)}
                />
              )}
            </div>
          ))}
        </div>
      )}
      
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Report Defect</DialogTitle>
            <DialogDescription>
              Create a new defect report for tracking and resolution.
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField
                control={form.control}
                name="title"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Title</FormLabel>
                    <FormControl>
                      <Input placeholder="Brief defect title" {...field} data-testid="input-defect-title" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Detailed description of the defect" 
                        className="resize-none" 
                        rows={3}
                        {...field} 
                        data-testid="input-defect-description"
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="jobId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Job</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger data-testid="select-defect-job">
                            <SelectValue placeholder="Select job" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {jobs?.map(job => (
                            <SelectItem key={job.jobtreadId} value={job.jobtreadId}>
                              {job.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="severity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Severity</FormLabel>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <FormControl>
                          <SelectTrigger data-testid="select-defect-severity">
                            <SelectValue placeholder="Select severity" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="minor">Minor</SelectItem>
                          <SelectItem value="moderate">Moderate</SelectItem>
                          <SelectItem value="major">Major</SelectItem>
                          <SelectItem value="critical">Critical</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="responsibleEmployeeId"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Responsible Employee (optional)</FormLabel>
                      <Select 
                        value={field.value?.toString() || ""} 
                        onValueChange={(val) => field.onChange(val ? parseInt(val) : undefined)}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-defect-responsible">
                            <SelectValue placeholder="Select employee" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {employees?.filter(e => e.status === "active").map(emp => (
                            <SelectItem key={emp.id} value={emp.id.toString()}>
                              {emp.firstName} {emp.lastName}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="estimatedFixHours"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Estimated Fix Hours</FormLabel>
                      <FormControl>
                        <Input 
                          type="number" 
                          min="0" 
                          step="0.5" 
                          placeholder="e.g. 2.5" 
                          {...field} 
                          value={field.value ?? ""}
                          data-testid="input-defect-estimated-hours" 
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={createMutation.isPending} data-testid="button-submit-defect">
                  {createMutation.isPending ? "Creating..." : "Report Defect"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
