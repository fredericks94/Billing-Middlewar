import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  FileText,
  Receipt,
  FileSpreadsheet,
  ClipboardCheck,
  FileCog,
  FileSearch
} from "lucide-react";

const documentsSections = [
  { 
    id: "invoices", 
    label: "Invoices", 
    description: "Manage vendor and client invoices",
    icon: Receipt, 
    path: "/documents/invoices" 
  },
  { 
    id: "quotes", 
    label: "Quotes", 
    description: "Create and manage project quotes",
    icon: FileSpreadsheet, 
    path: "/documents/quotes" 
  },
  { 
    id: "purchase-orders", 
    label: "Purchase Orders", 
    description: "Create and track purchase orders",
    icon: ClipboardCheck, 
    path: "/documents/purchase-orders" 
  },
  { 
    id: "work-orders", 
    label: "Work Orders", 
    description: "Manage work orders for jobs",
    icon: FileCog, 
    path: "/documents/work-orders" 
  },
  { 
    id: "variations", 
    label: "Variations", 
    description: "Track change orders and variations",
    icon: FileSearch, 
    path: "/documents/variations" 
  },
  { 
    id: "all", 
    label: "All Documents", 
    description: "View all documents across the system",
    icon: FileText, 
    path: "/documents/invoices" 
  },
];

export default function DocumentsHub() {
  const [, setLocation] = useLocation();

  return (
    <div className="h-full flex flex-col overflow-hidden animate-fade-in">
      <div className="border-b bg-background px-6 py-4">
        <h1 className="text-2xl font-semibold">Documents</h1>
        <p className="text-muted-foreground">
          Manage invoices, quotes, and work orders
        </p>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {documentsSections.map((section) => {
            const Icon = section.icon;
            return (
              <Card 
                key={section.id}
                className="hover-elevate cursor-pointer transition-colors"
                onClick={() => setLocation(section.path)}
                data-testid={`card-documents-${section.id}`}
              >
                <CardHeader className="pb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-md bg-primary/10">
                      <Icon className="h-5 w-5 text-primary" />
                    </div>
                    <CardTitle className="text-base">{section.label}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <CardDescription>{section.description}</CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>
    </div>
  );
}
