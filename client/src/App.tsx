import { Switch, Route, useLocation, Link } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { FocusModeProvider } from "@/contexts/focus-mode-context";
import { FocusModeToggle } from "@/components/focus-mode-toggle";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { MobileNav } from "@/components/mobile-nav";
import { MobileQuickActionToolbar } from "@/components/mobile-quick-action-sheets";
import { BarChart3, Bell, Briefcase, Calculator, Calendar, Camera, ChevronRight, ClipboardList, Clock, DollarSign, FileText, FolderOpen, HelpCircle, Home, Loader2, LogOut, Menu, MessageSquare, Receipt, Settings as SettingsIcon, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import crewIqLogo from "@assets/e95ed742-c511-482f-bd02-8218fd103ecc_1767152987539.png";
import { useAuth } from "@/hooks/use-auth";
import { useState, lazy, Suspense, type ComponentType, startTransition, useEffect, useTransition } from "react";
import { cn } from "@/lib/utils";
import { useViewAsRole } from "@/contexts/view-as-role-context";
import { ViewAsRoleProvider } from "@/contexts/view-as-role-context";
import { ProtectedRoute } from "@/components/protected-route";
import type { AppRole } from "@/config/navigation";

import LandingPage from "@/pages/landing";
import LoginPage from "@/pages/login";
import RegisterPage from "@/pages/register";
import ForgotPasswordPage from "@/pages/forgot-password";
import ResetPasswordPage from "@/pages/reset-password";
const Dashboard = lazy(() => import("@/pages/dashboard"));
const JobsPage = lazy(() => import("@/pages/jobs"));
const ReviewQueue = lazy(() => import("@/pages/review-queue"));
const Settings = lazy(() => import("@/pages/settings"));
const MessagesPage = lazy(() => import("@/pages/messages"));

import NotFound from "@/pages/not-found";

const AuditLogPage = lazy(() => import("@/pages/audit-log"));
const EmailInbox = lazy(() => import("@/pages/email-inbox"));
const XeroPage = lazy(() => import("@/pages/xero"));
const SafetyPage = lazy(() => import("@/pages/safety"));
const CustomerInvoicesPage = lazy(() => import("@/pages/customer-invoices"));
const VendorRulesPage = lazy(() => import("@/pages/vendor-rules"));
const VendorAliasesPage = lazy(() => import("@/pages/vendor-aliases"));
const VendorsPage = lazy(() => import("@/pages/vendors"));
const VendorDetailPage = lazy(() => import("@/pages/vendor-detail"));
const UploadInvoicePage = lazy(() => import("@/pages/upload-invoice"));
const ReportsPage = lazy(() => import("@/pages/reports"));
const InvoiceAgingPage = lazy(() => import("@/pages/invoice-aging"));
const UserManagementPage = lazy(() => import("@/pages/user-management"));
const ApprovalSettingsPage = lazy(() => import("@/pages/approval-settings"));
const NotificationSettingsPage = lazy(() => import("@/pages/notification-settings"));
const NotificationsPage = lazy(() => import("@/pages/notifications"));
const HelpDeskPage = lazy(() => import("@/pages/help-desk"));
const BinPage = lazy(() => import("@/pages/bin"));
const GettingStartedPage = lazy(() => import("@/pages/getting-started"));
const XeroFinancialsPage = lazy(() => import("@/pages/xero-financials"));
const FinancialComparisonPage = lazy(() => import("@/pages/financial-comparison"));
const EmployeesPage = lazy(() => import("@/pages/employees"));
const EmployeeDetailPage = lazy(() => import("@/pages/employee-detail"));
const CustomerDetailPage = lazy(() => import("@/pages/customer-detail"));
const TimeClockPage = lazy(() => import("@/pages/time-clock"));
const TimesheetsPage = lazy(() => import("@/pages/timesheets"));
const QuotesPage = lazy(() => import("@/pages/quotes"));
const QuoteDetailsPage = lazy(() => import("@/pages/quote-details"));
const QuoteBuilderPage = lazy(() => import("@/pages/quote-builder"));
const TakeoffsPage = lazy(() => import("@/pages/takeoffs"));
const TakeoffDetailsPage = lazy(() => import("@/pages/takeoff-details"));
const FilesPage = lazy(() => import("@/pages/files"));
const ParametersPage = lazy(() => import("@/pages/parameters"));
const PurchaseOrdersPage = lazy(() => import("@/pages/purchase-orders"));
const VendorPaymentsPage = lazy(() => import("@/pages/vendor-payments"));
const WorkOrdersPage = lazy(() => import("@/pages/work-orders"));
const CostingPage = lazy(() => import("@/pages/costing"));
const PayrollPage = lazy(() => import("@/pages/payroll"));
const DefectsPage = lazy(() => import("@/pages/defects"));
const DailyLogsPage = lazy(() => import("@/pages/daily-logs"));
const SwmsTemplatesPage = lazy(() => import("@/pages/swms-templates"));
const ScopeBuilderPage = lazy(() => import("@/pages/scope-builder"));
const SchedulePage = lazy(() => import("@/pages/schedule"));
const ScheduleHub = lazy(() => import("@/pages/schedule-hub"));
const Financial = lazy(() => import("@/pages/financial"));
const DocumentsHub = lazy(() => import("@/pages/documents-hub"));
const ImportReviewPage = lazy(() => import("@/pages/import-review"));
const TaskTemplatesPage = lazy(() => import("@/pages/task-templates"));
const MaterialsCatalogPage = lazy(() => import("@/pages/materials-catalog"));
const QuotingParametersPage = lazy(() => import("@/pages/quoting-parameters"));
const QuoteCatalogPage = lazy(() => import("@/pages/quote-catalog"));
const CatalogManagementPage = lazy(() => import("@/pages/catalog-management"));
const ClientPortalPage = lazy(() => import("@/pages/client-portal"));
const VendorPortalPage = lazy(() => import("@/pages/vendor-portal"));
const JobShell = lazy(() => import("@/layouts/job-shell"));
const DataImportPage = lazy(() => import("@/pages/data-import"));
const MyProfilePage = lazy(() => import("@/pages/my-profile"));
const GpsTrackingPage = lazy(() => import("@/pages/gps-tracking"));
const SwmsSignaturesPage = lazy(() => import("@/pages/swms-signatures"));
const FieldWorkerDashboard = lazy(() => import("@/pages/field-worker-dashboard"));
const CompanyBrandingPage = lazy(() => import("@/pages/company-branding"));
const BuildersPage = lazy(() => import("@/pages/builders"));

// Core system pages (parallel system)
const CoreDashboard = lazy(() => import("@/pages/core/dashboard"));
const CoreEmployees = lazy(() => import("@/pages/core/employees"));
const CoreTimeClock = lazy(() => import("@/pages/core/time-clock"));
const CoreReceipts = lazy(() => import("@/pages/core/receipts"));
const CoreSettings = lazy(() => import("@/pages/core/settings"));

import { CoreLayout } from "@/layouts/core-layout";

import { InstallAppButton } from "@/components/install-app-button";
import { PageTransition } from "@/components/page-transition";
import { OfflineIndicator } from "@/components/offline-indicator";
import { RealtimeProvider } from "@/contexts/realtime-context";
import { VersionChecker } from "@/components/version-checker";

const routeTitles: Record<string, string> = {
  "/": "Home",
  "/jobs": "Jobs",
  "/inbox": "Email Inbox",
  "/review": "Documents",
  "/xero": "Xero Sync",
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
  "/bin": "Bin",
  "/getting-started": "Getting Started",
  "/xero-financials": "Xero Financials",
  "/financial-comparison": "Financial Comparison",
  "/employees": "Employees",
  "/my-profile": "My Profile",
  "/time-clock": "Time Clock",
  "/timesheets": "Timesheets",
  "/quotes": "Quotes",
  "/quote-builder": "Quote Builder",
  "/takeoffs": "Takeoffs",
  "/parameters": "Parameters",
  "/purchase-orders": "Purchase Orders",
  "/vendor-payments": "Vendor Payments",
  "/work-orders": "Work Orders",
  "/costing": "Business Costing",
  "/payroll": "Weekly Payroll",
  "/defects": "Defect Tracking",
  "/daily-logs": "Job Logs",
  "/swms-templates": "SWMS Templates",
  "/task-templates": "Task Templates",
  "/scope-builder": "Scope Builder",
  "/schedule": "Weekly Schedule",
  "/materials": "Materials Catalog",
  "/quoting-parameters": "Quote Parameters",
  "/quote-catalog": "Quote Catalog",
  "/catalog-management": "Material Catalog",
  "/client-portal": "Client Portal",
  "/vendor-portal": "Vendor Portal",
  "/home/overview": "Overview",
  "/home/action-required": "Action Required",
  "/home/my-work": "My Work",
  "/home/field-worker": "Field Worker Dashboard",
  "/messages": "Messages",
  "/schedule/company": "Company Schedule",
  "/schedule/jobs": "Job Schedule",
  "/schedule/crew": "Crew Schedule",
  "/schedule/time-clock": "Time Clock",
  "/schedule/timesheets": "Timesheets",
  "/schedule/payroll": "Payroll",
  "/financial": "Financial",
  "/financial/vendor-bills": "Vendor Bills",
  "/financial/vendor-payments": "Vendor Payments",
  "/financial/vendor-payments/new": "New Payment",
  "/financial/client-invoicing": "Client Invoicing",
  "/financial/receipts": "Receipts",
  "/financial/charge-out-calculator": "Charge Out Rate Calculator",
  "/financial/integrations": "Integrations",
  "/financial/receipt-reader": "Receipt Reader",
  "/financial/invoice-aging": "Invoice Aging",
  "/financial/inbox": "Email Inbox",
  "/jobs/board": "Jobs Board",
  "/jobs/list": "Jobs List",
  "/jobs/new": "New Job",
  "/documents": "Documents",
  "/documents/invoices": "Invoices",
  "/documents/invoices/vendor": "Vendor Invoices",
  "/documents/invoices/client": "Client Invoices",
  "/documents/invoices/upload": "Upload Invoice",
  "/documents/invoices/review": "Review Invoices",
  "/documents/quotes": "Quotes",
  "/documents/purchase-orders": "Purchase Orders",
  "/documents/work-orders": "Work Orders",
  "/documents/variations": "Variations",
  "/documents/defects": "Defects",
  "/documents/approvals": "Approvals",
  "/vendors": "Vendors",
  "/vendors/board": "Vendors Board",
  "/vendors/list": "Vendors List",
  "/vendors/new": "New Vendor",
  "/files": "Files",
  "/files/plans": "Plans",
  "/files/photos": "Photos",
  "/files/uploads": "Uploads",
  "/files/takeoffs": "Takeoffs",
  "/reports/jobs": "Jobs Report",
  "/reports/labour": "Labour Report",
  "/reports/vendors": "Vendors Report",
  "/reports/documents": "Documents Report",
  "/reports/compliance": "Compliance Report",
  "/reports/export": "Export Reports",
  "/settings/users": "Users",
  "/settings/roles": "Roles",
  "/settings/swms-templates": "SWMS Templates",
  "/settings/task-templates": "Task Templates",
  "/settings/approval-settings": "Approval Settings",
  "/settings/vendor-rules": "Vendor Rules",
  "/settings/notifications": "Notifications",
  "/settings/xero-financials": "Xero Financials",
  "/settings/financial-data": "Financial Data",
  "/settings/compare-systems": "Compare Systems",
  "/settings/bin": "Bin",
  "/settings/branding": "Company Branding",
  "/settings/audit": "Audit Log",
  "/settings/employees": "Employees",
  "/settings/data-import": "Data Import",
  "/portal/vendor": "Vendor Portal",
  "/portal/vendor/jobs": "Vendor Jobs",
  "/portal/vendor/bills": "Vendor Bills",
  "/portal/vendor/payments": "Vendor Payments",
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

function PageLoadingFallback() {
  return (
    <div className="flex items-center justify-center h-full min-h-[200px]">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
    </div>
  );
}

function JobShellWrapper() {
  const [location] = useLocation();
  const pathParts = location.split("/");
  const jobIdIndex = pathParts.indexOf("jobs") + 1;
  const jobId = pathParts[jobIdIndex] || "";
  
  if (!jobId || jobId === "board" || jobId === "list" || jobId === "new") {
    return <JobsPage />;
  }
  
  return <JobShell jobId={jobId} />;
}

const FINANCIAL_ROLES: AppRole[] = ["project_manager", "admin", "director"];

function FinancialRoute({ component: Component }: { component: ComponentType }) {
  return (
    <ProtectedRoute allowedRoles={FINANCIAL_ROLES}>
      <Component />
    </ProtectedRoute>
  );
}

function Router() {
  return (
    <Suspense fallback={<PageLoadingFallback />}>
      <Switch>
        <Route path="/" component={Dashboard} />
      <Route path="/home/overview" component={Dashboard} />
      <Route path="/home/action-required" component={Dashboard} />
      <Route path="/home/my-work" component={Dashboard} />
      <Route path="/home/field-worker" component={FieldWorkerDashboard} />
      
      <Route path="/jobs" component={JobsPage} />
      <Route path="/jobs/board" component={JobsPage} />
      <Route path="/jobs/list" component={JobsPage} />
      <Route path="/jobs/new" component={JobsPage} />
      <Route path="/jobs/:jobId/overview" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/takeoffs" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/estimating" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/scope" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/budget" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/orders" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/documents" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/files" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/time" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/schedule" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/tasks" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/messages" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/logs" component={JobShellWrapper} />
      <Route path="/jobs/:jobId/settings" component={JobShellWrapper} />
      <Route path="/jobs/:jobId" component={JobShellWrapper} />
      
      <Route path="/inbox" component={EmailInbox} />
      
      <Route path="/messages" component={MessagesPage} />
      
      <Route path="/schedule" component={ScheduleHub} />
      <Route path="/schedule/company" component={ScheduleHub} />
      <Route path="/schedule/jobs" component={ScheduleHub} />
      <Route path="/schedule/job/:jobId" component={ScheduleHub} />
      <Route path="/schedule/crew" component={ScheduleHub} />
      <Route path="/schedule/crew/:userId" component={ScheduleHub} />
      <Route path="/schedule/time-clock" component={ScheduleHub} />
      <Route path="/schedule/timesheets" component={ScheduleHub} />
      <Route path="/schedule/payroll" component={ScheduleHub} />
      
      <Route path="/financial">{() => <FinancialRoute component={Financial} />}</Route>
      <Route path="/financial/vendor-bills/:billId">{() => <FinancialRoute component={ReviewQueue} />}</Route>
      <Route path="/financial/vendor-bills">{() => <FinancialRoute component={ReviewQueue} />}</Route>
      <Route path="/financial/vendor-payments/new">{() => <FinancialRoute component={VendorPaymentsPage} />}</Route>
      <Route path="/financial/vendor-payments/:paymentId">{() => <FinancialRoute component={VendorPaymentsPage} />}</Route>
      <Route path="/financial/vendor-payments">{() => <FinancialRoute component={VendorPaymentsPage} />}</Route>
      <Route path="/financial/client-invoicing">{() => <FinancialRoute component={CustomerInvoicesPage} />}</Route>
      <Route path="/financial/receipts">{() => <FinancialRoute component={UploadInvoicePage} />}</Route>
      <Route path="/financial/charge-out-calculator">{() => <FinancialRoute component={CostingPage} />}</Route>
      <Route path="/financial/integrations">{() => <FinancialRoute component={Settings} />}</Route>
      <Route path="/financial/receipt-reader">{() => <FinancialRoute component={UploadInvoicePage} />}</Route>
      <Route path="/financial/invoice-aging">{() => <FinancialRoute component={InvoiceAgingPage} />}</Route>
      <Route path="/financial/inbox">{() => <FinancialRoute component={EmailInbox} />}</Route>
      
      <Route path="/documents" component={DocumentsHub} />
      <Route path="/documents/invoices" component={DocumentsHub} />
      <Route path="/documents/quotes/:quoteId" component={QuoteDetailsPage} />
      <Route path="/documents/quotes" component={DocumentsHub} />
      <Route path="/documents/purchase-orders/:poId" component={PurchaseOrdersPage} />
      <Route path="/documents/purchase-orders" component={DocumentsHub} />
      <Route path="/documents/work-orders/:woId" component={WorkOrdersPage} />
      <Route path="/documents/work-orders" component={DocumentsHub} />
      <Route path="/documents/variations" component={DocumentsHub} />
      <Route path="/documents/defects" component={DocumentsHub} />
      
      <Route path="/vendors" component={VendorsPage} />
      <Route path="/vendors/board" component={VendorsPage} />
      <Route path="/vendors/list" component={VendorsPage} />
      <Route path="/vendors/new" component={VendorsPage} />
      <Route path="/vendors/:vendorId/details" component={VendorDetailPage} />
      <Route path="/vendors/:vendorId/messages" component={VendorDetailPage} />
      <Route path="/vendors/:vendorId/documents" component={VendorDetailPage} />
      <Route path="/vendors/:vendorId/payments" component={VendorDetailPage} />
      <Route path="/vendors/:vendorId/schedule" component={VendorDetailPage} />
      <Route path="/vendors/:vendorId/todos" component={VendorDetailPage} />
      <Route path="/vendors/:vendorId/files" component={VendorDetailPage} />
      <Route path="/vendors/:vendorId/locations" component={VendorDetailPage} />
      <Route path="/vendors/:vendorId" component={VendorDetailPage} />
      
      <Route path="/files" component={FilesPage} />
      <Route path="/files/plans" component={FilesPage} />
      <Route path="/files/photos" component={FilesPage} />
      <Route path="/files/uploads" component={FilesPage} />
      <Route path="/files/takeoffs" component={TakeoffsPage} />
      <Route path="/files/job/:jobId" component={TakeoffsPage} />
      
      <Route path="/reports" component={ReportsPage} />
      <Route path="/reports/jobs" component={ReportsPage} />
      <Route path="/reports/labour" component={ReportsPage} />
      <Route path="/reports/vendors" component={ReportsPage} />
      <Route path="/reports/documents" component={ReportsPage} />
      <Route path="/reports/compliance" component={ReportsPage} />
      <Route path="/reports/export" component={ReportsPage} />
      
      <Route path="/settings" component={Settings} />
      <Route path="/settings/general" component={Settings} />
      <Route path="/settings/users" component={Settings} />
      <Route path="/settings/roles" component={Settings} />
      <Route path="/settings/employees" component={Settings} />
      <Route path="/settings/templates" component={Settings} />
      <Route path="/settings/approvals" component={Settings} />
      <Route path="/settings/notifications" component={Settings} />
      <Route path="/settings/integrations" component={Settings} />
      <Route path="/settings/swms-templates" component={Settings} />
      <Route path="/settings/task-templates" component={Settings} />
      <Route path="/settings/scope-builder" component={Settings} />
      <Route path="/settings/document-templates" component={Settings} />
      <Route path="/settings/approval-settings" component={Settings} />
      <Route path="/settings/audit" component={Settings} />
      <Route path="/settings/vendor-rules" component={Settings} />
      <Route path="/settings/costing" component={Settings} />
      <Route path="/settings/allowance-types" component={Settings} />
      <Route path="/settings/data-import" component={Settings} />
      <Route path="/settings/xero-financials" component={Settings} />
      <Route path="/settings/financial-data" component={Settings} />
      <Route path="/settings/compare-systems" component={Settings} />
      <Route path="/settings/bin" component={Settings} />
      <Route path="/settings/branding" component={CompanyBrandingPage} />
      <Route path="/settings/employees/:id" component={EmployeeDetailPage} />
      
      <Route path="/portal/client/:jobId" component={ClientPortalPage} />
      <Route path="/portal/client" component={ClientPortalPage} />
      <Route path="/portal/vendor/jobs/:jobId" component={VendorPortalPage} />
      <Route path="/portal/vendor/jobs" component={VendorPortalPage} />
      <Route path="/portal/vendor/bills" component={VendorPortalPage} />
      <Route path="/portal/vendor/payments" component={VendorPortalPage} />
      <Route path="/portal/vendor" component={VendorPortalPage} />
      
      <Route path="/review" component={ReviewQueue} />
      <Route path="/xero" component={XeroPage} />
      <Route path="/customer-invoices" component={CustomerInvoicesPage} />
      <Route path="/safety" component={SafetyPage} />
      <Route path="/audit" component={AuditLogPage} />
      <Route path="/vendor-rules" component={VendorRulesPage} />
      <Route path="/vendor-aliases" component={VendorAliasesPage} />
      <Route path="/upload-invoice" component={UploadInvoicePage} />
      <Route path="/invoice-aging" component={InvoiceAgingPage} />
      <Route path="/user-management" component={UserManagementPage} />
      <Route path="/approval-settings" component={ApprovalSettingsPage} />
      <Route path="/notification-settings" component={NotificationSettingsPage} />
      <Route path="/notifications" component={NotificationsPage} />
      <Route path="/help-desk" component={HelpDeskPage} />
      <Route path="/bin" component={BinPage} />
      <Route path="/getting-started" component={GettingStartedPage} />
      <Route path="/xero-financials" component={XeroFinancialsPage} />
      <Route path="/financial-comparison" component={FinancialComparisonPage} />
      <Route path="/employees/:id" component={EmployeeDetailPage} />
      <Route path="/employees" component={EmployeesPage} />
      <Route path="/customers/:id" component={CustomerDetailPage} />
      <Route path="/my-profile" component={MyProfilePage} />
      <Route path="/time-clock" component={TimeClockPage} />
      <Route path="/timesheets" component={TimesheetsPage} />
      <Route path="/gps-tracking" component={GpsTrackingPage} />
      <Route path="/swms-signatures" component={SwmsSignaturesPage} />
      <Route path="/quote-builder/:id" component={QuoteBuilderPage} />
      <Route path="/quote-builder" component={QuoteBuilderPage} />
      <Route path="/quotes/:id" component={QuoteDetailsPage} />
      <Route path="/quotes" component={QuotesPage} />
      <Route path="/catalog-management" component={CatalogManagementPage} />
      <Route path="/builders" component={BuildersPage} />
      <Route path="/takeoffs/:id" component={TakeoffDetailsPage} />
      <Route path="/takeoffs" component={TakeoffsPage} />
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
      <Route path="/import-review" component={ImportReviewPage} />
      <Route path="/materials" component={MaterialsCatalogPage} />
      <Route path="/quoting-parameters" component={QuotingParametersPage} />
        <Route path="/quote-catalog" component={QuoteCatalogPage} />
        <Route path="/client-portal" component={ClientPortalPage} />
        <Route path="/vendor-portal" component={VendorPortalPage} />
        
        {/* Core system routes (parallel system) */}
        <Route path="/core/dashboard" component={CoreDashboard} />
        <Route path="/core/employees" component={CoreEmployees} />
        <Route path="/core/time-clock" component={CoreTimeClock} />
        <Route path="/core/receipts" component={CoreReceipts} />
        <Route path="/core/settings" component={CoreSettings} />
        
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

interface MobileNavItem {
  title: string;
  url: string;
  icon: ComponentType<{ className?: string }>;
  roles?: string[];
}

const mobileNavItems: MobileNavItem[] = [
  { title: "Home", url: "/", icon: Home },
  { title: "Messages", url: "/messages", icon: MessageSquare },
  { title: "Schedule", url: "/schedule", icon: Calendar },
  { title: "Financial", url: "/financial", icon: DollarSign, roles: ["project_manager", "admin", "director"] },
  { title: "Jobs", url: "/jobs", icon: Briefcase },
  { title: "Documents", url: "/documents", icon: FileText, roles: ["project_manager", "admin", "director"] },
  { title: "Vendors", url: "/vendors", icon: Truck, roles: ["project_manager", "admin", "director"] },
  { title: "Files", url: "/files", icon: FolderOpen },
  { title: "Reports", url: "/reports", icon: BarChart3, roles: ["project_manager", "admin", "director"] },
  { title: "Costing", url: "/costing", icon: Calculator, roles: ["admin", "director"] },
  { title: "Settings", url: "/settings", icon: SettingsIcon },
];

function MobileSidebarMenu({ onClose }: { onClose: () => void }) {
  const [location] = useLocation();
  const { viewAsRole } = useViewAsRole();
  
  const companyBranding = queryClient.getQueryData<{ companyName?: string; tradingName?: string; logoUrl?: string }>(["/api/company-branding"]);
  
  const filterByRole = <T extends { roles?: string[] }>(items: T[]): T[] => {
    return items.filter(item => {
      if (!item.roles) return true;
      return item.roles.includes(viewAsRole);
    });
  };

  const isNavItemActive = (url: string) => {
    if (url === "/") return location === "/";
    return location === url || location.startsWith(url + "/");
  };

  return (
    <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground">
      <div className="px-4 py-4 border-b border-sidebar-border/50">
        <Link href="/" onClick={onClose}>
          <img 
            src={companyBranding?.logoUrl || crewIqLogo} 
            alt={companyBranding?.companyName || "CrewIQ - Smart Construction. Powered by AI."} 
            className="h-10 w-auto" 
          />
        </Link>
        {companyBranding?.companyName && companyBranding.companyName !== "Company Name" && (
          <p className="mt-2 text-sm font-semibold text-sidebar-foreground truncate" data-testid="text-company-name-mobile">
            {companyBranding.companyName}
          </p>
        )}
      </div>
      
      <nav className="flex-1 py-2 overflow-y-auto">
        <div className="space-y-0.5">
          {filterByRole(mobileNavItems).map((item) => {
            const isActive = isNavItemActive(item.url);
            const IconComponent = item.icon;
            
            return (
              <Link
                key={item.title}
                href={item.url}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 px-5 py-2.5 text-sm transition-colors relative",
                  "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/70",
                  isActive && "text-sidebar-foreground bg-sidebar-accent/50 font-medium"
                )}
                data-testid={`mobile-menu-${item.title.toLowerCase()}`}
              >
                {isActive && (
                  <div className="absolute left-0 top-1 bottom-1 w-0.5 bg-primary rounded-r" />
                )}
                <IconComponent className={cn(
                  "h-4 w-4 shrink-0 transition-colors",
                  isActive ? "text-primary" : "text-sidebar-foreground/50"
                )} />
                <span>{item.title}</span>
              </Link>
            );
          })}
        </div>
      </nav>
      
      <div className="border-t border-sidebar-border py-2 mt-auto">
        <Link
          href="/chat"
          onClick={onClose}
          className="flex items-center gap-3 px-5 py-2 text-sm text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
          data-testid="mobile-menu-help"
        >
          <HelpCircle className="h-4 w-4 shrink-0" />
          <span>Help Desk</span>
        </Link>
        <a
          href="/api/logout"
          className="flex items-center gap-3 px-5 py-2 text-sm text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent transition-colors"
          data-testid="mobile-menu-logout"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Log Out</span>
        </a>
      </div>
    </div>
  );
}

function CoreRouter() {
  return (
    <Suspense fallback={<PageLoadingFallback />}>
      <Switch>
        <Route path="/core/dashboard" component={CoreDashboard} />
        <Route path="/core/employees" component={CoreEmployees} />
        <Route path="/core/time-clock" component={CoreTimeClock} />
        <Route path="/core/receipts" component={CoreReceipts} />
        <Route path="/core/settings" component={CoreSettings} />
        <Route path="/core">
          {() => {
            window.location.href = "/core/dashboard";
            return <PageLoadingFallback />;
          }}
        </Route>
      </Switch>
    </Suspense>
  );
}

function AuthenticatedApp() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user } = useAuth();
  const { viewAsRole } = useViewAsRole();
  const [location] = useLocation();
  const currentRole = (viewAsRole || user?.role || "field_worker") as AppRole;
  const canAccessFinancial = FINANCIAL_ROLES.includes(currentRole);
  const sidebarStyle = {
    "--sidebar-width": "14rem",
    "--sidebar-width-icon": "3rem",
  };

  const isCoreRoute = location.startsWith("/core");

  if (isCoreRoute) {
    return (
      <CoreLayout>
        <CoreRouter />
      </CoreLayout>
    );
  }

  return (
    <SidebarProvider style={sidebarStyle as React.CSSProperties}>
      <div className="flex h-screen w-full overflow-x-hidden">
        <div className="hidden md:block">
          <AppSidebar />
        </div>
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <header className="flex h-14 items-center justify-between gap-2 border-b border-border/50 px-3 md:px-4 bg-sidebar sticky top-0 z-[100] md:hidden" style={{ paddingTop: 'env(safe-area-inset-top, 0px)', height: 'calc(3.5rem + env(safe-area-inset-top, 0px))' }}>
            <div className="flex items-center gap-2 md:gap-3">
              <img src={crewIqLogo} alt="CrewIQ" className="h-8 w-auto" />
            </div>
            <div className="flex items-center gap-1 md:gap-1">
              <MobileQuickActionToolbar />
              <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
                <SheetTrigger asChild>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="md:hidden h-10 w-10 text-foreground/80 hover:text-foreground hover:bg-muted transition-colors"
                    data-testid="mobile-quick-menu"
                  >
                    <Menu className="h-5 w-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="right" className="w-72 p-0 border-l border-border bg-sidebar">
                  <MobileSidebarMenu onClose={() => setMobileMenuOpen(false)} />
                </SheetContent>
              </Sheet>
            </div>
          </header>
          {/* Desktop Header (MD and up) */}
          <header className="hidden md:flex h-12 items-center justify-between gap-2 border-b border-border px-4 bg-card">
            <div className="flex items-center gap-3">
              <SidebarTrigger data-testid="button-sidebar-toggle" className="h-8 w-8 text-foreground/70 hover:text-foreground transition-colors" />
            </div>
            <div className="flex items-center gap-1.5">
              <OfflineIndicator compact />
              {canAccessFinancial && (
                <Button 
                  size="icon" 
                  variant="ghost"
                  asChild
                  className="text-foreground/70 hover:text-foreground hover:bg-muted/50"
                  data-testid="desktop-quick-receipts"
                >
                  <Link href="/financial/receipts">
                    <Receipt className="h-4 w-4" />
                  </Link>
                </Button>
              )}
              <Button 
                size="icon" 
                variant="ghost"
                asChild
                className="text-foreground/70 hover:text-foreground hover:bg-muted/50"
                data-testid="desktop-quick-clock"
              >
                <Link href="/time-clock">
                  <Clock className="h-4 w-4" />
                </Link>
              </Button>
              <InstallAppButton />
              <FocusModeToggle />
              <ThemeToggle />
            </div>
          </header>
          <main className="flex-1 overflow-y-auto bg-background pb-28 md:pb-0">
            <PageTransition>
              <Router />
            </PageTransition>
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
  const [isPending, startTransitionLocal] = useTransition();
  const [prevUser, setPrevUser] = useState(user);

  // Track auth state changes and transition smoothly
  useEffect(() => {
    if (user !== prevUser) {
      startTransitionLocal(() => {
        setPrevUser(user);
      });
    }
  }, [user, prevUser]);

  // Use useEffect for redirects to avoid synchronous state updates during render
  useEffect(() => {
    const publicAuthPaths = ["/login", "/landing", "/register", "/forgot-password"];
    const isPublicAuthPath = publicAuthPaths.includes(location) || location.startsWith("/reset-password");
    if (!isLoading && user && isPublicAuthPath) {
      startTransitionLocal(() => {
        setLocation("/");
      });
    }
  }, [user, isLoading, location, setLocation]);

  // Show loading during auth state transitions or initial load
  if (isLoading || isPending) {
    return <LoadingScreen />;
  }

  // Redirect authenticated users away from public auth pages - show loading while redirect happens
  if (user && (location === "/login" || location === "/landing" || location === "/register" || location === "/forgot-password" || location.startsWith("/reset-password"))) {
    return <LoadingScreen />;
  }

  // Handle login page for unauthenticated users
  if (!user && location === "/login") {
    return <LoginPage />;
  }

  // Handle register page for unauthenticated users
  if (!user && location === "/register") {
    return <RegisterPage />;
  }

  // Handle forgot password page for unauthenticated users
  if (!user && location === "/forgot-password") {
    return <ForgotPasswordPage />;
  }

  // Handle reset password page for unauthenticated users
  if (!user && location.startsWith("/reset-password")) {
    return <ResetPasswordPage />;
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
      <ThemeProvider defaultTheme="dark" storageKey="crewiq-ui-theme">
        <TooltipProvider>
          <FocusModeProvider>
            <ViewAsRoleProvider>
              <RealtimeProvider>
                <AppContent />
              </RealtimeProvider>
            </ViewAsRoleProvider>
          </FocusModeProvider>
          <Toaster />
          <VersionChecker />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
