import { Switch, Route, useLocation, Link } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { ChevronRight, Loader2, Search, Camera, Bell, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import crewIqLogo from "@assets/e95ed742-c511-482f-bd02-8218fd103ecc_1767152987539.png";
import { useAuth } from "@/hooks/use-auth";
import { ViewAsRoleProvider } from "@/contexts/view-as-role-context";
import LandingPage from "@/pages/landing";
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
import BinPage from "@/pages/bin";
import GettingStartedPage from "@/pages/getting-started";
import XeroFinancialsPage from "@/pages/xero-financials";
import JobTreadDataPage from "@/pages/jobtread-data";
import FinancialComparisonPage from "@/pages/financial-comparison";
import EmployeesPage from "@/pages/employees";
import EmployeeDetailPage from "@/pages/employee-detail";
import TimeClockPage from "@/pages/time-clock";
import TimesheetsPage from "@/pages/timesheets";
import JobDetailsPage from "@/pages/job-details";
import QuotesPage from "@/pages/quotes";
import QuoteDetailsPage from "@/pages/quote-details";
import TakeoffsPage from "@/pages/takeoffs";
import TakeoffDetailsPage from "@/pages/takeoff-details";
import ParametersPage from "@/pages/parameters";
import PurchaseOrdersPage from "@/pages/purchase-orders";
import VendorPaymentsPage from "@/pages/vendor-payments";
import WorkOrdersPage from "@/pages/work-orders";
import CostingPage from "@/pages/costing";
import PayrollPage from "@/pages/payroll";
import DefectsPage from "@/pages/defects";
import DailyLogsPage from "@/pages/daily-logs";
import SwmsTemplatesPage from "@/pages/swms-templates";
import ScopeBuilderPage from "@/pages/scope-builder";
import SchedulePage from "@/pages/schedule";
import TaskTemplatesPage from "@/pages/task-templates";
import MaterialsCatalogPage from "@/pages/materials-catalog";
import QuotingParametersPage from "@/pages/quoting-parameters";
import QuoteCatalogPage from "@/pages/quote-catalog";
import ClientPortalPage from "@/pages/client-portal";
import VendorPortalPage from "@/pages/vendor-portal";
import LoginPage from "@/pages/login";
import NotFound from "@/pages/not-found";
import { InstallAppButton } from "@/components/install-app-button";

const routeTitles: Record<string, string> = {
  "/": "Home",
  "/jobs": "Jobs",
  "/inbox": "Email Inbox",
  "/review": "Documents",
  "/xero": "Xero Sync",
  "/jobtread": "JobTread Sync",
  "/customer-invoices": "Customer Invoices",
  "/safety": "Safety",
  "/chat": "Messages",
  "/audit": "Audit Log",
  "/settings": "Settings",
  "/vendor-rules": "Vendor Rules",
  "/vendor-aliases": "Vendors",
  "/upload-invoice": "Upload Invoice",
  "/reports": "Reports",
  "/invoice-aging": "Invoice Aging",
  "/user-management": "User Management",
  "/approval-settings": "Approval Settings",
  "/notification-settings": "Notifications",
  "/payment-sync": "Payment Sync",
  "/bin": "Bin",
  "/getting-started": "Getting Started",
  "/xero-financials": "Xero Financials",
  "/jobtread-data": "JobTread Data",
  "/financial-comparison": "Financial Comparison",
  "/employees": "Employees",
  "/time-clock": "Time Clock",
  "/timesheets": "Timesheets",
  "/quotes": "Quotes",
  "/takeoffs": "Takeoffs",
  "/parameters": "Parameters",
  "/purchase-orders": "Purchase Orders",
  "/vendor-payments": "Vendor Payments",
  "/work-orders": "Work Orders",
  "/costing": "Business Costing",
  "/payroll": "Weekly Payroll",
  "/defects": "Defect Tracking",
  "/daily-logs": "Daily Logs",
  "/swms-templates": "SWMS Templates",
  "/task-templates": "Task Templates",
  "/scope-builder": "Scope Builder",
  "/schedule": "Weekly Schedule",
  "/materials": "Materials Catalog",
  "/quoting-parameters": "Quote Parameters",
  "/quote-catalog": "Quote Catalog",
  "/client-portal": "Client Portal",
  "/vendor-portal": "Vendor Portal",
};

function Breadcrumb() {
  const [location] = useLocation();
  const currentTitle = routeTitles[location] || "Page";
  
  // jt-breadcrumb utility handles uppercase, font-semibold, text-xs, tracking-wider, text-primary
  return (
    <div className="jt-breadcrumb flex items-center gap-1.5">
      <span>HOME</span>
      {location !== "/" && (
        <>
          <ChevronRight className="h-3 w-3" />
          <span>{currentTitle.toUpperCase()}</span>
        </>
      )}
    </div>
  );
}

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
      <Route path="/bin" component={BinPage} />
      <Route path="/getting-started" component={GettingStartedPage} />
      <Route path="/xero-financials" component={XeroFinancialsPage} />
      <Route path="/jobtread-data" component={JobTreadDataPage} />
      <Route path="/financial-comparison" component={FinancialComparisonPage} />
      <Route path="/employees" component={EmployeesPage} />
      <Route path="/employees/:id" component={EmployeeDetailPage} />
      <Route path="/time-clock" component={TimeClockPage} />
      <Route path="/timesheets" component={TimesheetsPage} />
      <Route path="/quotes" component={QuotesPage} />
      <Route path="/quotes/:id" component={QuoteDetailsPage} />
      <Route path="/takeoffs" component={TakeoffsPage} />
      <Route path="/takeoffs/:id" component={TakeoffDetailsPage} />
      <Route path="/parameters" component={ParametersPage} />
      <Route path="/purchase-orders" component={PurchaseOrdersPage} />
      <Route path="/vendor-payments" component={VendorPaymentsPage} />
      <Route path="/work-orders" component={WorkOrdersPage} />
      <Route path="/costing" component={CostingPage} />
      <Route path="/payroll" component={PayrollPage} />
      <Route path="/defects" component={DefectsPage} />
      <Route path="/daily-logs" component={DailyLogsPage} />
      <Route path="/swms-templates" component={SwmsTemplatesPage} />
      <Route path="/task-templates" component={TaskTemplatesPage} />
      <Route path="/scope-builder" component={ScopeBuilderPage} />
      <Route path="/schedule" component={SchedulePage} />
      <Route path="/materials" component={MaterialsCatalogPage} />
      <Route path="/quoting-parameters" component={QuotingParametersPage} />
      <Route path="/quote-catalog" component={QuoteCatalogPage} />
      <Route path="/client-portal" component={ClientPortalPage} />
      <Route path="/vendor-portal" component={VendorPortalPage} />
      <Route path="/jobs/:jobtreadId" component={JobDetailsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AuthenticatedApp() {
  const sidebarStyle = {
    "--sidebar-width": "14rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <SidebarProvider style={sidebarStyle as React.CSSProperties}>
      <div className="flex h-screen w-full overflow-x-hidden">
        <div className="hidden md:block">
          <AppSidebar />
        </div>
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <header className="flex h-14 md:h-12 items-center justify-between gap-2 border-b border-primary/20 px-3 md:px-4 bg-background/95 backdrop-blur-sm">
            <div className="flex items-center gap-2 md:gap-3">
              <SidebarTrigger data-testid="button-sidebar-toggle" className="hidden md:flex h-8 w-8 text-muted-foreground hover:text-foreground" />
              <div className="md:hidden">
                <img src={crewIqLogo} alt="CrewIQ" className="h-7 w-auto" />
              </div>
              <div className="hidden md:block">
                <Breadcrumb />
              </div>
            </div>
            <div className="flex items-center gap-0.5 md:gap-1">
              <Link href="/jobs">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="md:hidden h-10 w-10 text-muted-foreground"
                  data-testid="mobile-quick-jobs"
                >
                  <Search className="h-5 w-5" />
                </Button>
              </Link>
              <Link href="/upload-invoice">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="md:hidden h-10 w-10 text-muted-foreground"
                  data-testid="mobile-quick-upload"
                >
                  <Camera className="h-5 w-5" />
                </Button>
              </Link>
              <Link href="/review">
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="md:hidden h-10 w-10 text-muted-foreground"
                  data-testid="mobile-quick-documents"
                >
                  <Bell className="h-5 w-5" />
                </Button>
              </Link>
              <Sheet>
                <SheetTrigger asChild>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="md:hidden h-10 w-10 text-muted-foreground"
                    data-testid="mobile-quick-menu"
                  >
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-72">
                  <div className="py-4">
                    <AppSidebar />
                  </div>
                </SheetContent>
              </Sheet>
              <div className="hidden md:flex items-center gap-1">
                <InstallAppButton />
                <ThemeToggle />
              </div>
            </div>
          </header>
          <main className="flex-1 overflow-y-auto bg-background pb-16 md:pb-0">
            <Router />
          </main>
        </div>
      </div>
      <MobileNav />
    </SidebarProvider>
  );
}

function LoadingScreen() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-center">
        <img src={crewIqLogo} alt="CrewIQ" className="h-16 mx-auto mb-4" />
        <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
      </div>
    </div>
  );
}

function AppContent() {
  const { user, isLoading } = useAuth();
  const [location, setLocation] = useLocation();

  if (isLoading) {
    return <LoadingScreen />;
  }

  // Redirect authenticated users away from login/landing
  if (user && (location === "/login" || location === "/landing")) {
    setLocation("/");
    return <LoadingScreen />;
  }

  // Handle login page for unauthenticated users
  if (!user && location === "/login") {
    return <LoginPage />;
  }

  // Handle landing page for unauthenticated users
  if (!user && location === "/landing") {
    return <LandingPage />;
  }

  // Default unauthenticated -> landing page
  if (!user) {
    return <LandingPage />;
  }

  return <AuthenticatedApp />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light" storageKey="jobtread-ui-theme">
        <TooltipProvider>
          <ViewAsRoleProvider>
            <AppContent />
          </ViewAsRoleProvider>
          <Toaster />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
