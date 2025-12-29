import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { BridgeLogo } from "@/components/bridge-logo";
import Dashboard from "@/pages/dashboard";
import ReviewQueue from "@/pages/review-queue";
import AuditLogPage from "@/pages/audit-log";
import Settings from "@/pages/settings";
import ChatPage from "@/pages/chat";
import EmailInbox from "@/pages/email-inbox";
import JobsPage from "@/pages/jobs";
import XeroPage from "@/pages/xero";
import JobTreadPage from "@/pages/jobtread";
import SafetyPage from "@/pages/safety";
import CustomerInvoicesPage from "@/pages/customer-invoices";
import VendorRulesPage from "@/pages/vendor-rules";
import VendorAliasesPage from "@/pages/vendor-aliases";
import UploadInvoicePage from "@/pages/upload-invoice";
import ReportsPage from "@/pages/reports";
import InvoiceAgingPage from "@/pages/invoice-aging";
import UserManagementPage from "@/pages/user-management";
import ApprovalSettingsPage from "@/pages/approval-settings";
import NotificationSettingsPage from "@/pages/notification-settings";
import PaymentSyncPage from "@/pages/payment-sync";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Dashboard} />
      <Route path="/jobs" component={JobsPage} />
      <Route path="/inbox" component={EmailInbox} />
      <Route path="/review" component={ReviewQueue} />
      <Route path="/xero" component={XeroPage} />
      <Route path="/jobtread" component={JobTreadPage} />
      <Route path="/customer-invoices" component={CustomerInvoicesPage} />
      <Route path="/safety" component={SafetyPage} />
      <Route path="/chat" component={ChatPage} />
      <Route path="/audit" component={AuditLogPage} />
      <Route path="/settings" component={Settings} />
      <Route path="/vendor-rules" component={VendorRulesPage} />
      <Route path="/vendor-aliases" component={VendorAliasesPage} />
      <Route path="/upload-invoice" component={UploadInvoicePage} />
      <Route path="/reports" component={ReportsPage} />
      <Route path="/invoice-aging" component={InvoiceAgingPage} />
      <Route path="/user-management" component={UserManagementPage} />
      <Route path="/approval-settings" component={ApprovalSettingsPage} />
      <Route path="/notification-settings" component={NotificationSettingsPage} />
      <Route path="/payment-sync" component={PaymentSyncPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="system" storageKey="jobtread-ui-theme">
        <TooltipProvider>
          <SidebarProvider style={sidebarStyle as React.CSSProperties}>
            <div className="flex h-screen w-full overflow-x-hidden">
              <div className="hidden md:block">
                <AppSidebar />
              </div>
              <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
                <header className="flex h-14 items-center justify-between gap-4 border-b px-4 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
                  <SidebarTrigger data-testid="button-sidebar-toggle" className="hidden md:flex" />
                  <div className="md:hidden flex items-center gap-2">
                    <BridgeLogo />
                    <span className="font-extrabold tracking-tight uppercase">JT BRIDGE</span>
                  </div>
                  <ThemeToggle />
                </header>
                <main className="flex-1 overflow-y-auto bg-muted/30 pb-16 md:pb-0">
                  <Router />
                </main>
              </div>
            </div>
            <MobileNav />
          </SidebarProvider>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
