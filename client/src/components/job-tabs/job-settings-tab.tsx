import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Settings, Users, Shield, Trash2, Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import type { JobtreadJob } from "@shared/schema";

interface JobSettingsTabProps {
  jobId: string;
  job: JobtreadJob;
}

const JOB_STATUSES = [
  { value: "Lead", label: "Lead" },
  { value: "Estimating", label: "Estimating" },
  { value: "Needs Estimate", label: "Needs Estimate" },
  { value: "Quoted", label: "Quoted" },
  { value: "Sold", label: "Sold" },
  { value: "Complete", label: "Complete" },
];

const SCOPE_TYPES = [
  { id: "plastering", label: "Plastering", description: "Plasterboard, hanging, trowelling" },
  { id: "insulation", label: "Insulation", description: "Thermal and acoustic batts" },
  { id: "framing", label: "Framing", description: "Ceiling battens, wall studs" },
  { id: "cladding", label: "Cladding", description: "External panels, weatherboards" },
  { id: "cornices", label: "Cornices", description: "Cove and decorative profiles" },
  { id: "ceilings", label: "Ceilings", description: "Suspended, bulkheads, soffits" },
  { id: "venetian", label: "Venetian", description: "Polished plaster, decorative render" },
  { id: "acoustic", label: "Acoustic", description: "Sound insulation, panels" },
  { id: "fire_rating", label: "Fire Rating", description: "Fire-rated systems, compliance" },
];

