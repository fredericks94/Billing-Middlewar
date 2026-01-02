import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useLocation } from "wouter";
import { 
  FileText,
  Receipt,
  FileSpreadsheet,
  ClipboardCheck,
  FileCog,
  FileSearch
} from "lucide-react";
import ReviewQueue from "./review-queue";
import QuotesPage from "./quotes";
import PurchaseOrdersPage from "./purchase-orders";
import WorkOrdersPage from "./work-orders";

const documentsTabs = [
  { id: "all", label: "All Documents", icon: FileText, path: "/documents" },
  { id: "invoices", label: "Invoices", icon: Receipt, path: "/documents/invoices" },
  { id: "quotes", label: "Quotes", icon: FileSpreadsheet, path: "/documents/quotes" },
  { id: "purchase-orders", label: "Purchase Orders", icon: ClipboardCheck, path: "/documents/purchase-orders" },
  { id: "work-orders", label: "Work Orders", icon: FileCog, path: "/documents/work-orders" },
  { id: "variations", label: "Variations", icon: FileSearch, path: "/documents/variations" },
];

export default function DocumentsHub() {
  const [location, setLocation] = useLocation();
  
  const getTabFromLocation = () => {
    if (location.includes("/documents/invoices")) return "invoices";
    if (location.includes("/documents/quotes")) return "quotes";
    if (location.includes("/documents/purchase-orders")) return "purchase-orders";
    if (location.includes("/documents/work-orders")) return "work-orders";
    if (location.includes("/documents/variations")) return "variations";
    return "all";
  };

  const currentTab = getTabFromLocation();

  const handleTabChange = (tab: string) => {
    const tabConfig = documentsTabs.find(t => t.id === tab);
    if (tabConfig) {
      setLocation(tabConfig.path);
    }
  };

  return (
    <div className="h-full flex flex-col overflow-hidden animate-fade-in">
      <div className="border-b bg-background px-4 py-3">
        <h1 className="text-xl font-semibold">Documents</h1>
        <p className="text-muted-foreground text-sm">
          Manage invoices, quotes, and work orders
        </p>
      </div>

      <Tabs value={currentTab} onValueChange={handleTabChange} className="flex-1 flex flex-col overflow-hidden">
        <div className="border-b bg-background px-4 overflow-x-auto">
          <TabsList className="h-auto p-0 bg-transparent gap-0 flex-nowrap">
            {documentsTabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-4 py-3 gap-2 whitespace-nowrap"
                  data-testid={`tab-documents-${tab.id}`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden md:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </div>

        <div className="flex-1 overflow-auto">
          <TabsContent value="all" className="mt-0 h-full">
            <ReviewQueue />
          </TabsContent>
          <TabsContent value="invoices" className="mt-0 h-full">
            <ReviewQueue />
          </TabsContent>
          <TabsContent value="quotes" className="mt-0 h-full">
            <QuotesPage />
          </TabsContent>
          <TabsContent value="purchase-orders" className="mt-0 h-full">
            <PurchaseOrdersPage />
          </TabsContent>
          <TabsContent value="work-orders" className="mt-0 h-full">
            <WorkOrdersPage />
          </TabsContent>
          <TabsContent value="variations" className="mt-0 h-full">
            <ReviewQueue />
          </TabsContent>
        </div>
      </Tabs>
    </div>
  );
}
