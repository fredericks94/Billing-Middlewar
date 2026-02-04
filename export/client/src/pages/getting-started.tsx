import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Mail, 
  Briefcase, 
  CheckCircle2, 
  AlertCircle,
  ArrowRight,
  Sparkles
} from "lucide-react";
import { SiXero } from "react-icons/si";

interface EmailStatus {
  connected: boolean;
  error?: string;
}

interface IntegrationStatus {
  configured: boolean;
  connected: boolean;
  organizationId?: string;
  organizationName?: string;
}

interface XeroStatus {
  connected: boolean;
  tenantId?: string;
  tenantName?: string;
}

interface StepProps {
  stepNumber: number;
  title: string;
  description: string;
  icon: React.ReactNode;
  isConnected: boolean;
  isLoading?: boolean;
  connectionLabel?: string;
  actionLabel: string;
  actionUrl?: string;
  isExternal?: boolean;
  helpText?: string;
}

function OnboardingStep({ 
  stepNumber, 
  title, 
  description, 
  icon, 
  isConnected, 
  isLoading,
  connectionLabel,
  actionLabel, 
  actionUrl,
  isExternal,
  helpText
}: StepProps) {
  return (
    <Card className="shadow-premium">
      <CardContent className="p-6">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0">
            <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
              {stepNumber}
            </div>
          </div>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 rounded-md icon-gradient-primary flex items-center justify-center">
                {icon}
              </div>
              <div>
                <h3 className="font-semibold text-foreground">{title}</h3>
                <p className="text-sm text-muted-foreground">{description}</p>
              </div>
            </div>
            
            <div className="mt-4 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-2">
                {isLoading ? (
                  <Skeleton className="h-6 w-24" />
                ) : isConnected ? (
                  <Badge variant="outline" className="gap-1.5 bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20">
                    <CheckCircle2 className="h-3 w-3" />
                    {connectionLabel || "Connected"}
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1.5 bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20">
                    <AlertCircle className="h-3 w-3" />
                    Needs Setup
                  </Badge>
                )}
              </div>
              
              {actionUrl && !isConnected && (
                <Link href={actionUrl}>
                  <Button 
                    variant={isConnected ? "outline" : "default"}
                    size="sm"
                    className="gap-2"
                    data-testid={`button-setup-step-${stepNumber}`}
                  >
                    {actionLabel}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              )}
              
              {actionUrl && isConnected && (
                <Link href={actionUrl}>
                  <Button 
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    data-testid={`button-view-step-${stepNumber}`}
                  >
                    View Settings
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              )}
            </div>
            
            {helpText && (
              <p className="text-xs text-muted-foreground mt-3 italic">
                {helpText}
              </p>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function GettingStartedPage() {
  const { data: emailStatus, isLoading: emailLoading } = useQuery<EmailStatus>({
    queryKey: ["/api/email/status"],
  });

  const { data: jobtreadStatus, isLoading: jobtreadLoading } = useQuery<IntegrationStatus>({
    queryKey: ["/api/jobtread/status"],
  });

  const { data: xeroStatus, isLoading: xeroLoading } = useQuery<XeroStatus>({
    queryKey: ["/api/xero/status"],
  });

  const outlookConnected = emailStatus?.connected ?? false;

  const completedSteps = [
    outlookConnected,
    jobtreadStatus?.connected,
    xeroStatus?.connected
  ].filter(Boolean).length;

  return (
    <div className="p-4 md:p-6 space-y-6 max-w-3xl mx-auto">
      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-md icon-gradient-accent flex items-center justify-center">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold">Getting Started</h1>
            <p className="text-muted-foreground text-sm">
              Connect your integrations to start processing invoices automatically
            </p>
          </div>
        </div>
        
        <div className="flex items-center gap-2 pt-2">
          <div className="h-2 flex-1 bg-muted rounded-full overflow-hidden">
            <div 
              className="h-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${(completedSteps / 3) * 100}%` }}
            />
          </div>
          <span className="text-sm font-medium text-muted-foreground">
            {completedSteps}/3 complete
          </span>
        </div>
      </div>

      <div className="space-y-4">
        <OnboardingStep
          stepNumber={1}
          title="Connect Outlook"
          description="Receive invoices directly from your Microsoft 365 inbox"
          icon={<Mail className="h-5 w-5" />}
          isConnected={outlookConnected}
          isLoading={emailLoading}
          connectionLabel="Email Connected"
          actionLabel="View Inbox"
          actionUrl="/inbox"
          helpText={!outlookConnected && !emailLoading ? "Contact your administrator to connect the Microsoft 365 email account" : undefined}
        />

        <OnboardingStep
          stepNumber={2}
          title="Connect CrewIQ"
          description="Sync jobs and match invoices to projects automatically"
          icon={<Briefcase className="h-5 w-5" />}
          isConnected={jobtreadStatus?.connected || false}
          isLoading={jobtreadLoading}
          connectionLabel={jobtreadStatus?.organizationName}
          actionLabel="Connect CrewIQ"
          actionUrl="/jobtread"
        />

        <OnboardingStep
          stepNumber={3}
          title="Connect Xero"
          description="Push approved bills directly to your accounting system"
          icon={<SiXero className="h-5 w-5" />}
          isConnected={xeroStatus?.connected || false}
          isLoading={xeroLoading}
          connectionLabel={xeroStatus?.tenantName}
          actionLabel="Connect Xero"
          actionUrl="/xero"
        />
      </div>

      <Card className="shadow-premium border-primary/20 bg-primary/5">
        <CardContent className="p-6">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-md icon-gradient-primary flex items-center justify-center">
              <Sparkles className="h-6 w-6" />
            </div>
            <div className="space-y-2">
              <h3 className="font-semibold text-foreground">Ready to process invoices?</h3>
              <p className="text-sm text-muted-foreground">
                Once all integrations are connected, invoices from your email will be automatically 
                extracted, matched to jobs, and ready for review. Approved bills flow directly to Xero.
              </p>
              <div className="pt-2">
                <Link href="/review">
                  <Button className="gap-2" data-testid="button-go-to-documents">
                    Go to Documents
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
