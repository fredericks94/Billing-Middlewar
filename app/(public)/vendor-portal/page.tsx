import * as React from "react";
import Link from "next/link";
import { Building2, ArrowLeft, Briefcase, FileText, Upload, CreditCard, ShieldCheck, Truck } from "lucide-react";

export const metadata = {
  title: "Vendor Portal - CrewIQ",
  description: "Manage your work orders, submit bills, and track payments with CrewIQ Vendor Portal.",
};

const features = [
  {
    icon: Briefcase,
    title: "Assigned Jobs",
    description: "View jobs you have been granted access to work on.",
  },
  {
    icon: Truck,
    title: "Work Orders",
    description: "View and accept work orders assigned to you.",
  },
  {
    icon: FileText,
    title: "Purchase Orders",
    description: "Acknowledge and track purchase orders for materials.",
  },
  {
    icon: Upload,
    title: "Submit Bills",
    description: "Submit bills for completed work with cost allocation mapping.",
  },
  {
    icon: ShieldCheck,
    title: "Compliance Documents",
    description: "Upload and manage insurance, licenses, and certifications.",
  },
  {
    icon: CreditCard,
    title: "Payment Tracking",
    description: "View payment status and download remittance advices.",
  },
];

export default function VendorPortalPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-800">
      <header className="border-b border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-4">
              <Link href="/" className="flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                <ArrowLeft className="w-4 h-4" />
                <span>Back</span>
              </Link>
              <div className="h-6 w-px bg-slate-300 dark:bg-slate-600" />
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-white" />
                </div>
                <span className="text-lg font-semibold text-slate-900 dark:text-white">Vendor Portal</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-12">
          <h1 className="text-3xl md:text-4xl font-bold text-slate-900 dark:text-white mb-4">
            Welcome to CrewIQ Vendor Portal
          </h1>
          <p className="text-lg text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
            Manage your work orders, purchase orders, submit bills, and track payments all in one place.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-12">
          {features.map((feature, index) => (
            <div
              key={index}
              className="p-6 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-sm"
            >
              <div className="w-12 h-12 bg-orange-100 dark:bg-orange-900/30 rounded-lg flex items-center justify-center mb-4">
                <feature.icon className="w-6 h-6 text-orange-600 dark:text-orange-400" />
              </div>
              <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">{feature.title}</h3>
              <p className="text-slate-600 dark:text-slate-400">{feature.description}</p>
            </div>
          ))}
        </div>

        <div className="bg-orange-50 dark:bg-orange-900/20 rounded-xl p-8 text-center border border-orange-100 dark:border-orange-800">
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-2">
            Access Your Vendor Account
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mb-6">
            Authentication is currently disabled for development. Click below to access the full vendor portal.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 px-6 py-3 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors font-medium"
          >
            Go to Dashboard
          </Link>
        </div>
      </main>
    </div>
  );
}
