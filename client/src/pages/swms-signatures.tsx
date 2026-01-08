import { useQuery, useMutation } from "@tanstack/react-query";
import { format } from "date-fns";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  FileCheck, 
  User, 
  Briefcase, 
  Calendar,
  MapPin,
  Globe,
  RefreshCw,
  Eye,
  Download,
  Send,
  Loader2,
  FileText
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SwmsSignature {
  id: number;
  jobSwmsId: number;
  jobId: string;
  jobName: string | null;
  templateName: string | null;
  taskType: string | null;
  employeeId: number;
  employeeName: string;
  signatureData: string;
  signedAt: string;
  lat: number | null;
  lng: number | null;
  ipAddress: string | null;
}

const TASK_TYPE_LABELS: Record<string, string> = {
  plastering: "Plastering",
  insulation: "Insulation",
  cornices: "Cornices",
  ceilings: "Ceilings",
  general: "General",
  framing: "Framing/Battens",
};

export default function SwmsSignaturesPage() {
  const { toast } = useToast();
  const [selectedSignature, setSelectedSignature] = useState<SwmsSignature | null>(null);
  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [sendEmail, setSendEmail] = useState("");
  const [sendingFor, setSendingFor] = useState<SwmsSignature | null>(null);
  
  const { data: signatures, isLoading, refetch, isFetching } = useQuery<SwmsSignature[]>({
    queryKey: ["/api/swms-signatures"],
  });

  const downloadSwmsPdf = async (jobSwmsId: number, jobName: string | null, taskType: string | null) => {
    try {
      const response = await fetch(`/api/job-swms/${jobSwmsId}/pdf`);
      if (!response.ok) {
        throw new Error("Failed to download SWMS PDF");
      }
      
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `SWMS-${taskType || "document"}-${jobName || jobSwmsId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      
      toast({
        title: "Download Complete",
        description: "SWMS document has been downloaded.",
      });
    } catch (error) {
      toast({
        title: "Download Failed",
        description: "Failed to download the SWMS document.",
        variant: "destructive",
      });
    }
  };

  const sendMutation = useMutation({
    mutationFn: async ({ jobSwmsId, email }: { jobSwmsId: number; email: string }) => {
      const response = await apiRequest("POST", `/api/job-swms/${jobSwmsId}/send`, { email });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Email Sent",
        description: "SWMS document has been sent successfully.",
      });
      setSendDialogOpen(false);
      setSendEmail("");
      setSendingFor(null);
    },
    onError: (error: Error) => {
      toast({
        title: "Send Failed",
        description: error.message || "Failed to send the SWMS document.",
        variant: "destructive",
      });
    },
  });

  const handleSendClick = (sig: SwmsSignature, e: React.MouseEvent) => {
    e.stopPropagation();
    setSendingFor(sig);
    setSendDialogOpen(true);
  };

  const handleSendSubmit = () => {
    if (sendingFor && sendEmail) {
      sendMutation.mutate({ jobSwmsId: sendingFor.jobSwmsId, email: sendEmail });
    }
  };

  // Group signatures by jobSwmsId to show document-level actions
  const documentMap = new Map<number, SwmsSignature[]>();
  signatures?.forEach(sig => {
    const existing = documentMap.get(sig.jobSwmsId) || [];
    existing.push(sig);
    documentMap.set(sig.jobSwmsId, existing);
  });

  const uniqueDocuments = Array.from(documentMap.entries()).map(([jobSwmsId, sigs]) => ({
    jobSwmsId,
    jobId: sigs[0].jobId,
    jobName: sigs[0].jobName,
    templateName: sigs[0].templateName,
    taskType: sigs[0].taskType,
    signatures: sigs,
    latestSignedAt: sigs.reduce((latest, sig) => 
      new Date(sig.signedAt) > new Date(latest) ? sig.signedAt : latest, 
      sigs[0].signedAt
    ),
  }));

  // Sort by latest signature
  uniqueDocuments.sort((a, b) => 
    new Date(b.latestSignedAt).getTime() - new Date(a.latestSignedAt).getTime()
  );

  return (
    <div className="jt-page">
      <div className="jt-page-header">
        <div>
          <h1 className="jt-page-title" data-testid="text-page-title">Signed SWMS Documents</h1>
          <p className="text-sm text-muted-foreground">
            View, download, and send signed Safe Work Method Statements
          </p>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={() => refetch()}
          disabled={isFetching}
          data-testid="button-refresh"
        >
          <RefreshCw className={cn("h-4 w-4 mr-2", isFetching && "animate-spin")} />
          Refresh
        </Button>
      </div>

      <div className="jt-page-content p-4 space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <Card key={i}>
                <CardContent className="pt-4">
                  <Skeleton className="h-24 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : !uniqueDocuments || uniqueDocuments.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <FileCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                No signed SWMS documents found
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {uniqueDocuments.map((doc) => (
              <Card 
                key={doc.jobSwmsId} 
                className="overflow-visible"
                data-testid={`card-swms-document-${doc.jobSwmsId}`}
              >
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between gap-4 flex-wrap">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-12 h-12 rounded-lg flex items-center justify-center bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400 shrink-0">
                        <FileText className="h-6 w-6" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-lg">
                            {doc.templateName || "SWMS Document"}
                          </span>
                          {doc.taskType && (
                            <Badge variant="secondary">
                              {TASK_TYPE_LABELS[doc.taskType] || doc.taskType}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <Briefcase className="h-3.5 w-3.5" />
                          <span className="truncate">{doc.jobName || doc.jobId}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <User className="h-3.5 w-3.5" />
                          <span>{doc.signatures.length} signature{doc.signatures.length !== 1 ? "s" : ""}</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 shrink-0">
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          downloadSwmsPdf(doc.jobSwmsId, doc.jobName, doc.taskType);
                        }}
                        data-testid={`button-download-${doc.jobSwmsId}`}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Download
                      </Button>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={(e) => handleSendClick(doc.signatures[0], e)}
                        data-testid={`button-send-${doc.jobSwmsId}`}
                      >
                        <Send className="h-4 w-4 mr-2" />
                        Send
                      </Button>
                    </div>
                  </div>

                  {/* Signatures list */}
                  <div className="mt-4 border-t pt-4">
                    <div className="text-sm font-medium text-muted-foreground mb-2">Signatures</div>
                    <div className="space-y-2">
                      {doc.signatures.map((sig) => (
                        <div 
                          key={sig.id}
                          className="flex items-center justify-between gap-3 p-2 rounded-lg hover-elevate cursor-pointer border bg-background/50"
                          onClick={() => setSelectedSignature(sig)}
                          data-testid={`signature-row-${sig.id}`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 h-8 rounded-full flex items-center justify-center bg-muted shrink-0">
                              <User className="h-4 w-4 text-muted-foreground" />
                            </div>
                            <div className="min-w-0">
                              <div className="font-medium text-sm">{sig.employeeName}</div>
                              <div className="text-xs text-muted-foreground">
                                {format(new Date(sig.signedAt), "PPp")}
                              </div>
                            </div>
                          </div>
                          <Button variant="ghost" size="icon" data-testid={`button-view-${sig.id}`}>
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Signature Details Dialog */}
      <Dialog open={!!selectedSignature} onOpenChange={() => setSelectedSignature(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Signature Details</DialogTitle>
          </DialogHeader>
          {selectedSignature && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full flex items-center justify-center bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400">
                  <User className="h-6 w-6" />
                </div>
                <div>
                  <div className="font-medium text-lg">{selectedSignature.employeeName}</div>
                  <div className="text-sm text-muted-foreground">
                    Signed {format(new Date(selectedSignature.signedAt), "PPp")}
                  </div>
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-lg bg-muted/50">
                <div className="flex items-start gap-3">
                  <Briefcase className="h-4 w-4 mt-0.5 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">Job</div>
                    <div className="font-medium">{selectedSignature.jobName || selectedSignature.jobId}</div>
                  </div>
                </div>
                
                {selectedSignature.templateName && (
                  <div className="flex items-start gap-3">
                    <FileCheck className="h-4 w-4 mt-0.5 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">SWMS Template</div>
                      <div className="font-medium">{selectedSignature.templateName}</div>
                    </div>
                  </div>
                )}

                {selectedSignature.taskType && (
                  <div className="flex items-start gap-3">
                    <FileCheck className="h-4 w-4 mt-0.5 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">Task Type</div>
                      <Badge variant="secondary">
                        {TASK_TYPE_LABELS[selectedSignature.taskType] || selectedSignature.taskType}
                      </Badge>
                    </div>
                  </div>
                )}

                {selectedSignature.lat && selectedSignature.lng && (
                  <div className="flex items-start gap-3">
                    <MapPin className="h-4 w-4 mt-0.5 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">GPS Location</div>
                      <div className="font-mono text-sm">
                        {selectedSignature.lat.toFixed(6)}, {selectedSignature.lng.toFixed(6)}
                      </div>
                    </div>
                  </div>
                )}

                {selectedSignature.ipAddress && (
                  <div className="flex items-start gap-3">
                    <Globe className="h-4 w-4 mt-0.5 text-muted-foreground" />
                    <div>
                      <div className="text-sm text-muted-foreground">IP Address</div>
                      <div className="font-mono text-sm">{selectedSignature.ipAddress}</div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="text-sm text-muted-foreground mb-2">Signature</div>
                <div className="p-4 bg-white dark:bg-muted rounded-lg border">
                  <img 
                    src={selectedSignature.signatureData} 
                    alt="Signature"
                    className="max-w-full h-auto mx-auto"
                    style={{ maxHeight: "150px" }}
                    data-testid="img-signature"
                  />
                </div>
              </div>

              <DialogFooter className="gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    downloadSwmsPdf(
                      selectedSignature.jobSwmsId, 
                      selectedSignature.jobName, 
                      selectedSignature.taskType
                    );
                  }}
                  data-testid="button-download-from-dialog"
                >
                  <Download className="h-4 w-4 mr-2" />
                  Download PDF
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Send Email Dialog */}
      <Dialog open={sendDialogOpen} onOpenChange={setSendDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Send SWMS Document</DialogTitle>
            <DialogDescription>
              Send the signed SWMS document via email.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {sendingFor && (
              <div className="p-3 rounded-lg bg-muted/50">
                <div className="font-medium">{sendingFor.templateName || "SWMS Document"}</div>
                <div className="text-sm text-muted-foreground">{sendingFor.jobName || sendingFor.jobId}</div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="email">Recipient Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="Enter email address"
                value={sendEmail}
                onChange={(e) => setSendEmail(e.target.value)}
                data-testid="input-send-email"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSendDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSendSubmit}
              disabled={!sendEmail || sendMutation.isPending}
              data-testid="button-confirm-send"
            >
              {sendMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Send Email
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
