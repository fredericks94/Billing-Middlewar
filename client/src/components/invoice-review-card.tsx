import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ConfidenceBadge } from "./confidence-badge";
import { RiskFlags } from "./risk-flags";
import { Check, X, Eye, Building2, Briefcase, FileText, Calendar, DollarSign, Pencil, MessageSquareWarning, Copy } from "lucide-react";
import type { ProcessedEmail } from "@shared/schema";
import { cn } from "@/lib/utils";

interface InvoiceReviewCardProps {
  email: ProcessedEmail;
  onApprove?: (id: number) => void;
  onReject?: (id: number) => void;
  onView?: (id: number) => void;
  onEdit?: (id: number) => void;
  onFeedback?: (id: number) => void;
  isLoading?: boolean;
}

export function InvoiceReviewCard({ email, onApprove, onReject, onView, onEdit, onFeedback, isLoading }: InvoiceReviewCardProps) {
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

  return (
    <Card 
      className="hover-elevate transition-shadow duration-200"
      data-testid={`invoice-card-${email.id}`}
    >
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1 flex-wrap">
              <Building2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <h3 className="font-semibold text-base truncate" data-testid="text-vendor-name">
                {email.vendorName || "Unknown Vendor"}
              </h3>
              {email.status === "approved" && (
                <Badge className="bg-green-500/10 text-green-700 dark:text-green-400 text-xs">
                  Approved
                </Badge>
              )}
              {email.status === "rejected" && (
                <Badge className="bg-red-500/10 text-red-700 dark:text-red-400 text-xs">
                  Rejected
                </Badge>
              )}
              {email.status === "draft" && (
                <Badge className="bg-blue-500/10 text-blue-700 dark:text-blue-400 text-xs">
                  Draft
                </Badge>
              )}
              {email.duplicateGroupId && (
                <Badge 
                  className="bg-amber-500/10 text-amber-700 dark:text-amber-400 text-xs"
                  data-testid={`badge-duplicate-${email.id}`}
                >
                  <Copy className="h-3 w-3 mr-1" />
                  Potential Duplicate
                </Badge>
              )}
            </div>
            <p className="text-sm text-muted-foreground truncate">{email.vendorEmail || email.fromEmail}</p>
          </div>
          <ConfidenceBadge confidence={email.overallConfidence || 0} />
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <FileText className="h-3 w-3" />
              Invoice #
            </div>
            <p className="font-mono text-sm font-medium" data-testid="text-invoice-number">
              {email.invoiceNumber || "N/A"}
            </p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <Calendar className="h-3 w-3" />
              Date
            </div>
            <p className="font-mono text-sm" data-testid="text-invoice-date">
              {formatDate(email.invoiceDate)}
            </p>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              <DollarSign className="h-3 w-3" />
              Total
            </div>
            <p className="font-mono text-lg font-semibold" data-testid="text-invoice-total">
              {formatCurrency(email.total, email.currency || "AUD")}
            </p>
          </div>
        </div>

        <Separator />

        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            <Briefcase className="h-3 w-3" />
            Job Match
          </div>
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium truncate" data-testid="text-job-name">
                {email.jobName || "No job matched"}
              </p>
              {email.jobMatchReason && (
                <p className="text-xs text-muted-foreground truncate">{email.jobMatchReason}</p>
              )}
            </div>
            {email.jobConfidence !== null && (
              <ConfidenceBadge confidence={email.jobConfidence} showLabel={false} size="sm" />
            )}
          </div>
        </div>

        {email.lineItems && (email.lineItems as Array<{ description: string; amount: number; category?: string }>).length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Line Items ({(email.lineItems as Array<{ description: string; amount: number; category?: string }>).length})
              </p>
              <div className="space-y-1.5">
                {(email.lineItems as Array<{ description: string; amount: number; category?: string }>).slice(0, 3).map((item, index) => (
                  <div key={index} className="flex items-center justify-between gap-2 text-sm" data-testid={`card-line-item-${index}`}>
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className="truncate">{item.description}</span>
                      {item.category && (
                        <Badge variant="secondary" className="text-xs flex-shrink-0">
                          {item.category}
                        </Badge>
                      )}
                    </div>
                    <span className="font-mono text-sm flex-shrink-0">
                      {formatCurrency(item.amount, email.currency || "AUD")}
                    </span>
                  </div>
                ))}
                {(email.lineItems as Array<{ description: string; amount: number; category?: string }>).length > 3 && (
                  <p className="text-xs text-muted-foreground">
                    +{(email.lineItems as Array<{ description: string; amount: number; category?: string }>).length - 3} more items
                  </p>
                )}
              </div>
            </div>
          </>
        )}

        {email.riskFlags && email.riskFlags.length > 0 && (
          <>
            <Separator />
            <div className="space-y-2">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Risk Flags</p>
              <RiskFlags flags={email.riskFlags} />
            </div>
          </>
        )}

        {email.aiSummary && (
          <>
            <Separator />
            <div className="space-y-1">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">AI Summary</p>
              <p className="text-sm text-muted-foreground italic" data-testid="text-ai-summary">
                {email.aiSummary}
              </p>
            </div>
          </>
        )}
      </CardContent>

      <CardFooter className="flex flex-col gap-2 pt-4">
        <div className="flex gap-3 w-full">
          <Button
            variant="outline"
            size="sm"
            className="flex-1"
            onClick={() => onView?.(email.id)}
            disabled={isLoading}
            data-testid={`button-view-${email.id}`}
          >
            <Eye className="h-4 w-4 mr-1.5" />
            View
          </Button>
          {(email.status === "pending" || email.status === "draft") && (
            <>
              <Button
                variant="outline"
                size="sm"
                className="flex-1"
                onClick={() => onEdit?.(email.id)}
                disabled={isLoading}
                data-testid={`button-edit-${email.id}`}
              >
                <Pencil className="h-4 w-4 mr-1.5" />
                Edit
              </Button>
              <Button
                variant="destructive"
                size="sm"
                className="flex-1"
                onClick={() => onReject?.(email.id)}
                disabled={isLoading}
                data-testid={`button-reject-${email.id}`}
              >
                <X className="h-4 w-4 mr-1.5" />
                Reject
              </Button>
              <Button
                size="sm"
                className="flex-1"
                onClick={() => onApprove?.(email.id)}
                disabled={isLoading}
                data-testid={`button-approve-${email.id}`}
              >
                <Check className="h-4 w-4 mr-1.5" />
                Approve
              </Button>
            </>
          )}
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-muted-foreground"
          onClick={() => onFeedback?.(email.id)}
          disabled={isLoading}
          data-testid={`button-feedback-${email.id}`}
        >
          <MessageSquareWarning className="h-4 w-4 mr-1.5" />
          Report Extraction Issue
        </Button>
      </CardFooter>
    </Card>
  );
}
