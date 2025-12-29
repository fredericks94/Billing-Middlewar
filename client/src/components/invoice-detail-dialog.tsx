import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ConfidenceBadge } from "./confidence-badge";
import { RiskFlags } from "./risk-flags";
import { SiXero } from "react-icons/si";
import {
  Building2,
  Mail,
  FileText,
  Calendar,
  DollarSign,
  Briefcase,
  Clock,
  Check,
  X,
  CheckCircle2,
  Circle,
  Download,
  Loader2,
} from "lucide-react";
import { useState } from "react";
import type { ProcessedEmail } from "@shared/schema";

interface InvoiceDetailDialogProps {
  email: ProcessedEmail | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onApprove?: (id: number) => void;
  onReject?: (id: number) => void;
  isLoading?: boolean;
}

export function InvoiceDetailDialog({
  email,
  open,
  onOpenChange,
  onApprove,
  onReject,
  isLoading,
}: InvoiceDetailDialogProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  
  if (!email) return null;
  
  const handleDownloadAttachment = async () => {
    if (!email.attachmentPath) return;
    
    setIsDownloading(true);
    try {
      const response = await fetch(`/api/emails/${email.id}/attachment-url`);
      if (!response.ok) throw new Error("Failed to get download URL");
      
      const { downloadUrl, fileName } = await response.json();
      
      // Open download in new tab
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = fileName || "attachment.pdf";
      link.target = "_blank";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Download failed:", error);
    } finally {
      setIsDownloading(false);
    }
  };

  const formatCurrency = (amount: number | null, currency: string = "AUD") => {
    if (amount === null) return "N/A";
    return new Intl.NumberFormat("en-AU", {
      style: "currency",
      currency,
    }).format(amount);
  };

  const formatDate = (dateStr: string | null) => {
    if (!dateStr) return "N/A";
    try {
      return new Date(dateStr).toLocaleDateString("en-AU", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateStr;
    }
  };

  const statusColors: Record<string, string> = {
    pending: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400",
    draft: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
    approved: "bg-green-500/10 text-green-700 dark:text-green-400",
    rejected: "bg-red-500/10 text-red-700 dark:text-red-400",
  };

  const lineItems = email.lineItems as Array<{
    description: string;
    amount: number;
    category?: string;
  }> | null;

  const isPending = email.status === "pending" || email.status === "draft";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <div className="flex items-start justify-between gap-4">
            <div>
              <DialogTitle className="text-xl" data-testid="dialog-title">
                Invoice Details
              </DialogTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {email.subject}
              </p>
            </div>
            <Badge className={statusColors[email.status] || ""}>
              {email.status.charAt(0).toUpperCase() + email.status.slice(1)}
            </Badge>
          </div>
        </DialogHeader>

        <ScrollArea className="flex-1 -mx-6 px-6">
          <div className="space-y-6 py-4">
            <div className="grid grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
                    <Building2 className="h-4 w-4" />
                    Vendor Information
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold" data-testid="detail-vendor-name">
                      {email.vendorName || "Unknown Vendor"}
                    </p>
                    <p className="text-sm text-muted-foreground flex items-center gap-1.5">
                      <Mail className="h-3 w-3" />
                      {email.vendorEmail || email.fromEmail}
                    </p>
                    {email.vendorConfidence !== null && (
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs text-muted-foreground">Confidence:</span>
                        <ConfidenceBadge confidence={email.vendorConfidence} size="sm" />
                      </div>
                    )}
                  </div>
                </div>

                <Separator />

                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
                    <Briefcase className="h-4 w-4" />
                    Job Match
                  </div>
                  <div className="space-y-1">
                    <p className="font-semibold" data-testid="detail-job-name">
                      {email.jobName || "No job matched"}
                    </p>
                    {email.jobId && (
                      <p className="text-sm font-mono text-muted-foreground">{email.jobId}</p>
                    )}
                    {email.jobMatchReason && (
                      <p className="text-sm text-muted-foreground italic">{email.jobMatchReason}</p>
                    )}
                    {email.jobConfidence !== null && (
                      <div className="flex items-center gap-2 mt-2">
                        <span className="text-xs text-muted-foreground">Confidence:</span>
                        <ConfidenceBadge confidence={email.jobConfidence} size="sm" />
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
                    <FileText className="h-4 w-4" />
                    Invoice Information
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Invoice #</p>
                      <p className="font-mono font-medium" data-testid="detail-invoice-number">
                        {email.invoiceNumber || "N/A"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Date</p>
                      <p className="font-mono" data-testid="detail-invoice-date">
                        {formatDate(email.invoiceDate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Due Date</p>
                      <p className="font-mono flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatDate(email.dueDate)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Currency</p>
                      <p className="font-mono">{email.currency || "AUD"}</p>
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
                    <DollarSign className="h-4 w-4" />
                    Amounts
                  </div>
                  <div className="space-y-2 bg-muted/30 rounded-md p-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Subtotal</span>
                      <span className="font-mono">{formatCurrency(email.subtotal, email.currency || "AUD")}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">GST</span>
                      <span className="font-mono">{formatCurrency(email.gst, email.currency || "AUD")}</span>
                    </div>
                    <Separator />
                    <div className="flex justify-between font-semibold">
                      <span>Total</span>
                      <span className="font-mono text-lg" data-testid="detail-total">
                        {formatCurrency(email.total, email.currency || "AUD")}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {lineItems && lineItems.length > 0 && (
              <>
                <Separator />
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-3">
                    Line Items ({lineItems.length})
                  </div>
                  <div className="border rounded-md overflow-hidden">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50">
                        <tr>
                          <th className="text-left p-3 font-medium">Description</th>
                          <th className="text-left p-3 font-medium">Category</th>
                          <th className="text-right p-3 font-medium">Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {lineItems.map((item, index) => (
                          <tr key={index} className="border-t" data-testid={`line-item-${index}`}>
                            <td className="p-3">{item.description}</td>
                            <td className="p-3">
                              {item.category && (
                                <Badge variant="secondary" className="text-xs">
                                  {item.category}
                                </Badge>
                              )}
                            </td>
                            <td className="p-3 text-right font-mono">
                              {formatCurrency(item.amount, email.currency || "AUD")}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}

            {email.riskFlags && email.riskFlags.length > 0 && (
              <>
                <Separator />
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-2">Risk Flags</div>
                  <RiskFlags flags={email.riskFlags} />
                </div>
              </>
            )}

            {email.aiSummary && (
              <>
                <Separator />
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-2">AI Summary</div>
                  <p className="text-sm text-muted-foreground bg-muted/30 rounded-md p-3 italic">
                    {email.aiSummary}
                  </p>
                </div>
              </>
            )}

            {email.attachmentPath && (
              <>
                <Separator />
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground mb-2">
                    <FileText className="h-4 w-4" />
                    Original Invoice
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleDownloadAttachment}
                    disabled={isDownloading}
                    data-testid="button-download-attachment"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Download className="h-4 w-4 mr-2" />
                    )}
                    {email.attachmentName || "Download PDF"}
                  </Button>
                </div>
              </>
            )}

            {email.status === "approved" && (
              <>
                <Separator />
                <div>
                  <div className="text-sm font-medium text-muted-foreground mb-3">Sync Status</div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-md">
                      <Briefcase className="h-5 w-5 text-primary" />
                      <div className="flex-1">
                        <p className="text-sm font-medium">JobTread</p>
                        <p className="text-xs text-muted-foreground">
                          {(email as Record<string, unknown>).jobtreadSynced ? "Synced" : "Pending"}
                        </p>
                      </div>
                      {(email as Record<string, unknown>).jobtreadSynced ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                      ) : (
                        <Circle className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-md">
                      <SiXero className="h-5 w-5 text-[#13B5EA]" />
                      <div className="flex-1">
                        <p className="text-sm font-medium">Xero</p>
                        <p className="text-xs text-muted-foreground">
                          {(email as Record<string, unknown>).xeroSynced ? "Synced" : "Pending"}
                        </p>
                      </div>
                      {(email as Record<string, unknown>).xeroSynced ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600 dark:text-green-400" />
                      ) : (
                        <Circle className="h-5 w-5 text-muted-foreground" />
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}

            <Separator />

            <div className="flex items-center justify-between gap-4 text-xs text-muted-foreground">
              <span>Overall Confidence</span>
              <ConfidenceBadge confidence={email.overallConfidence || 0} />
            </div>
          </div>
        </ScrollArea>

        {isPending && (
          <DialogFooter className="gap-3 pt-4 border-t">
            <Button
              variant="outline"
              onClick={() => onOpenChange(false)}
              data-testid="button-dialog-close"
            >
              Close
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                onReject?.(email.id);
                onOpenChange(false);
              }}
              disabled={isLoading}
              data-testid="button-dialog-reject"
            >
              <X className="h-4 w-4 mr-1.5" />
              Reject
            </Button>
            <Button
              onClick={() => {
                onApprove?.(email.id);
                onOpenChange(false);
              }}
              disabled={isLoading}
              data-testid="button-dialog-approve"
            >
              <Check className="h-4 w-4 mr-1.5" />
              Approve
            </Button>
          </DialogFooter>
        )}

        {!isPending && (
          <DialogFooter className="pt-4 border-t">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
