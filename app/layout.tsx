import * as React from "react";
import type { Metadata } from "next";
import "../client/src/index.css";

export const metadata: Metadata = {
  title: "CrewIQ - Smart Construction Platform",
  description: "AI-powered construction management with automated invoice processing, GPS time tracking, job budgeting, and project management.",
  keywords: "construction management, AI invoice processing, GPS time tracking, job management, project budgeting",
  openGraph: {
    title: "CrewIQ - Smart Construction Platform",
    description: "AI-powered construction management with automated invoice processing, GPS time tracking, and project management.",
    type: "website",
    siteName: "CrewIQ",
  },
  twitter: {
    card: "summary_large_image",
    title: "CrewIQ - Smart Construction Platform",
    description: "AI-powered construction management with automated invoice processing, GPS time tracking, and project management.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
      </head>
      <body className="min-h-screen bg-background font-sans antialiased">
        {children}
      </body>
    </html>
  );
}
