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
  ArrowLeftRight,
  User,
  HelpCircle,
  LogOut,
  ChevronLeft,
  Truck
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
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import type { ComponentType } from "react";

interface NavItem {
  title: string;
  url: string;
  icon: ComponentType<{ className?: string }>;
}

const mainNavItems: NavItem[] = [
  { title: "Home", url: "/", icon: LayoutDashboard },
  { title: "Messages", url: "/chat", icon: MessageSquare },
  { title: "Jobs", url: "/jobs", icon: Briefcase },
  { title: "Documents", url: "/review", icon: FileText },
  { title: "Vendors", url: "/vendor-aliases", icon: Truck },
  { title: "Reports", url: "/reports", icon: BarChart3 },
  { title: "Settings", url: "/settings", icon: Settings },
];

const financeNavItems: NavItem[] = [
  { title: "Email Inbox", url: "/inbox", icon: Mail },
  { title: "Upload Invoice", url: "/upload-invoice", icon: Upload },
  { title: "Invoice Aging", url: "/invoice-aging", icon: CalendarClock },
  { title: "Customer Invoices", url: "/customer-invoices", icon: Receipt },
  { title: "JobTread Sync", url: "/jobtread", icon: Briefcase },
  { title: "Xero Sync", url: "/xero", icon: SiXero },
];

const adminNavItems: NavItem[] = [
  { title: "User Management", url: "/user-management", icon: Users },
  { title: "Approval Settings", url: "/approval-settings", icon: ShieldCheck },
  { title: "Notifications", url: "/notification-settings", icon: Bell },
  { title: "Payment Sync", url: "/payment-sync", icon: ArrowLeftRight },
  { title: "Vendor Rules", url: "/vendor-rules", icon: Shield },
  { title: "Audit Log", url: "/audit", icon: ScrollText },
];

const footerItems: NavItem[] = [
  { title: "Profile", url: "/user-management", icon: User },
  { title: "Help", url: "/chat", icon: HelpCircle },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { toggleSidebar } = useSidebar();

  const isActive = (url: string) => {
    if (url === "/") return location === "/";
    return location.startsWith(url);
  };

  const renderNavItem = (item: NavItem) => {
    const active = isActive(item.url);
    const IconComponent = item.icon;
    
    return (
      <SidebarMenuItem key={item.title} className="relative">
        {active && (
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-r" />
        )}
        <SidebarMenuButton
          asChild
          isActive={active}
          className={cn(
            "w-full justify-start gap-3 px-4 py-2.5 text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none",
            active && "text-sidebar-foreground bg-sidebar-accent"
          )}
          data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
        >
          <Link href={item.url}>
            <IconComponent className="h-5 w-5" />
            <span className="text-sm">{item.title}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar className="border-r-0">
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center">
            <Building2 className="h-6 w-6 text-primary" />
          </div>
          <span className="text-lg font-bold text-sidebar-foreground tracking-tight">JT BRIDGE</span>
        </div>
      </SidebarHeader>
      
      <SidebarContent className="py-2">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {mainNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="px-4 text-xs font-medium text-sidebar-foreground/50 uppercase tracking-wider">
            Finance
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {financeNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel className="px-4 text-xs font-medium text-sidebar-foreground/50 uppercase tracking-wider">
            Admin
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {adminNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      
      <SidebarFooter className="border-t border-sidebar-border py-2">
        <SidebarMenu>
          {footerItems.map((item) => {
            const IconComponent = item.icon;
            const isProfileItem = item.title === "Profile";
            
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  asChild
                  className="w-full justify-start gap-3 px-4 py-2.5 text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none"
                  data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <Link href={item.url}>
                    {isProfileItem ? (
                      <div className="flex h-5 w-5 items-center justify-center rounded bg-primary text-[10px] font-bold text-primary-foreground">
                        DP
                      </div>
                    ) : (
                      <IconComponent className="h-5 w-5" />
                    )}
                    <span className="text-sm">{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={toggleSidebar}
              className="w-full justify-start gap-3 px-4 py-2.5 text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none"
              data-testid="nav-collapse"
            >
              <ChevronLeft className="h-5 w-5" />
              <span className="text-sm">Collapse</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
