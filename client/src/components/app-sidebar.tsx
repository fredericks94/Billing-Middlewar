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
  Store,
  LogOut,
  ChevronLeft,
  Calendar,
  Clock,
  FileStack,
  BookOpen,
  Truck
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
import type { ComponentType } from "react";

interface NavItem {
  title: string;
  url: string;
  icon: ComponentType<{ className?: string }>;
}

const navItems: NavItem[] = [
  { title: "Home", url: "/", icon: LayoutDashboard },
  { title: "Messages", url: "/chat", icon: MessageSquare },
  { title: "Schedule", url: "/schedule", icon: Calendar },
  { title: "To-Dos", url: "/todos", icon: Clock },
  { title: "Time", url: "/time", icon: Clock },
  { title: "Jobs", url: "/jobs", icon: Briefcase },
  { title: "Daily Logs", url: "/daily-logs", icon: ScrollText },
  { title: "Documents", url: "/review", icon: FileStack },
  { title: "Catalog", url: "/catalog", icon: BookOpen },
  { title: "Customers", url: "/customers", icon: Users },
  { title: "Vendors", url: "/vendor-aliases", icon: Truck },
  { title: "Files", url: "/files", icon: FileText },
  { title: "Reports", url: "/reports", icon: BarChart3 },
  { title: "Settings", url: "/settings", icon: Settings },
];

const footerItems: NavItem[] = [
  { title: "Profile", url: "/profile", icon: User },
  { title: "Help Desk", url: "/help", icon: HelpCircle },
  { title: "Marketplace", url: "/marketplace", icon: Store },
  { title: "Sign Out", url: "/signout", icon: LogOut },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { toggleSidebar } = useSidebar();

  const renderNavItem = (item: NavItem) => {
    const isActive = location === item.url || 
      (item.url === "/review" && location.startsWith("/review")) ||
      (item.url === "/" && location === "/");
    const IconComponent = item.icon;
    
    return (
      <SidebarMenuItem key={item.title} className="relative">
        {isActive && (
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-r" />
        )}
        <SidebarMenuButton
          asChild
          isActive={isActive}
          className={cn(
            "w-full justify-start gap-3 px-4 py-2.5 text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none",
            isActive && "text-sidebar-foreground bg-sidebar-accent"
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

  const renderFooterItem = (item: NavItem) => {
    const IconComponent = item.icon;
    const isProfile = item.title === "Profile";
    
    return (
      <SidebarMenuItem key={item.title}>
        <SidebarMenuButton
          asChild
          className="w-full justify-start gap-3 px-4 py-2.5 text-sidebar-foreground/80 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none"
          data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
        >
          <Link href={item.url}>
            {isProfile ? (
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
  };

  return (
    <Sidebar className="border-r-0">
      <SidebarHeader className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center">
            <Building2 className="h-6 w-6 text-primary" />
          </div>
          <span className="text-lg font-bold text-sidebar-foreground tracking-tight">JOBTREAD</span>
        </div>
      </SidebarHeader>
      
      <SidebarContent className="py-2">
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map(renderNavItem)}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      
      <SidebarFooter className="border-t border-sidebar-border py-2">
        <SidebarMenu>
          {footerItems.map(renderFooterItem)}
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
