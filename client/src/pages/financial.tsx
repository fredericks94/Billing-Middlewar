import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { 
  LayoutDashboard,
  Receipt,
  CreditCard,
  FileCheck,
  FileText,
  PiggyBank,
  Clock,
  Mail
} from "lucide-react";

const financialSections = [
  { 
    id: "dashboard", 
    label: "Dashboard", 
    description: "Overview of financial metrics and pending items",
    icon: LayoutDashboard, 
    path: "/" 
  },
  { 
    id: "vendor-bills", 
    label: "Vendor Bills", 
    description: "Review and approve vendor invoices",
    icon: Receipt, 
    path: "/financial/vendor-bills" 
  },
  { 
    id: "vendor-payments", 
    label: "Vendor Payments", 
    description: "Manage payments to vendors and subcontractors",
    icon: CreditCard, 
    path: "/financial/vendor-payments" 
  },
  { 
    id: "client-invoicing", 
    label: "Client Invoicing", 
    description: "Create and send invoices to clients",
    icon: FileCheck, 
    path: "/financial/client-invoicing" 
  },
  { 
    id: "receipts", 
    label: "Receipts", 
    description: "Upload and process receipts",
    icon: FileText, 
    path: "/financial/receipts" 
  },
  { 
    id: "profitability", 
    label: "Profitability", 
    description: "Analyze job profitability and costs",
    icon: PiggyBank, 
    path: "/financial/profitability" 
  },
  { 
    id: "invoice-aging", 
    label: "Invoice Aging", 
    description: "Track overdue invoices and receivables",
    icon: Clock, 
    path: "/financial/invoice-aging" 
  },
  { 
    id: "inbox", 
    label: "Email Inbox", 
    description: "Process financial emails and attachments",
    icon: Mail, 
    path: "/financial/inbox" 
  },
];

export default function Financial() {
  const [, setLocation] = useLocation();

  return (
    <div className="h-full flex flex-col overflow-hidden animate-fade-in">
      <div className="border-b bg-background px-6 py-4">
        <h1 className="text-2xl font-semibold">Financial</h1>
        <p className="text-muted-foreground">
          Manage vendor bills, payments, and client invoicing
        </p>
      </div>

      <div className="flex-1 overflow-auto p-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {financialSections.map((section) => {
            const Icon = section.icon;
            return (
              <Card 
                key={section.id}
                className="hover-elevate cursor-pointer transition-colors"
                onClick={() => setLocation(section.path)}
                data-testid={`card-financial-${section.id}`}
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
