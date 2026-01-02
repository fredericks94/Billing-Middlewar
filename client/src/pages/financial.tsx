import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocation } from "wouter";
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
import Dashboard from "./dashboard";
import ReviewQueue from "./review-queue";
import VendorPaymentsPage from "./vendor-payments";
import CustomerInvoicesPage from "./customer-invoices";
import UploadInvoicePage from "./upload-invoice";
import CostingPage from "./costing";
import InvoiceAgingPage from "./invoice-aging";
import EmailInbox from "./email-inbox";

const financialTabs = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, path: "/financial" },
  { id: "vendor-bills", label: "Vendor Bills", icon: Receipt, path: "/financial/vendor-bills" },
  { id: "vendor-payments", label: "Vendor Payments", icon: CreditCard, path: "/financial/vendor-payments" },
  { id: "client-invoicing", label: "Client Invoicing", icon: FileCheck, path: "/financial/client-invoicing" },
  { id: "receipts", label: "Receipts", icon: FileText, path: "/financial/receipts" },
  { id: "profitability", label: "Profitability", icon: PiggyBank, path: "/financial/profitability" },
  { id: "invoice-aging", label: "Invoice Aging", icon: Clock, path: "/financial/invoice-aging" },
  { id: "inbox", label: "Email Inbox", icon: Mail, path: "/financial/inbox" },
];

export default function Financial() {
  const [location, setLocation] = useLocation();
  
  const getTabFromLocation = () => {
    if (location.includes("/financial/vendor-bills")) return "vendor-bills";
    if (location.includes("/financial/vendor-payments")) return "vendor-payments";
    if (location.includes("/financial/client-invoicing")) return "client-invoicing";
    if (location.includes("/financial/receipts") || location.includes("/financial/receipt-reader")) return "receipts";
    if (location.includes("/financial/profitability")) return "profitability";
    if (location.includes("/financial/invoice-aging")) return "invoice-aging";
    if (location.includes("/financial/inbox")) return "inbox";
    return "dashboard";
  };

  const currentTab = getTabFromLocation();

  const handleTabChange = (tab: string) => {
    const tabConfig = financialTabs.find(t => t.id === tab);
    if (tabConfig) {
      setLocation(tabConfig.path);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden animate-fade-in">
      <div className="border-b bg-background px-4 py-3">
        <h1 className="text-xl font-semibold">Financial</h1>
        <p className="text-muted-foreground text-sm">
          Manage vendor bills, payments, and client invoicing
        </p>
      </div>

      <Tabs value={currentTab} onValueChange={handleTabChange} className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b bg-background px-4 overflow-x-auto">
          <TabsList className="h-auto p-0 bg-transparent gap-0 flex-nowrap">
            {financialTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-3 gap-2 whitespace-nowrap"
                  data-testid={`tab-financial-${tab.id}`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden md:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        <div className="flex-1 overflow-auto">
          <TabsContent value="dashboard" className="mt-0 h-full">
            <Dashboard />
          </TabsContent>
          <TabsContent value="vendor-bills" className="mt-0 h-full">
            <ReviewQueue />
          </TabsContent>
          <TabsContent value="vendor-payments" className="mt-0 h-full">
            <VendorPaymentsPage />
          </TabsContent>
          <TabsContent value="client-invoicing" className="mt-0 h-full">
            <CustomerInvoicesPage />
          </TabsContent>
          <TabsContent value="receipts" className="mt-0 h-full">
            <UploadInvoicePage />
          </TabsContent>
          <TabsContent value="profitability" className="mt-0 h-full">
            <CostingPage />
          </TabsContent>
          <TabsContent value="invoice-aging" className="mt-0 h-full">
            <InvoiceAgingPage />
          </TabsContent>
          <TabsContent value="inbox" className="mt-0 h-full">
            <EmailInbox />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
