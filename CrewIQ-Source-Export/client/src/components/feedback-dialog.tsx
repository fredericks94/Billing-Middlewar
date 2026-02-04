import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { MessageSquareWarning } from "lucide-react";

interface FeedbackDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  emailId: number;
  vendorName?: string | null;
  invoiceNumber?: string | null;
}

const feedbackTypes = [
  { value: "wrong_vendor", label: "Wrong Vendor Name" },
  { value: "wrong_job", label: "Wrong Job Match" },
  { value: "wrong_amount", label: "Wrong Amount/Total" },
  { value: "wrong_line_items", label: "Wrong Line Items" },
  { value: "missing_data", label: "Missing Data" },
  { value: "other", label: "Other Issue" },
];

export function FeedbackDialog({
  open,
  onOpenChange,
  emailId,
  vendorName,
  invoiceNumber,
}: FeedbackDialogProps) {
  const [feedbackType, setFeedbackType] = useState<string>("");
  const [description, setDescription] = useState("");
  const [originalValue, setOriginalValue] = useState("");
  const [correctedValue, setCorrectedValue] = useState("");
  const { toast } = useToast();

  const submitMutation = useMutation({
    mutationFn: async (data: {
      emailId: number;
      feedbackType: string;
      description?: string;
      originalValue?: string;
      correctedValue?: string;
    }) => {
      const response = await apiRequest("POST", "/api/feedback", data);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Feedback Submitted",
        description: "Thank you for your feedback. It will help improve our AI extraction.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/feedback"] });
      resetForm();
      onOpenChange(false);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit feedback. Please try again.",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setFeedbackType("");
    setDescription("");
    setOriginalValue("");
    setCorrectedValue("");
  };

  const handleSubmit = () => {
    if (!feedbackType) {
      toast({
        title: "Required",
        description: "Please select a feedback type.",
        variant: "destructive",
      });
      return;
    }

    submitMutation.mutate({
      emailId,
      feedbackType,
      description: description || undefined,
      originalValue: originalValue || undefined,
      correctedValue: correctedValue || undefined,
    });
  };

  const handleClose = () => {
    resetForm();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MessageSquareWarning className="h-5 w-5" />
            Report Extraction Issue
          </DialogTitle>
          <DialogDescription>
            Help us improve by reporting issues with the AI-extracted data
            {vendorName && <> for <strong>{vendorName}</strong></>}
            {invoiceNumber && <> (Invoice #{invoiceNumber})</>}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="feedback-type">Issue Type</Label>
            <Select value={feedbackType} onValueChange={setFeedbackType}>
              <SelectTrigger id="feedback-type" data-testid="select-feedback-type">
                <SelectValue placeholder="Select the type of issue" />
              </SelectTrigger>
              <SelectContent>
                {feedbackTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="original-value">What was extracted (optional)</Label>
            <Input
              id="original-value"
              data-testid="input-original-value"
              placeholder="e.g., $1,234.56"
              value={originalValue}
              onChange={(e) => setOriginalValue(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="corrected-value">What it should be (optional)</Label>
            <Input
              id="corrected-value"
              data-testid="input-corrected-value"
              placeholder="e.g., $1,345.67"
              value={correctedValue}
              onChange={(e) => setCorrectedValue(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Additional details (optional)</Label>
            <Textarea
              id="description"
              data-testid="textarea-feedback-description"
              placeholder="Provide any additional context about the issue..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          <Button
            variant="outline"
            onClick={handleClose}
            data-testid="button-cancel-feedback"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={submitMutation.isPending || !feedbackType}
            data-testid="button-submit-feedback"
          >
            {submitMutation.isPending ? "Submitting..." : "Submit Feedback"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
