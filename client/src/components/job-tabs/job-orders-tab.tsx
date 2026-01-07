import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, ClipboardList, Package, Truck } from "lucide-react";
import type { JobtreadJob } from "@shared/schema";
import { PurchaseOrderDrawer } from "@/components/job-workflows/purchase-order-drawer";
import { WorkOrderDrawer } from "@/components/job-workflows/work-order-drawer";

interface JobOrdersTabProps {
  jobId: string;
  job: JobtreadJob;
}

export default function JobOrdersTab({ jobId, job }: JobOrdersTabProps) {
  const [poDrawerOpen, setPoDrawerOpen] = useState(false);
  const [woDrawerOpen, setWoDrawerOpen] = useState(false);

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">Orders</h2>
        <Button className="neon-glow" onClick={() => setPoDrawerOpen(true)} data-testid="button-new-order">
          <Plus className="h-4 w-4 mr-2" />
          New Order
        </Button>
      </div>

      <Tabs defaultValue="purchase-orders">
        <TabsList className="glass-card">
          <TabsTrigger value="purchase-orders" data-testid="tab-purchase-orders" className="hover-glow data-[state=active]:neon-glow-sm">
            <Package className="h-4 w-4 mr-2" />
            Purchase Orders
          </TabsTrigger>
          <TabsTrigger value="work-orders" data-testid="tab-work-orders" className="hover-glow data-[state=active]:neon-glow-sm">
            <ClipboardList className="h-4 w-4 mr-2" />
            Work Orders
          </TabsTrigger>
        </TabsList>

        <TabsContent value="purchase-orders" className="mt-4">
          <Card className="premium-card">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
                <Package className="h-12 w-12 text-primary" />
              </div>
              <h3 className="text-lg font-medium mb-2">No Purchase Orders</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Create purchase orders to track materials and supplies for this job.
              </p>
              <Button className="neon-glow" onClick={() => setPoDrawerOpen(true)} data-testid="button-create-po">
                <Truck className="h-4 w-4 mr-2" />
                Create PO
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="work-orders" className="mt-4">
          <Card className="premium-card">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
                <ClipboardList className="h-12 w-12 text-primary" />
              </div>
              <h3 className="text-lg font-medium mb-2">No Work Orders</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Create work orders to assign tasks to subcontractors.
              </p>
              <Button className="neon-glow" onClick={() => setWoDrawerOpen(true)} data-testid="button-create-wo">
                <ClipboardList className="h-4 w-4 mr-2" />
                Create Work Order
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <PurchaseOrderDrawer
        open={poDrawerOpen}
        onOpenChange={setPoDrawerOpen}
        jobId={job.id}
        jobName={job.name}
      />

      <WorkOrderDrawer
        open={woDrawerOpen}
        onOpenChange={setWoDrawerOpen}
        jobId={job.id}
        jobName={job.name}
      />
    </div>
  );
}
