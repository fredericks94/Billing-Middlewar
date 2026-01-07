import type { ComponentType } from "react";
import {
  Home,
  MessageSquare,
  Calendar,
  Clock,
  ClipboardList,
  Banknote,
  DollarSign,
  Briefcase,
  FileText,
  Truck,
  FolderOpen,
  BarChart3,
  Calculator,
  Settings,
  Users,
  Shield,
  Upload,
  HelpCircle,
  Package,
  BookOpen,
  MapPin,
  FileCheck,
  Layers,
} from "lucide-react";

export type AppRole = "field_worker" | "project_manager" | "admin" | "director";

export interface NavItem {
  title: string;
  url: string;
  icon: ComponentType<{ className?: string }>;
  roles?: AppRole[];
  /** Show in the mobile bottom bar */
  mobilePrimary?: boolean;
  /** Show in the mobile “More” sheet */
  mobileMore?: boolean;
}

/**
 * Single source of truth for navigation.
 * Keeps desktop + mobile in lockstep and avoids drift.
 */
export const NAV_ITEMS: NavItem[] = [
  { title: "Home", url: "/", icon: Home, mobilePrimary: true },
  { title: "Messages", url: "/messages", icon: MessageSquare, mobilePrimary: true },
  { title: "Schedule", url: "/schedule", icon: Calendar, mobilePrimary: true },
  { title: "Jobs", url: "/jobs", icon: Briefcase, mobilePrimary: true },
  { title: "Time", url: "/time-clock", icon: Clock, mobilePrimary: true },
  { title: "Job Logs", url: "/daily-logs", icon: BookOpen, mobileMore: true },

  { title: "Timesheets", url: "/timesheets", icon: ClipboardList, roles: ["project_manager", "admin", "director"], mobileMore: true },
  { title: "GPS Tracking", url: "/gps-tracking", icon: MapPin, roles: ["project_manager", "admin", "director"], mobileMore: true },
  { title: "Payroll", url: "/payroll", icon: Banknote, roles: ["admin", "director"], mobileMore: true },
  { title: "Financial", url: "/financial", icon: DollarSign, roles: ["project_manager", "admin", "director"], mobileMore: true },
  { title: "Documents", url: "/documents", icon: FileText, roles: ["project_manager", "admin", "director"], mobileMore: true },
  { title: "Vendors", url: "/vendors", icon: Truck, roles: ["project_manager", "admin", "director"], mobileMore: true },
  { title: "Files", url: "/files", icon: FolderOpen, mobileMore: true },
  { title: "Reports", url: "/reports", icon: BarChart3, roles: ["project_manager", "admin", "director"], mobileMore: true },
  { title: "Costing", url: "/costing", icon: Calculator, roles: ["admin", "director"], mobileMore: true },
  { title: "Catalog", url: "/catalog-management", icon: Package, roles: ["admin", "director"], mobileMore: true },
  { title: "Scope Builder", url: "/scope-builder", icon: Layers, roles: ["admin", "director"], mobileMore: true },

  // Mobile-only extras (kept here so roles are consistent)
  { title: "Employees", url: "/employees", icon: Users, roles: ["project_manager", "admin", "director"], mobileMore: true },
  { title: "Safety", url: "/safety", icon: Shield, mobileMore: true },
  { title: "SWMS Signatures", url: "/swms-signatures", icon: FileCheck, roles: ["project_manager", "admin", "director"], mobileMore: true },
  { title: "Vendor Payments", url: "/vendor-payments", icon: DollarSign, roles: ["admin", "director"], mobileMore: true },
  { title: "Upload Invoice", url: "/upload-invoice", icon: Upload, roles: ["admin", "director"], mobileMore: true },

  { title: "Settings", url: "/settings", icon: Settings, roles: ["project_manager", "admin", "director"], mobileMore: true },
  { title: "Help Desk", url: "/chat", icon: HelpCircle, mobileMore: true },
];

export function filterNavByRole(items: NavItem[], role: AppRole): NavItem[] {
  return items.filter((item) => !item.roles || item.roles.includes(role));
}

export function getDesktopNav(role: AppRole): NavItem[] {
  // Desktop shows the full list (Help Desk is rendered separately in the footer).
  // We keep ordering identical to NAV_ITEMS to preserve muscle memory.
  return filterNavByRole(NAV_ITEMS.filter((i) => i.title !== "Help Desk"), role);
}

export function getMobilePrimaryNav(role: AppRole): NavItem[] {
  return filterNavByRole(NAV_ITEMS.filter((i) => i.mobilePrimary), role);
}

export function getMobileMoreNav(role: AppRole): NavItem[] {
  return filterNavByRole(NAV_ITEMS.filter((i) => i.mobileMore), role);
}

export function getMobileNav(role: AppRole): { primary: NavItem[]; more: NavItem[] } {
  return {
    primary: getMobilePrimaryNav(role),
    more: getMobileMoreNav(role),
  };
}
