import * as React from "react";
import Link from "next/link";
import { ArrowRight, FileText, Clock, Briefcase, Shield, Users, Building2, DollarSign, BarChart3 } from "lucide-react";

export const metadata = {
  title: "CrewIQ - Smart Construction Platform | AI-Powered Management",
  description: "Transform your construction operations with CrewIQ. AI-powered invoice processing, GPS time tracking, job budgeting, and comprehensive project management for construction companies.",
};

const features = [
  {
    icon: FileText,
    title: "AI Invoice Processing",
    description: "Automated data extraction from vendor invoices with intelligent job matching and approval workflows.",
  },
  {
    icon: Clock,
    title: "GPS Time Tracking",
    description: "Mobile-optimized time clock with geofencing, travel time calculation, and weekly compliance tracking.",
  },
  {
    icon: Briefcase,
    title: "Job Management",
    description: "Complete project oversight with digital takeoffs, AI scope generation, and activity timelines.",
  },
  {
    icon: Shield,
    title: "Financial Governance",
    description: "Budget locking, cost allocation gates, and change order workflows ensure financial control.",
  },
  {
    icon: Users,
    title: "Client Portal",
    description: "Give clients visibility into project milestones and the ability to approve change orders.",
  },
  {
    icon: Building2,
    title: "Vendor Portal",
    description: "Vendors can view assigned jobs, submit bills, and upload compliance documents.",
  },
  {
    icon: DollarSign,
    title: "Integrated Accounting",
    description: "Seamless sync with Xero and JobTread for end-to-end financial management.",
  },
  {
    icon: BarChart3,
    title: "Role-Based Dashboards",
    description: "Specialized views for Directors, Admins, Project Managers, and Field Workers.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-800 to-slate-900">
      <nav className="fixed top-0 left-0 right-0 z-50 bg-slate-900/80 backdrop-blur-md border-b border-slate-700/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold text-white">CrewIQ</span>
            </div>
            <div className="hidden md:flex items-center gap-6">
              <Link href="#features" className="text-slate-300 hover:text-white transition-colors">
                Features
              </Link>
              <Link href="/client-portal" className="text-slate-300 hover:text-white transition-colors">
                Client Portal
              </Link>
              <Link href="/vendor-portal" className="text-slate-300 hover:text-white transition-colors">
                Vendor Portal
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors"
              >
                Dashboard
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <section className="relative min-h-screen flex items-center justify-center pt-16">
        <div className="absolute inset-0 bg-gradient-to-br from-emerald-600/10 via-transparent to-blue-600/10" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center py-20">
          <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold mb-6 text-white leading-tight">
            Smart Construction.
            <br />
            <span className="text-emerald-400">Powered by AI.</span>
          </h1>
          <p className="text-lg sm:text-xl md:text-2xl text-slate-300 mb-10 max-w-3xl mx-auto leading-relaxed">
            CrewIQ automates construction management with AI-powered invoice processing, 
            GPS time tracking, job budgeting, and comprehensive project oversight.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/dashboard"
              className="inline-flex items-center justify-center gap-2 px-8 py-4 text-lg font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
            >
              Get Started
              <ArrowRight className="w-5 h-5" />
            </Link>
            <Link
              href="#features"
              className="inline-flex items-center justify-center px-8 py-4 text-lg font-semibold rounded-lg border border-slate-600 text-white hover:bg-slate-800 transition-colors"
            >
              Learn More
            </Link>
          </div>
        </div>
      </section>

      <section id="features" className="py-24 bg-slate-800/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Everything You Need to Run Construction Operations
            </h2>
            <p className="text-lg text-slate-400 max-w-2xl mx-auto">
              From invoice processing to project management, CrewIQ provides a complete 
              operating system for modern construction companies.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature, index) => (
              <div
                key={index}
                className="p-6 rounded-xl bg-slate-900/50 border border-slate-700/50 hover:border-emerald-600/50 transition-colors"
              >
                <div className="w-12 h-12 bg-emerald-600/20 rounded-lg flex items-center justify-center mb-4">
                  <feature.icon className="w-6 h-6 text-emerald-400" />
                </div>
                <h3 className="text-lg font-semibold text-white mb-2">{feature.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-gradient-to-r from-emerald-600 to-emerald-700 rounded-2xl p-8 md:p-12 text-center">
            <h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
              Ready to Transform Your Operations?
            </h2>
            <p className="text-lg text-emerald-100 mb-8 max-w-2xl mx-auto">
              Join construction companies using CrewIQ to streamline their operations, 
              reduce administrative overhead, and improve project outcomes.
            </p>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 px-8 py-4 text-lg font-semibold rounded-lg bg-white text-emerald-700 hover:bg-emerald-50 transition-colors"
            >
              Start Using CrewIQ
              <ArrowRight className="w-5 h-5" />
            </Link>
          </div>
        </div>
      </section>

      <footer className="py-12 border-t border-slate-700/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-emerald-600 rounded-lg flex items-center justify-center">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <span className="text-lg font-bold text-white">CrewIQ</span>
            </div>
            <div className="flex items-center gap-6">
              <Link href="/client-portal" className="text-slate-400 hover:text-white transition-colors">
                Client Portal
              </Link>
              <Link href="/vendor-portal" className="text-slate-400 hover:text-white transition-colors">
                Vendor Portal
              </Link>
              <Link href="/dashboard" className="text-slate-400 hover:text-white transition-colors">
                Dashboard
              </Link>
            </div>
            <p className="text-slate-500 text-sm">
              Smart Construction Management Platform
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
