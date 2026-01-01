import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "CrewIQ - Smart Construction Platform",
  description: "AI-powered construction management platform for invoices, time tracking, and project management",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
