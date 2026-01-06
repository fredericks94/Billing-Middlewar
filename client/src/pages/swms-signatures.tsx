import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { 
  FileCheck, 
  User, 
  Briefcase, 
  Calendar,
  MapPin,
  Globe,
  RefreshCw,
  Eye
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
};

export default function SwmsSignaturesPage() {
  const [selectedSignature, setSelectedSignature] = useState<SwmsSignature | null>(null);
  
  const { data: signatures, isLoading, refetch, isFetching } = useQuery<SwmsSignature[]>({
    queryKey: ["/api/swms-signatures"],
  });

  return (
    <div className="jt-page">
      <div className="jt-page-header">
        <div>
          <h1 className="jt-page-title" data-testid="text-page-title">Signed SWMS Documents</h1>
          <p className="text-sm text-muted-foreground">
            View all signed Safe Work Method Statements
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
                  <Skeleton className="h-16 w-full" />
                </CardContent>
              </Card>
            ))}
          </div>
        ) : !signatures || signatures.length === 0 ? (
          <Card>
            <CardContent className="pt-6 text-center">
              <FileCheck className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">
                No signed SWMS documents found
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {signatures.map((sig) => (
              <Card 
                key={sig.id} 
                className="hover-elevate cursor-pointer"
                onClick={() => setSelectedSignature(sig)}
                data-testid={`card-swms-signature-${sig.id}`}
              >
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-full flex items-center justify-center bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400 shrink-0">
                        <FileCheck className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium" data-testid={`text-employee-name-${sig.id}`}>
                            {sig.employeeName}
                          </span>
                          {sig.taskType && (
                            <Badge variant="secondary">
                              {TASK_TYPE_LABELS[sig.taskType] || sig.taskType}
                            </Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <Briefcase className="h-3.5 w-3.5" />
                          <span className="truncate">{sig.jobName || sig.jobId}</span>
                        </div>
                        <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                          <Calendar className="h-3.5 w-3.5" />
                          <span>
                            {format(new Date(sig.signedAt), "PPp")}
                          </span>
                        </div>
                        {sig.templateName && (
                          <div className="text-sm text-muted-foreground mt-1">
                            {sig.templateName}
                          </div>
                        )}
                      </div>
                    </div>
                    <Button 
                      variant="ghost" 
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedSignature(sig);
                      }}
                      data-testid={`button-view-signature-${sig.id}`}
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <Dialog open={!!selectedSignature} onOpenChange={() => setSelectedSignature(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>SWMS Signature Details</DialogTitle>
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
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
