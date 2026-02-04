import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { realtimeClient } from "@/hooks/use-realtime";
import { queryClient } from "@/lib/queryClient";

interface RealtimeContextValue {
  connected: boolean;
  authenticated: boolean;
  subscribe: (channel: string) => void;
  unsubscribe: (channel: string) => void;
}

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    realtimeClient.connect();

    const unsubscribe = realtimeClient.onConnectionChange((state) => {
      setConnected(state.connected);
      setAuthenticated(state.authenticated);
    });

    const handleTimeEntry = (event: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/timesheets/live"] });
      queryClient.invalidateQueries({ queryKey: ["/api/time-entries"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
      
      // When time entries change, also refresh labor actuals for the affected job
      const jobId = event.data?.timeEntry?.jobId || event.data?.jobId;
      if (jobId) {
        // Invalidate job-specific time entries query
        queryClient.invalidateQueries({ queryKey: ["/api/time-entries", jobId] });
        queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "labor-actuals"] });
      }
      
      // Invalidate ALL time entries queries (handles any query pattern)
      queryClient.invalidateQueries({ predicate: (query) => 
        Array.isArray(query.queryKey) && query.queryKey[0] === "/api/time-entries"
      });
      
      // Also invalidate all labor-actuals queries since we may not always have jobId
      queryClient.invalidateQueries({ predicate: (query) => 
        Array.isArray(query.queryKey) && query.queryKey.includes("labor-actuals")
      });
    };

    const handleJob = () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["/api/local-jobs"] });
    };

    const handleInvoice = () => {
      queryClient.invalidateQueries({ queryKey: ["/api/invoices"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
    };

    const handleVendorBill = () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vendor-bills"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
    };

    const handleBudget = (event: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/budgets"] });
      if (event.data?.jobId) {
        queryClient.invalidateQueries({ queryKey: ["/api/jobs", event.data.jobId, "labor-actuals"] });
      }
    };

    const handleDashboardRefresh = () => {
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard"] });
    };

    realtimeClient.on("timeEntry", handleTimeEntry);
    realtimeClient.on("job", handleJob);
    realtimeClient.on("invoice", handleInvoice);
    realtimeClient.on("vendorBill", handleVendorBill);
    realtimeClient.on("budget", handleBudget);
    realtimeClient.on("dashboardRefresh", handleDashboardRefresh);

    return () => {
      unsubscribe();
      realtimeClient.off("timeEntry", handleTimeEntry);
      realtimeClient.off("job", handleJob);
      realtimeClient.off("invoice", handleInvoice);
      realtimeClient.off("vendorBill", handleVendorBill);
      realtimeClient.off("budget", handleBudget);
      realtimeClient.off("dashboardRefresh", handleDashboardRefresh);
    };
  }, []);

  return (
    <RealtimeContext.Provider
      value={{
        connected,
        authenticated,
        subscribe: realtimeClient.subscribe.bind(realtimeClient),
        unsubscribe: realtimeClient.unsubscribe.bind(realtimeClient),
      }}
    >
      {children}
    </RealtimeContext.Provider>
  );
}

export function useRealtimeContext() {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error("useRealtimeContext must be used within RealtimeProvider");
  }
  return context;
}
