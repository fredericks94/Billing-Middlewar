import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { SignaturePad } from "./signature-pad";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Shield, Loader2, MapPin, AlertTriangle, Pen, FileText } from "lucide-react";

interface PendingSignature {
  templateId: number;
  templateName: string;
  taskType: string;
  jobSwmsId?: number;
}

interface SwmsSigningDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: string;
  jobName: string;
  jobAddress?: string;
  employeeId: number;
  employeeName: string;
  gpsLatitude?: number;
  gpsLongitude?: number;
  pendingSignatures: PendingSignature[];
  onComplete: () => void;
  onCancel: () => void;
}

export function SwmsSigningDialog({
  open,
  onOpenChange,
  jobId,
  jobName,
  jobAddress,
  employeeId,
  employeeName,
  gpsLatitude,
  gpsLongitude,
  pendingSignatures,
  onComplete,
  onCancel,
}: SwmsSigningDialogProps) {
  const { toast } = useToast();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [acknowledged, setAcknowledged] = useState(false);

  const currentSignature = pendingSignatures[currentIndex];
  const isLastSignature = currentIndex === pendingSignatures.length - 1;

  const getOrCreateMutation = useMutation({
    mutationFn: async ({ templateId }: { templateId: number }) => {
      const response = await apiRequest("POST", "/api/job-swms/get-or-create", {
        jobId,
        templateId: String(templateId),
      });
      return response.json();
    },
  });

  const signMutation = useMutation({
    mutationFn: async ({ jobSwmsId }: { jobSwmsId: number }) => {
      const response = await apiRequest("POST", `/api/job-swms/${jobSwmsId}/sign`, {
        employeeId,
        employeeName,
        signatureImage: signatureData,
        gpsLatitude: gpsLatitude || null,
        gpsLongitude: gpsLongitude || null,
        ipAddress: null,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/job-swms"] });
      
      if (isLastSignature) {
        toast({
          title: "SWMS Signed",
          description: "All required safety documents have been signed.",
        });
        onComplete();
      } else {
        setCurrentIndex((prev) => prev + 1);
        setSignatureData(null);
        setAcknowledged(false);
        toast({
          title: "Document Signed",
          description: `Signed ${currentIndex + 1} of ${pendingSignatures.length} documents.`,
        });
      }
    },
    onError: (error) => {
      toast({
        title: "Signing Failed",
        description: error.message || "Failed to sign the document.",
        variant: "destructive",
      });
    },
  });

  const handleSign = async () => {
    if (!signatureData || !acknowledged || !currentSignature) return;

    try {
      let jobSwmsId: number | undefined = currentSignature.jobSwmsId;

      if (!jobSwmsId) {
        const document = await getOrCreateMutation.mutateAsync({
          templateId: currentSignature.templateId,
        });
        jobSwmsId = document.id as number;
      }

      if (!jobSwmsId) {
        throw new Error("Failed to get or create SWMS document");
      }

      await signMutation.mutateAsync({ jobSwmsId });
    } catch (error) {
      console.error("Error signing SWMS:", error);
    }
  };

  const handleCancel = () => {
    setCurrentIndex(0);
    setSignatureData(null);
    setAcknowledged(false);
    onCancel();
  };

  const isLoading = getOrCreateMutation.isPending || signMutation.isPending;
  const canSign = signatureData && acknowledged && !isLoading;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-w-lg max-h-[90vh] overflow-y-auto"
        data-testid="dialog-swms-signing"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-primary" />
            Safety Document Required
          </DialogTitle>
          <DialogDescription>
            Sign the Safe Work Method Statement before starting work
          </DialogDescription>
        </DialogHeader>

        {pendingSignatures.length > 1 && (
          <div className="flex items-center justify-between">
            <Badge variant="outline" className="text-xs">
              Document {currentIndex + 1} of {pendingSignatures.length}
            </Badge>
          </div>
        )}

        <div className="space-y-4 py-2">
          <div className="p-4 rounded-lg bg-muted/50 space-y-3">
            <div className="flex items-start gap-3">
              <FileText className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="font-medium">{currentSignature?.templateName}</p>
                <p className="text-sm text-muted-foreground">
                  Task Type: {currentSignature?.taskType}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
              <div>
                <p className="font-medium">{jobName}</p>
                {jobAddress && (
                  <p className="text-sm text-muted-foreground">{jobAddress}</p>
                )}
              </div>
            </div>
          </div>

          <div className="p-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5" />
              <p className="text-sm text-amber-800 dark:text-amber-200">
                By signing this document, you confirm that you have read, understood, and agree to follow the safety procedures outlined in this SWMS.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="flex items-center gap-2 text-sm font-medium">
              <Pen className="h-4 w-4" />
              Your Signature
            </Label>
            <SignaturePad onChange={setSignatureData} />
          </div>

          <div className="flex items-start gap-3 p-3 rounded-lg bg-muted/30">
            <Checkbox
              id="acknowledge"
              checked={acknowledged}
              onCheckedChange={(checked) => setAcknowledged(checked === true)}
              data-testid="checkbox-acknowledge"
            />
            <Label
              htmlFor="acknowledge"
              className="text-sm cursor-pointer leading-relaxed"
            >
              I acknowledge that I have read and understood the Safe Work Method Statement. I agree to follow all safety procedures and will report any hazards or incidents.
            </Label>
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-row">
          <Button
            variant="outline"
            onClick={handleCancel}
            disabled={isLoading}
            data-testid="button-cancel-swms"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSign}
            disabled={!canSign}
            data-testid="button-sign-swms"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Signing...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <Shield className="h-4 w-4" />
                {isLastSignature ? "Sign & Proceed" : "Sign & Continue"}
              </span>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
