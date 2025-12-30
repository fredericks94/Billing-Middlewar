import { 
  LayoutDashboard, 
  ScrollText, 
  Settings, 
  MessageSquare, 
  Mail,
  Briefcase,
  Shield,
  Receipt,
  FileText,
  Users,
  Upload,
  BarChart3,
  CalendarClock,
  ShieldCheck,
  Bell,
  ArrowLeftRight,
  User,
  HelpCircle,
  ChevronLeft,
  Truck,
  Clock,
  Trash2,
  Rocket
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { SiXero } from "react-icons/si";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import { BridgeLogo } from "@/components/bridge-logo";
import type { ComponentType } from "react";

interface NavItem {
  title: string;
  url: string;
  icon: ComponentType<{ className?: string }>;
}

const mainNavItems: NavItem[] = [
  { title: "Getting Started", url: "/getting-started", icon: Rocket },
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
  { title: "JobTread Sync", url: "/jobtread", icon: Clock },
  { title: "Bin", url: "/bin", icon: Trash2 },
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
  { title: "Help Desk", url: "/chat", icon: HelpCircle },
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
          <div className="absolute left-0 top-1 bottom-1 w-0.5 bg-primary rounded-r" />
        )}
        <SidebarMenuButton
          asChild
          isActive={active}
          className={cn(
            "w-full justify-start gap-3 pl-5 pr-4 py-2 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none transition-colors",
            active && "text-sidebar-foreground bg-sidebar-accent"
          )}
          data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
        >
          <Link href={item.url}>
            <IconComponent className="h-4 w-4 shrink-0" />
            <span className="text-sm font-normal">{item.title}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar className="border-r-0 bg-sidebar">
      <SidebarHeader className="px-4 py-6 border-b border-sidebar-border bg-gradient-to-b from-sidebar-accent/30 to-transparent">
        <Link href="/" className="flex items-center">
          <BridgeLogo className="h-20 w-auto" />
        </Link>
      </SidebarHeader>
      
      <SidebarContent className="py-1">
        <SidebarGroup className="py-0">
          <SidebarGroupContent>
            <SidebarMenu className="gap-0">
              {mainNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <div className="mx-4 my-2 border-t border-sidebar-border" />
        
        <SidebarGroup className="py-0">
          <div className="px-5 py-2 text-[10px] font-medium text-sidebar-foreground/40 uppercase tracking-wider">
            Finance
          </div>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0">
              {financeNavItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      
      <SidebarFooter className="border-t border-sidebar-border py-1 mt-auto">
        <SidebarMenu className="gap-0">
          {footerItems.map((item) => {
            const IconComponent = item.icon;
            const isProfileItem = item.title === "Profile";
            
            return (
              <SidebarMenuItem key={item.title}>
                <SidebarMenuButton
                  asChild
                  className="w-full justify-start gap-3 pl-5 pr-4 py-2 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none transition-colors"
                  data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
                >
                  <Link href={item.url}>
                    {isProfileItem ? (
                      <div className="flex h-4 w-4 items-center justify-center rounded bg-primary text-[9px] font-bold text-primary-foreground">
                        DP
                      </div>
                    ) : (
                      <IconComponent className="h-4 w-4 shrink-0" />
                    )}
                    <span className="text-sm font-normal">{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            );
          })}
          <SidebarMenuItem>
            <SidebarMenuButton
              onClick={toggleSidebar}
              className="w-full justify-start gap-3 pl-5 pr-4 py-2 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none transition-colors"
              data-testid="nav-collapse"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" />
              <span className="text-sm font-normal">Collapse</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
