"use client";

import dynamic from "next/dynamic";

const LegacyApp = dynamic(() => import("@/App"), { 
  ssr: false,
  loading: () => (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="text-muted-foreground">Loading...</div>
    </div>
  ),
});

export default function DashboardPage() {
  return <LegacyApp />;
}
