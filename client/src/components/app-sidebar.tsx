import { 
  Home,
  MessageSquare, 
  Calendar,
  DollarSign,
  Briefcase,
  FileText,
  Truck,
  FolderOpen,
  BarChart3,
  Calculator,
  Settings,
  LogOut,
  Eye,
  HelpCircle,
  ChevronLeft
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useViewAsRole, type UserRole } from "@/contexts/view-as-role-context";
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
import crewIqLogo from "@assets/e95ed742-c511-482f-bd02-8218fd103ecc_1767152987539.png";
import type { ComponentType } from "react";

interface NavItem {
  title: string;
  url: string;
  icon: ComponentType<{ className?: string }>;
  roles?: string[];
}

const navItems: NavItem[] = [
  { title: "Home", url: "/", icon: Home },
  { title: "Messages", url: "/messages", icon: MessageSquare },
  { title: "Schedule", url: "/schedule", icon: Calendar },
  { title: "Financial", url: "/financial", icon: DollarSign, roles: ["project_manager", "admin", "director"] },
  { title: "Jobs", url: "/jobs", icon: Briefcase },
  { title: "Documents", url: "/documents", icon: FileText, roles: ["project_manager", "admin", "director"] },
  { title: "Vendors", url: "/vendors", icon: Truck, roles: ["project_manager", "admin", "director"] },
  { title: "Files", url: "/files", icon: FolderOpen },
  { title: "Reports", url: "/reports", icon: BarChart3, roles: ["project_manager", "admin", "director"] },
  { title: "Costing", url: "/costing", icon: Calculator, roles: ["admin", "director"] },
  { title: "Settings", url: "/settings", icon: Settings },
];

interface RoleData {
  role: string;
  permissions: string[];
  employeeId?: number;
}

export function AppSidebar() {
  const [location] = useLocation();
  const { toggleSidebar } = useSidebar();
  const { user } = useAuth();
  const { viewAsRole, setViewAsRole, isViewingAsOther, actualRole } = useViewAsRole();
  
  const { data: roleData } = useQuery<RoleData>({
    queryKey: ["/api/dashboard/role"],
  });
  
  const userRole = viewAsRole;
  const isActualDirector = actualRole === "director";
  
  const filterByRole = <T extends { roles?: string[] }>(items: T[]): T[] => {
    return items.filter(item => {
      if (!item.roles) return true;
      return item.roles.includes(userRole);
    });
  };

  const getUserInitials = () => {
    if (!user) return "??";
    const first = user.firstName?.charAt(0) || "";
    const last = user.lastName?.charAt(0) || "";
    if (first || last) return `${first}${last}`.toUpperCase();
    return user.email?.charAt(0)?.toUpperCase() || "U";
  };

  const getUserDisplayName = () => {
    if (!user) return "User";
    if (user.firstName && user.lastName) return `${user.firstName} ${user.lastName}`;
    if (user.firstName) return user.firstName;
    return user.email?.split("@")[0] || "User";
  };

  const isNavItemActive = (url: string) => {
    if (url === "/") return location === "/";
    return location === url || location.startsWith(url + "/");
  };

  return (
    <Sidebar className="border-r-0 bg-sidebar">
      <SidebarHeader className="px-4 py-4 border-b border-sidebar-border/50">
        <Link href="/" className="flex items-center group">
          <img 
            src={crewIqLogo} 
            alt="CrewIQ - Smart Construction. Powered by AI." 
            className="h-10 w-auto" 
          />
        </Link>
      </SidebarHeader>
      
      <SidebarContent className="py-2">
        <SidebarGroup className="py-0">
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {filterByRole(navItems).map((item, index) => {
                const isActive = isNavItemActive(item.url);
                const IconComponent = item.icon;
                const staggerClass = `stagger-${Math.min(index + 1, 6)}`;
                
                return (
                  <SidebarMenuItem 
                    key={item.title} 
                    className={cn("relative group animate-fade-in-up opacity-0", staggerClass)}
                  >
                    <div 
                      className={cn(
                        "absolute left-0 top-1 bottom-1 w-0.5 bg-primary rounded-r transition-premium",
                        isActive ? "opacity-100 scale-y-100" : "opacity-0 scale-y-0"
                      )} 
                    />
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      className={cn(
                        "w-full justify-start gap-3 pl-5 pr-4 py-2.5 rounded-none transition-premium",
                        "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/70",
                        isActive && "text-sidebar-foreground bg-sidebar-accent/50 font-medium"
                      )}
                      data-testid={`nav-${item.title.toLowerCase()}`}
                    >
                      <Link href={item.url}>
                        <IconComponent className={cn(
                          "h-4 w-4 shrink-0 transition-premium",
                          isActive ? "text-primary" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground/80"
                        )} />
                        <span className="text-sm">{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      
      <SidebarFooter className="border-t border-sidebar-border py-2 mt-auto animate-fade-in">
        <div className="px-4 py-2 flex items-center gap-3 transition-premium">
          <Avatar className="h-8 w-8 transition-premium hover:scale-105">
            <AvatarImage src={user?.profileImageUrl || undefined} alt={getUserDisplayName()} />
            <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
              {getUserInitials()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-sidebar-foreground truncate">
              {getUserDisplayName()}
            </div>
            <div className="text-xs text-sidebar-foreground/50 truncate">
              {user?.email || ""}
            </div>
          </div>
        </div>
        
        {isActualDirector && (
          <div className="px-4 py-2">
            <div className="flex items-center gap-2 mb-2">
              <Eye className="h-3.5 w-3.5 text-sidebar-foreground/60" />
              <span className="text-xs text-sidebar-foreground/60">View as Role</span>
              {isViewingAsOther && (
                <Badge 
                  variant="secondary" 
                  className="text-[10px] px-1.5 py-0 h-4 bg-primary/20 text-primary border-0"
                  data-testid="badge-viewing-as"
                >
                  Active
                </Badge>
              )}
            </div>
            <Select
              value={viewAsRole}
              onValueChange={(value) => setViewAsRole(value as UserRole)}
            >
              <SelectTrigger 
                className="w-full h-8 text-xs bg-sidebar-accent/50 border-sidebar-border text-sidebar-foreground"
                data-testid="select-view-as-role"
              >
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="director">Director</SelectItem>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="project_manager">Project Manager</SelectItem>
                <SelectItem value="field_worker">Field Worker</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
        
        <SidebarMenu className="gap-0">
          <SidebarMenuItem className="animate-fade-in-up opacity-0 stagger-1">
            <SidebarMenuButton
              asChild
              className="w-full justify-start gap-3 pl-5 pr-4 py-2 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none transition-premium"
              data-testid="nav-help"
            >
              <Link href="/chat">
                <HelpCircle className="h-4 w-4 shrink-0 transition-premium" />
                <span className="text-sm font-normal">Help Desk</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem className="animate-fade-in-up opacity-0 stagger-2">
            <SidebarMenuButton
              asChild
              className="w-full justify-start gap-3 pl-5 pr-4 py-2 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none transition-premium"
              data-testid="nav-logout"
            >
              <a href="/api/logout">
                <LogOut className="h-4 w-4 shrink-0 transition-premium" />
                <span className="text-sm font-normal">Log Out</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem className="animate-fade-in-up opacity-0 stagger-3">
            <SidebarMenuButton
              onClick={toggleSidebar}
              className="w-full justify-start gap-3 pl-5 pr-4 py-2 text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-none transition-premium"
              data-testid="nav-collapse"
            >
              <ChevronLeft className="h-4 w-4 shrink-0 transition-premium" />
              <span className="text-sm font-normal">Collapse</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
