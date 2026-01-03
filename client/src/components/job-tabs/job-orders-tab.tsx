import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, ClipboardList, Package, Truck } from "lucide-react";
import type { JobtreadJob } from "@shared/schema";

interface JobOrdersTabProps {
  jobId: string;
  job: JobtreadJob;
}

export default function JobOrdersTab({ jobId, job }: JobOrdersTabProps) {
  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Orders</h2>
        <Button data-testid="button-new-order">
          <Plus className="h-4 w-4 mr-2" />
          New Order
        </Button>
      </div>

      <Tabs defaultValue="purchase-orders">
        <TabsList>
          <TabsTrigger value="purchase-orders" data-testid="tab-purchase-orders">
            <Package className="h-4 w-4 mr-2" />
            Purchase Orders
          </TabsTrigger>
          <TabsTrigger value="work-orders" data-testid="tab-work-orders">
            <ClipboardList className="h-4 w-4 mr-2" />
            Work Orders
          </TabsTrigger>
        </TabsList>

        <TabsContent value="purchase-orders" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Package className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Purchase Orders</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Create purchase orders to track materials and supplies for this job.
              </p>
              <Button variant="outline" data-testid="button-create-po">
                <Truck className="h-4 w-4 mr-2" />
                Create PO
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="work-orders" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <ClipboardList className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Work Orders</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Create work orders to assign tasks to subcontractors.
              </p>
              <Button variant="outline" data-testid="button-create-wo">
                <ClipboardList className="h-4 w-4 mr-2" />
                Create Work Order
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
