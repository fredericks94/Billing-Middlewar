import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Shield, 
  FileText, 
  Users,
  ClipboardCheck,
  AlertTriangle,
  ArrowRight,
  FileCheck,
  Briefcase,
  Calendar,
  ChevronRight
} from "lucide-react";

interface SwmsTemplate {
  id: number;
  name: string;
  description: string | null;
  taskType: string;
  templatePath: string;
  hazards: Array<{ hazard: string; risk: string; controls: string[] }> | null;
  ppeRequired: string[] | null;
  version: number | null;
  isActive: boolean | null;
  createdAt: string;
}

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
}

const TASK_TYPE_LABELS: Record<string, string> = {
  framing: "Framing/Battens",
  plastering: "Plastering",
  insulation: "Insulation",
  ceilings: "Ceilings",
  cornices: "Cornices",
  general: "General",
};

export default function SafetyPage() {
  const { data: templates, isLoading: templatesLoading } = useQuery<SwmsTemplate[]>({
    queryKey: ["/api/swms-templates"],
  });

  const { data: signatures, isLoading: signaturesLoading } = useQuery<SwmsSignature[]>({
    queryKey: ["/api/swms-signatures"],
  });

  const activeTemplates = templates?.filter((t) => t.isActive) || [];
  const recentSignatures = signatures?.slice(0, 5) || [];

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Safety Documents</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage compliance and safety documentation
          </p>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Link href="/swms-templates" data-testid="link-swms-card">
          <Card className="hover-elevate cursor-pointer h-full">
            <CardContent className="flex flex-col items-center justify-center py-8 text-center">
              <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center mb-3">
                <FileText className="h-6 w-6 text-blue-500" />
              </div>
              <h3 className="font-semibold mb-1">SWMS</h3>
              <p className="text-sm text-muted-foreground">
                Safe Work Method Statements
              </p>
              <div className="flex items-center gap-1 mt-3 text-sm text-primary">
                <span>Manage Templates</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        </Link>

        <Card className="border-dashed relative">
          <Badge variant="secondary" className="absolute top-3 right-3 text-xs">
            Coming Soon
          </Badge>
          <CardContent className="flex flex-col items-center justify-center py-8 text-center">
            <div className="h-12 w-12 rounded-full bg-green-500/10 flex items-center justify-center mb-3">
              <ClipboardCheck className="h-6 w-6 text-green-500" />
            </div>
            <h3 className="font-semibold mb-1">Induction Tracking</h3>
            <p className="text-sm text-muted-foreground">
              Track worker site inductions
            </p>
          </CardContent>
        </Card>

        <Card className="border-dashed relative">
          <Badge variant="secondary" className="absolute top-3 right-3 text-xs">
            Coming Soon
          </Badge>
          <CardContent className="flex flex-col items-center justify-center py-8 text-center">
            <div className="h-12 w-12 rounded-full bg-purple-500/10 flex items-center justify-center mb-3">
              <Users className="h-6 w-6 text-purple-500" />
            </div>
            <h3 className="font-semibold mb-1">Subbie Documents</h3>
            <p className="text-sm text-muted-foreground">
              Subcontractor documentation
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4">
            <div>
              <CardTitle className="text-lg">SWMS Templates</CardTitle>
              <CardDescription>Active safety work method statements</CardDescription>
            </div>
            <Link href="/swms-templates">
              <Button variant="ghost" size="sm" data-testid="button-view-all-templates">
                View All
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {templatesLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg border">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1">
                      <Skeleton className="h-4 w-32 mb-2" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : activeTemplates.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No active templates</p>
                <Link href="/swms-templates">
                  <Button variant="outline" size="sm" className="mt-3" data-testid="button-create-template">
                    Create Template
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {activeTemplates.slice(0, 5).map((template) => (
                  <Link key={template.id} href="/swms-templates">
                    <div 
                      className="flex items-center gap-3 p-3 rounded-lg border hover-elevate cursor-pointer"
                      data-testid={`card-template-${template.id}`}
                    >
                      <div className="h-10 w-10 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0">
                        <FileText className="h-5 w-5 text-blue-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{template.name}</div>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <Badge variant="outline" className="text-xs capitalize">
                            {TASK_TYPE_LABELS[template.taskType] || template.taskType}
                          </Badge>
                          {template.version && (
                            <span className="text-xs text-muted-foreground">v{template.version}</span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                    </div>
                  </Link>
                ))}
                {activeTemplates.length > 5 && (
                  <div className="text-center pt-2">
                    <span className="text-xs text-muted-foreground">
                      +{activeTemplates.length - 5} more templates
                    </span>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4 space-y-0 pb-4">
            <div>
              <CardTitle className="text-lg">Recent SWMS Signatures</CardTitle>
              <CardDescription>Latest signed safety documents</CardDescription>
            </div>
            <Link href="/swms-signatures">
              <Button variant="ghost" size="sm" data-testid="button-view-all-signatures">
                View All
                <ArrowRight className="h-4 w-4 ml-1" />
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {signaturesLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex items-center gap-3 p-3 rounded-lg border">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1">
                      <Skeleton className="h-4 w-32 mb-2" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : recentSignatures.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <FileCheck className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p className="text-sm">No signed documents yet</p>
                <p className="text-xs text-muted-foreground mt-1">
                  Signatures will appear when workers sign SWMS on jobs
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentSignatures.map((sig) => (
                  <Link key={sig.id} href="/swms-signatures">
                    <div 
                      className="flex items-center gap-3 p-3 rounded-lg border hover-elevate cursor-pointer"
                      data-testid={`card-signature-${sig.id}`}
                    >
                      <div className="h-10 w-10 rounded-full bg-green-500/10 flex items-center justify-center shrink-0">
                        <FileCheck className="h-5 w-5 text-green-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm truncate">{sig.employeeName}</div>
                        <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5 flex-wrap">
                          <div className="flex items-center gap-1">
                            <Briefcase className="h-3 w-3" />
                            <span className="truncate max-w-[100px]">{sig.jobName || sig.jobId}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            <span>{format(new Date(sig.signedAt), "MMM d")}</span>
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="py-8">
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            <div className="text-center">
              <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center mx-auto mb-3">
                <FileText className="h-6 w-6 text-blue-500" />
              </div>
              <div className="text-2xl font-bold" data-testid="text-templates-count">
                {templatesLoading ? <Skeleton className="h-8 w-12 mx-auto" /> : activeTemplates.length}
              </div>
              <p className="text-sm text-muted-foreground">Active Templates</p>
            </div>

            <div className="text-center">
              <div className="h-12 w-12 rounded-full bg-green-500/10 flex items-center justify-center mx-auto mb-3">
                <FileCheck className="h-6 w-6 text-green-500" />
              </div>
              <div className="text-2xl font-bold" data-testid="text-signatures-count">
                {signaturesLoading ? <Skeleton className="h-8 w-12 mx-auto" /> : (signatures?.length || 0)}
              </div>
              <p className="text-sm text-muted-foreground">Total Signatures</p>
            </div>

            <div className="text-center">
              <div className="h-12 w-12 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-3">
                <AlertTriangle className="h-6 w-6 text-amber-500" />
              </div>
              <div className="text-2xl font-bold" data-testid="text-hazards-count">
                {templatesLoading ? (
                  <Skeleton className="h-8 w-12 mx-auto" />
                ) : (
                  activeTemplates.reduce((sum, t) => sum + (t.hazards?.length || 0), 0)
                )}
              </div>
              <p className="text-sm text-muted-foreground">Documented Hazards</p>
            </div>

            <div className="text-center">
              <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-3">
                <Shield className="h-6 w-6 text-primary" />
              </div>
              <div className="text-2xl font-bold" data-testid="text-task-types-count">
                {templatesLoading ? (
                  <Skeleton className="h-8 w-12 mx-auto" />
                ) : (
                  new Set(activeTemplates.map((t) => t.taskType)).size
                )}
              </div>
              <p className="text-sm text-muted-foreground">Task Types</p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
