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
    label: "Approved Invoices", 
    description: "View approved vendor invoices (read-only)",
    icon: Receipt, 
    path: "/documents/invoices" 
  },
  { 
    id: "quotes", 
    label: "Quotes", 
    description: "View project quotes (create from jobs)",
    icon: FileSpreadsheet, 
    path: "/documents/quotes" 
  },
  { 
    id: "purchase-orders", 
    label: "Purchase Orders", 
    description: "View purchase orders (create from jobs)",
    icon: ClipboardCheck, 
    path: "/documents/purchase-orders" 
  },
  { 
    id: "work-orders", 
    label: "Work Orders", 
    description: "View work orders (create from jobs)",
    icon: FileCog, 
    path: "/documents/work-orders" 
  },
  { 
    id: "variations", 
    label: "Variations", 
    description: "View change orders and variations",
    icon: FileSearch, 
    path: "/documents/variations" 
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
