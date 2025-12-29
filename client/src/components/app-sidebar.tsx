import { 
  LayoutDashboard, 
  ScrollText, 
  Settings, 
  MessageSquare, 
  Building2, 
  Mail,
  Briefcase,
  Shield,
  Receipt,
  FileText,
  Users,
  Upload,
  BarChart3,
  CalendarClock,
  Tags,
  ShieldCheck,
  Bell,
  ArrowLeftRight
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { SiXero } from "react-icons/si";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
} from "@/components/ui/sidebar";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { ComponentType } from "react";

interface NavItem {
  title: string;
  url: string;
  icon: ComponentType<{ className?: string }>;
  badge?: string;
}

const mainNavItems: NavItem[] = [
  {
    title: "Dashboard",
    url: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Jobs",
    url: "/jobs",
    icon: Briefcase,
    badge: "Soon",
  },
];

const financeNavItems: NavItem[] = [
  {
    title: "Vendor Bills",
    url: "/review",
    icon: Receipt,
  },
  {
    title: "Invoice Aging",
    url: "/invoice-aging",
    icon: CalendarClock,
  },
  {
    title: "Upload Invoice",
    url: "/upload-invoice",
    icon: Upload,
  },
  {
    title: "Reports",
    url: "/reports",
    icon: BarChart3,
  },
  {
    title: "Customer Invoices",
    url: "/customer-invoices",
    icon: FileText,
    badge: "New",
  },
  {
    title: "Email Inbox",
    url: "/inbox",
    icon: Mail,
  },
  {
    title: "JobTread Sync",
    url: "/jobtread",
    icon: Briefcase,
  },
  {
    title: "Xero Sync",
    url: "/xero",
    icon: SiXero,
  },
];

const safetyNavItems: NavItem[] = [
  {
    title: "Safety Documents",
    url: "/safety",
    icon: Shield,
    badge: "Soon",
  },
];

const toolsNavItems: NavItem[] = [
  {
    title: "AI Assistant",
    url: "/chat",
    icon: MessageSquare,
  },
  {
    title: "Audit Log",
    url: "/audit",
    icon: ScrollText,
  },
];

const settingsNavItems: NavItem[] = [
  {
    title: "User Management",
    url: "/user-management",
    icon: Users,
  },
  {
    title: "Approval Settings",
    url: "/approval-settings",
    icon: ShieldCheck,
  },
  {
    title: "Notifications",
    url: "/notification-settings",
    icon: Bell,
  },
  {
    title: "Payment Sync",
    url: "/payment-sync",
    icon: ArrowLeftRight,
  },
  {
    title: "Vendor Rules",
    url: "/vendor-rules",
    icon: Shield,
  },
  {
    title: "Vendor Aliases",
    url: "/vendor-aliases",
    icon: Tags,
  },
  {
    title: "Settings",
    url: "/settings",
    icon: Settings,
  },
];

export function AppSidebar() {
  const [location] = useLocation();

  const renderNavItem = (item: NavItem) => {
    const isActive = location === item.url;
    const IconComponent = item.icon;
    
    return (
      <SidebarMenuItem key={item.title}>
        <SidebarMenuButton
          asChild
          isActive={isActive}
          data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
        >
          <Link href={item.url}>
            <IconComponent className="h-4 w-4" />
            <span className="flex-1">{item.title}</span>
            {item.badge && (
              <Badge 
                variant="secondary" 
                className={cn(
                  "text-[10px] px-1.5 py-0",
                  item.badge === "New" && "bg-primary/10 text-primary border-primary/20",
                  item.badge === "Soon" && "bg-muted text-muted-foreground"
                )}
              >
                {item.badge}
              </Badge>
            )}
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar>
      <SidebarHeader className="p-4 border-b">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#e69d00]">
            <Building2 className="h-5 w-5 text-primary-foreground" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold">DPS Plastering</span>
            <span className="text-xs text-muted-foreground">JobTread Extension</span>
          </div>
        </div>
      </SidebarHeader>
      <SidebarContent className="px-2">
        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Overview
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Finance
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {financeNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Compliance
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {safetyNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Tools
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {toolsNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Settings
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {settingsNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-4 border-t">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="h-2 w-2 rounded-full bg-green-500" />
            <span>Connected</span>
          </div>
          <Badge variant="outline" className="text-[10px]">v1.0</Badge>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
