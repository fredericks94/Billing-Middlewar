"use client";

import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SidebarProvider } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { ThemeProvider } from "@/components/theme-provider";
import { ViewAsRoleProvider } from "@/contexts/ViewAsRoleContext";
import { AppSidebar } from "@/components/app-sidebar";
import { SidebarTrigger } from "@/components/ui/sidebar";
import ThemeToggle from "@/components/theme-toggle";
import { Switch, Route } from "wouter";
import Dashboard from "@/pages/dashboard";
import InvoicesPage from "@/pages/invoices";
import ReviewPage from "@/pages/review";
import SettingsPage from "@/pages/settings";
import ApprovalRulesPage from "@/pages/approval-rules";
import UsersPage from "@/pages/users";
import AuditLogPage from "@/pages/audit-log";
import XeroSettingsPage from "@/pages/xero-settings";
import JobTreadSettingsPage from "@/pages/jobtread-settings";
import VendorsPage from "@/pages/vendors";
import ReportsPage from "@/pages/reports";
import JobsPage from "@/pages/jobs";
import JobDetailsPage from "@/pages/job-details";
import EmployeesPage from "@/pages/employees";
import TimeClockPage from "@/pages/time-clock";
import TimesheetsPage from "@/pages/timesheets";
import TakeoffsPage from "@/pages/takeoffs";
import TakeoffEditorPage from "@/pages/takeoff-editor";
import TravelPage from "@/pages/travel";
import QuotesPage from "@/pages/quotes";
import QuoteDetailsPage from "@/pages/quote-details";
import JobOrdersPage from "@/pages/job-orders";
import PurchaseOrdersPage from "@/pages/purchase-orders";
import ScopesPage from "@/pages/scopes";
import BusinessCostingPage from "@/pages/business-costing";
import SwmsTemplatesPage from "@/pages/swms-templates";
import MaterialsCatalogPage from "@/pages/materials-catalog";
import ScopeBuilderPage from "@/pages/scope-builder";
import QuotingParametersPage from "@/pages/quoting-parameters";
import TaskTemplatesPage from "@/pages/task-templates";
import ClientPortalPage from "@/pages/client-portal";
import VendorPortalPage from "@/pages/vendor-portal";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: async ({ queryKey }) => {
        const res = await fetch(queryKey[0] as string, {
          credentials: "include",
        });

        if (!res.ok) {
          if (res.status >= 500) {
            throw new Error(`${res.status}: ${res.statusText}`);
          }
          throw new Error(`${res.status}: ${await res.text()}`);
        }

        return res.json();
      },
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});

function DashboardRouter() {
  return (
    <Switch>
      <Route path="/dashboard" component={Dashboard} />
      <Route path="/invoices" component={InvoicesPage} />
      <Route path="/invoices/:id" component={ReviewPage} />
      <Route path="/review/:id" component={ReviewPage} />
      <Route path="/settings" component={SettingsPage} />
      <Route path="/approval-rules" component={ApprovalRulesPage} />
      <Route path="/users" component={UsersPage} />
      <Route path="/audit-log" component={AuditLogPage} />
      <Route path="/xero-settings" component={XeroSettingsPage} />
      <Route path="/jobtread-settings" component={JobTreadSettingsPage} />
      <Route path="/vendors" component={VendorsPage} />
      <Route path="/reports" component={ReportsPage} />
      <Route path="/jobs" component={JobsPage} />
      <Route path="/jobs/:id" component={JobDetailsPage} />
      <Route path="/employees" component={EmployeesPage} />
      <Route path="/time-clock" component={TimeClockPage} />
      <Route path="/timesheets" component={TimesheetsPage} />
      <Route path="/takeoffs" component={TakeoffsPage} />
      <Route path="/takeoffs/:id" component={TakeoffEditorPage} />
      <Route path="/travel" component={TravelPage} />
      <Route path="/quotes" component={QuotesPage} />
      <Route path="/quotes/:id" component={QuoteDetailsPage} />
      <Route path="/job-orders" component={JobOrdersPage} />
      <Route path="/purchase-orders" component={PurchaseOrdersPage} />
      <Route path="/scopes" component={ScopesPage} />
      <Route path="/business-costing" component={BusinessCostingPage} />
      <Route path="/swms-templates" component={SwmsTemplatesPage} />
      <Route path="/materials-catalog" component={MaterialsCatalogPage} />
      <Route path="/scope-builder" component={ScopeBuilderPage} />
      <Route path="/quoting-parameters" component={QuotingParametersPage} />
      <Route path="/task-templates" component={TaskTemplatesPage} />
      <Route path="/client-portal" component={ClientPortalPage} />
      <Route path="/vendor-portal" component={VendorPortalPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

export default function DashboardPage() {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-muted-foreground">Loading...</div>
      </div>
    );
  }

  const sidebarStyle = {
    "--sidebar-width": "16rem",
    "--sidebar-width-icon": "3rem",
  };

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="dark" storageKey="crewiq-theme">
        <TooltipProvider>
          <ViewAsRoleProvider>
            <SidebarProvider style={sidebarStyle as React.CSSProperties}>
              <div className="flex h-screen w-full">
                <AppSidebar />
                <div className="flex flex-col flex-1 overflow-hidden">
                  <header className="flex items-center justify-between gap-2 px-4 py-2 border-b h-12 flex-shrink-0 sticky top-0 z-50 bg-background">
                    <SidebarTrigger data-testid="button-sidebar-toggle" />
                    <ThemeToggle />
                  </header>
                  <main className="flex-1 overflow-auto">
                    <DashboardRouter />
                  </main>
                </div>
              </div>
            </SidebarProvider>
            <Toaster />
          </ViewAsRoleProvider>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
