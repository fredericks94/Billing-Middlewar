import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, MessageSquare, Users, Building2, Truck } from "lucide-react";
import type { JobtreadJob } from "@shared/schema";

interface JobMessagesTabProps {
  jobId: string;
  job: JobtreadJob;
}

export default function JobMessagesTab({ jobId, job }: JobMessagesTabProps) {
  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Messages</h2>
        <Button data-testid="button-new-message">
          <Plus className="h-4 w-4 mr-2" />
          New Message
        </Button>
      </div>

      <Tabs defaultValue="internal">
        <TabsList>
          <TabsTrigger value="internal" data-testid="tab-msg-internal">
            <Users className="h-4 w-4 mr-2" />
            Internal
          </TabsTrigger>
          <TabsTrigger value="client" data-testid="tab-msg-client">
            <Building2 className="h-4 w-4 mr-2" />
            Client
          </TabsTrigger>
          <TabsTrigger value="vendor" data-testid="tab-msg-vendor">
            <Truck className="h-4 w-4 mr-2" />
            Vendor
          </TabsTrigger>
        </TabsList>

        <TabsContent value="internal" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <MessageSquare className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Internal Messages</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Internal team discussions for this job.
              </p>
              <Button variant="outline" data-testid="button-start-internal">
                <MessageSquare className="h-4 w-4 mr-2" />
                Start Discussion
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="client" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Building2 className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Client Messages</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Messages with the client will appear here.
              </p>
              <Button variant="outline" data-testid="button-message-client">
                <Building2 className="h-4 w-4 mr-2" />
                Message Client
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="vendor" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Truck className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Vendor Messages</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Messages with vendors and subcontractors.
              </p>
              <Button variant="outline" data-testid="button-message-vendor">
                <Truck className="h-4 w-4 mr-2" />
                Message Vendor
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
