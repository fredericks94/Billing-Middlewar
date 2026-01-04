import { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus, FileText, Receipt, FileSpreadsheet, AlertTriangle } from "lucide-react";
import type { JobtreadJob } from "@shared/schema";
import { QuoteDrawer } from "@/components/job-workflows/quote-drawer";

interface JobDocumentsTabProps {
  jobId: string;
  job: JobtreadJob;
}

export default function JobDocumentsTab({ jobId, job }: JobDocumentsTabProps) {
  const [quoteDrawerOpen, setQuoteDrawerOpen] = useState(false);

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Documents</h2>
        <Button onClick={() => setQuoteDrawerOpen(true)} data-testid="button-new-document">
          <Plus className="h-4 w-4 mr-2" />
          New Document
        </Button>
      </div>

      <Tabs defaultValue="quotes">
        <TabsList>
          <TabsTrigger value="quotes" data-testid="tab-doc-quotes">
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            Quotes
          </TabsTrigger>
          <TabsTrigger value="invoices" data-testid="tab-doc-invoices">
            <Receipt className="h-4 w-4 mr-2" />
            Invoices
          </TabsTrigger>
          <TabsTrigger value="variations" data-testid="tab-doc-variations">
            <AlertTriangle className="h-4 w-4 mr-2" />
            Variations
          </TabsTrigger>
        </TabsList>

        <TabsContent value="quotes" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileSpreadsheet className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Quotes</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Create quotes from estimates to send to customers.
              </p>
              <Button variant="outline" onClick={() => setQuoteDrawerOpen(true)} data-testid="button-create-quote">
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                Create Quote
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoices" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Receipt className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Invoices</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Invoices for this job will appear here.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="variations" className="mt-4">
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <AlertTriangle className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">No Variations</h3>
              <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
                Change orders and variations will appear here.
              </p>
              <Button variant="outline" data-testid="button-create-variation">
                <Plus className="h-4 w-4 mr-2" />
                Create Variation
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <QuoteDrawer
        open={quoteDrawerOpen}
        onOpenChange={setQuoteDrawerOpen}
        jobId={job.id}
        jobName={job.name}
        customerName={job.customerName || undefined}
      />
    </div>
  );
}
