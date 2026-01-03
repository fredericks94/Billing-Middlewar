import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Settings, Users, Shield, Trash2 } from "lucide-react";
import type { JobtreadJob } from "@shared/schema";

interface JobSettingsTabProps {
  jobId: string;
  job: JobtreadJob;
}

export default function JobSettingsTab({ jobId, job }: JobSettingsTabProps) {
  return (
    <div className="p-4 space-y-4">
      <h2 className="text-lg font-semibold">Job Settings</h2>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Settings className="h-4 w-4" />
            General Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Job Name</p>
              <p className="text-sm text-muted-foreground">{job.name}</p>
            </div>
            <Button variant="outline" size="sm" data-testid="button-edit-name">
              Edit
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Status</p>
              <Badge variant="outline" className="mt-1">{job.status || "No Status"}</Badge>
            </div>
            <Button variant="outline" size="sm" data-testid="button-change-status">
              Change
            </Button>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Address</p>
              <p className="text-sm text-muted-foreground">{job.address || "Not set"}</p>
            </div>
            <Button variant="outline" size="sm" data-testid="button-edit-address">
              Edit
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="h-4 w-4" />
            Team Access
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Manage who has access to this job.
          </p>
          <Button variant="outline" data-testid="button-manage-access">
            <Shield className="h-4 w-4 mr-2" />
            Manage Access
          </Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/50">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2 text-destructive">
            <Trash2 className="h-4 w-4" />
            Danger Zone
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-4">
            Archiving a job will hide it from the active jobs list.
          </p>
          <Button variant="destructive" data-testid="button-archive-job">
            Archive Job
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