export default function JobSettingsTab({ jobId, job }: JobSettingsTabProps) {
  const { toast } = useToast();
  
  const [editNameOpen, setEditNameOpen] = useState(false);
  const [editAddressOpen, setEditAddressOpen] = useState(false);
  const [changeStatusOpen, setChangeStatusOpen] = useState(false);
  const [manageAccessOpen, setManageAccessOpen] = useState(false);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);
  
  const [editedName, setEditedName] = useState(job.name);
  const [editedAddress, setEditedAddress] = useState(job.address || "");
  const [editedStatus, setEditedStatus] = useState(job.status || "created");

  // Fetch scope selections for this job
  const { data: scopeSelectionsData } = useQuery<{ scopeSelections: string[] }>({
    queryKey: ["/api/jobs", jobId, "scope-selections"],
  });
  const scopeSelections = scopeSelectionsData?.scopeSelections || [];

  // Mutation to update scope selections
  const scopeSelectionsMutation = useMutation({
    mutationFn: async (selections: string[]) => {
      const res = await apiRequest("PUT", `/api/jobs/${jobId}/scope-selections`, { scopeSelections: selections });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "scope-selections"] });
    },
  });

  const handleScopeSelectionChange = (scopeId: string, checked: boolean) => {
    const newSelections = checked
      ? [...scopeSelections, scopeId]
      : scopeSelections.filter((s) => s !== scopeId);
    scopeSelectionsMutation.mutate(newSelections);
  };

  const updateJobMutation = useMutation({
    mutationFn: async (updates: Partial<JobtreadJob>) => {
      const res = await apiRequest("PATCH", `/api/jobtread/jobs/${job.jobtreadId}`, updates);
      return res.json();
    },
    onSuccess: () => {
      // Invalidate the cached jobs query (used by jobs list/kanban)
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      // Also invalidate the individual job query
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/jobs", job.jobtreadId] });
      toast({
        title: "Job updated",
        description: "The job has been updated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update job",
        variant: "destructive",
      });
    },
  });

  const handleSaveName = () => {
    updateJobMutation.mutate({ name: editedName });
    setEditNameOpen(false);
  };

  const handleSaveAddress = () => {
    updateJobMutation.mutate({ address: editedAddress });
    setEditAddressOpen(false);
  };

  const handleSaveStatus = () => {
    updateJobMutation.mutate({ status: editedStatus });
    setChangeStatusOpen(false);
  };

  const handleArchive = () => {
    updateJobMutation.mutate({ status: "closed" });
    setArchiveConfirmOpen(false);
  };

  return (
    <div className="p-4 space-y-4">
      <h2 className="text-lg font-semibold">Job Settings</h2>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="h-4 w-4" />
            General Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <p className="font-medium">Job Name</p>
              <p className="text-sm text-muted-foreground truncate">{job.name}</p>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => {
                setEditedName(job.name);
                setEditNameOpen(true);
              }}
              data-testid="button-edit-name"
            >
              Edit
            </Button>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="font-medium">Status</p>
              <Badge variant="outline" className="mt-1">{job.status || "No Status"}</Badge>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => {
                setEditedStatus(job.status || "created");
                setChangeStatusOpen(true);
              }}
              data-testid="button-change-status"
            >
              Change
            </Button>
          </div>
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <p className="font-medium">Address</p>
              <p className="text-sm text-muted-foreground truncate">{job.address || "Not set"}</p>
            </div>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => {
                setEditedAddress(job.address || "");
                setEditAddressOpen(true);
              }}
              data-testid="button-edit-address"
            >
              Edit
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" />
            Team Access
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Manage who has access to this job.
          </p>
          <Button 
            variant="outline" 
            onClick={() => setManageAccessOpen(true)}
            data-testid="button-manage-access"
          >
            <Shield className="h-4 w-4 mr-2" />
            Manage Access
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            AI Scope Focus
            {scopeSelections.length > 0 && (
              <Badge variant="secondary" className="ml-2 text-xs">
                {scopeSelections.length} selected
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Select the scope types for this job. AI will focus on these areas when analyzing plans.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {SCOPE_TYPES.map((scopeType) => (
              <div
                key={scopeType.id}
                className="flex items-start gap-2 p-3 rounded-lg border bg-card/50 hover:bg-muted/50 transition-colors"
              >
                <Checkbox
                  id={`scope-setting-${scopeType.id}`}
                  checked={scopeSelections.includes(scopeType.id)}
                  onCheckedChange={(checked) => handleScopeSelectionChange(scopeType.id, checked === true)}
                  data-testid={`checkbox-scope-${scopeType.id}`}
                />
                <div className="grid gap-0.5 leading-none">
                  <Label
                    htmlFor={`scope-setting-${scopeType.id}`}
                    className="text-sm font-medium cursor-pointer"
                  >
                    {scopeType.label}
                  </Label>
                  <span className="text-xs text-muted-foreground">
                    {scopeType.description}
                  </span>
                </div>
              </div>
            ))}
          </div>
          {scopeSelectionsMutation.isPending && (
            <div className="flex items-center gap-2 mt-3 text-sm text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" />
              Saving...
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2 text-destructive">
            <Trash2 className="h-4 w-4" />
            Danger Zone
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Archiving a job will hide it from the active jobs list.
          </p>
          <Button 
            variant="destructive" 
            onClick={() => setArchiveConfirmOpen(true)}
            data-testid="button-archive-job"
          >
            Archive Job
          </Button>
        </CardContent>
      </Card>

      <Dialog open={editNameOpen} onOpenChange={setEditNameOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Job Name</DialogTitle>
            <DialogDescription>
              Change the name of this job.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="job-name">Job Name</Label>
              <Input
                id="job-name"
                value={editedName}
                onChange={(e) => setEditedName(e.target.value)}
                placeholder="Enter job name"
                data-testid="input-job-name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditNameOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveName}
              disabled={updateJobMutation.isPending || !editedName.trim()}
              data-testid="button-save-name"
            >
              {updateJobMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editAddressOpen} onOpenChange={setEditAddressOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Address</DialogTitle>
            <DialogDescription>
              Update the job site address.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="job-address">Address</Label>
              <Input
                id="job-address"
                value={editedAddress}
                onChange={(e) => setEditedAddress(e.target.value)}
                placeholder="Enter job address"
                data-testid="input-job-address"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditAddressOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveAddress}
              disabled={updateJobMutation.isPending}
              data-testid="button-save-address"
            >
              {updateJobMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={changeStatusOpen} onOpenChange={setChangeStatusOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Status</DialogTitle>
            <DialogDescription>
              Update the job status.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="job-status">Status</Label>
              <Select value={editedStatus} onValueChange={setEditedStatus}>
                <SelectTrigger data-testid="select-job-status">
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  {JOB_STATUSES.map((status) => (
                    <SelectItem key={status.value} value={status.value}>
                      {status.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setChangeStatusOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveStatus}
              disabled={updateJobMutation.isPending}
              data-testid="button-save-status"
            >
              {updateJobMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={manageAccessOpen} onOpenChange={setManageAccessOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Manage Team Access</DialogTitle>
            <DialogDescription>
              Control who can view and edit this job.
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="text-center py-8 text-muted-foreground">
              <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-sm">
                Team access management is synced with CrewIQ.
              </p>
              <p className="text-sm mt-2">
                To manage team members, use your admin settings.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setManageAccessOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={archiveConfirmOpen} onOpenChange={setArchiveConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Archive this job?</AlertDialogTitle>
            <AlertDialogDescription>
              This will change the job status to "closed" and hide it from active job lists.
              You can reactivate it later by changing its status.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleArchive}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-archive"
            >
              {updateJobMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Archive Job
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
