import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Briefcase, 
  Plus, 
  Search,
  Filter,
  ArrowUpDown
} from "lucide-react";
import { Input } from "@/components/ui/input";

export default function JobsPage() {
  return (
    <div className="p-4 md:p-6 space-y-6 max-w-7xl mx-auto overflow-hidden">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-semibold" data-testid="text-page-title">Jobs</h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage your construction projects
          </p>
        </div>
        <Badge variant="outline" className="text-xs">
          Coming Soon
        </Badge>
      </div>

      <Card>
        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <Briefcase className="h-8 w-8 text-primary" />
          </div>
          <h2 className="text-xl font-semibold mb-2">Jobs Integration Coming Soon</h2>
          <p className="text-muted-foreground max-w-md mb-6">
            This feature will sync with your JobTread account to display all your construction projects. 
            You'll be able to link invoices to specific jobs and track costs in real-time.
          </p>
          <div className="flex flex-col gap-2 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span>Sync jobs from JobTread</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span>Link invoices to specific jobs</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span>Track budget vs actual costs</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span>View job-specific vendor spend</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
