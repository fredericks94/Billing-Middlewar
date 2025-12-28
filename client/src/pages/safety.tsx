import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Shield, 
  FileText, 
  Users,
  ClipboardCheck,
  AlertTriangle,
  Calendar
} from "lucide-react";

export default function SafetyPage() {
  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Safety Documents</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage compliance and safety documentation
          </p>
        </div>
        <Badge variant="outline" className="text-xs">
          Coming Soon
        </Badge>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-8 text-center">
            <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center mb-3">
              <FileText className="h-6 w-6 text-blue-500" />
            </div>
            <h3 className="font-semibold mb-1">SWMS</h3>
            <p className="text-sm text-muted-foreground">
              Safe Work Method Statements
            </p>
          </CardContent>
        </Card>

        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-8 text-center">
            <div className="h-12 w-12 rounded-full bg-green-500/10 flex items-center justify-center mb-3">
              <ClipboardCheck className="h-6 w-6 text-green-500" />
            </div>
            <h3 className="font-semibold mb-1">Site Inductions</h3>
            <p className="text-sm text-muted-foreground">
              Track worker site inductions
            </p>
          </CardContent>
        </Card>

        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-8 text-center">
            <div className="h-12 w-12 rounded-full bg-purple-500/10 flex items-center justify-center mb-3">
              <Users className="h-6 w-6 text-purple-500" />
            </div>
            <h3 className="font-semibold mb-1">Subbie Compliance</h3>
            <p className="text-sm text-muted-foreground">
              Subcontractor documentation
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Shield className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-xl font-semibold mb-2">Safety Documentation Coming Soon</h2>
          <p className="text-muted-foreground max-w-md mb-6">
            This feature will help you manage all your safety and compliance documentation in one place.
            Track SWMS, site inductions, and subcontractor compliance with ease.
          </p>
          <div className="grid gap-4 md:grid-cols-2 text-sm text-left max-w-lg">
            <div className="p-4 border rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="h-4 w-4 text-primary" />
                <span className="font-medium">SWMS Management</span>
              </div>
              <p className="text-muted-foreground text-xs">
                Create, store, and manage Safe Work Method Statements for each job
              </p>
            </div>
            <div className="p-4 border rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <ClipboardCheck className="h-4 w-4 text-primary" />
                <span className="font-medium">Induction Tracking</span>
              </div>
              <p className="text-muted-foreground text-xs">
                Record site inductions and ensure workers are properly inducted
              </p>
            </div>
            <div className="p-4 border rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Users className="h-4 w-4 text-primary" />
                <span className="font-medium">Subbie Documents</span>
              </div>
              <p className="text-muted-foreground text-xs">
                Store insurance, licenses, and compliance docs for subbies
              </p>
            </div>
            <div className="p-4 border rounded-lg">
              <div className="flex items-center gap-2 mb-2">
                <Calendar className="h-4 w-4 text-primary" />
                <span className="font-medium">Expiry Alerts</span>
              </div>
              <p className="text-muted-foreground text-xs">
                Get notified before licenses and insurance expire
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
