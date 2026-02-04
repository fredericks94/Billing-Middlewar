import { useState, useEffect, lazy, Suspense, ComponentType } from "react";
import { useLocation } from "wouter";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Loader2, Receipt, FileSpreadsheet, ClipboardCheck, FileCog, FileSearch, AlertTriangle, FilePlus } from "lucide-react";

const ApprovedInvoicesPage = lazy(() => import("@/pages/approved-invoices"));
const QuotesPage = lazy(() => import("@/pages/quotes"));
const PurchaseOrdersPage = lazy(() => import("@/pages/purchase-orders"));
const WorkOrdersPage = lazy(() => import("@/pages/work-orders"));
const DefectsPage = lazy(() => import("@/pages/defects"));
const VariationsPage = lazy(() => import("@/pages/variations"));

function TabLoadingFallback() {
  return (
    <div className="flex items-center justify-center h-full min-h-[300px]">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}

type DocumentsTab = "invoices" | "quotes" | "purchase-orders" | "work-orders" | "defects" | "variations";

const tabConfig: { id: DocumentsTab; label: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: "invoices", label: "Invoices", icon: Receipt },
  { id: "quotes", label: "Quotes", icon: FileSpreadsheet },
  { id: "purchase-orders", label: "POs", icon: ClipboardCheck },
  { id: "work-orders", label: "Work Orders", icon: FileCog },
  { id: "variations", label: "Variations", icon: FilePlus },
  { id: "defects", label: "Defects", icon: AlertTriangle },
];

function getTabFromPath(pathname: string): DocumentsTab {
  if (pathname.includes("/documents/invoices")) return "invoices";
  if (pathname.includes("/documents/quotes")) return "quotes";
  if (pathname.includes("/documents/purchase-orders")) return "purchase-orders";
  if (pathname.includes("/documents/work-orders")) return "work-orders";
  if (pathname.includes("/documents/defects")) return "defects";
  if (pathname.includes("/documents/variations")) return "variations";
  return "invoices";
}

export default function DocumentsHub() {
  const [location, setLocation] = useLocation();
  const [activeTab, setActiveTab] = useState<DocumentsTab>(() => getTabFromPath(location));

  useEffect(() => {
    const newTab = getTabFromPath(location);
    if (newTab !== activeTab) {
      setActiveTab(newTab);
    }
  }, [location, activeTab]);

  const handleTabChange = (value: string) => {
    const tab = value as DocumentsTab;
    setActiveTab(tab);
    setLocation(`/documents/${tab}`);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="border-b bg-background px-4 py-3">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-xl font-semibold">Documents</h1>
        </div>
        <Tabs value={activeTab} onValueChange={handleTabChange} className="mt-3">
          <TabsList className="h-auto flex-wrap gap-1 bg-transparent p-0">
            {tabConfig.map((tab) => {
              const Icon = tab.icon;
              return (
                <TabsTrigger
                  key={tab.id}
                  value={tab.id}
                  data-testid={`tab-documents-${tab.id}`}
                  className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary gap-1.5 px-3 py-1.5 text-sm"
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{tab.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>
      </div>

      <div className="flex-1 overflow-auto">
        <Suspense fallback={<TabLoadingFallback />}>
          {activeTab === "invoices" && <ApprovedInvoicesPage />}
          {activeTab === "quotes" && <QuotesPage />}
          {activeTab === "purchase-orders" && <PurchaseOrdersPage />}
          {activeTab === "work-orders" && <WorkOrdersPage />}
          {activeTab === "defects" && <DefectsPage />}
          {activeTab === "variations" && <VariationsPage />}
        </Suspense>
      </div>
    </div>
  );
}
