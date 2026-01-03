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
  ChevronLeft,
  Clock,
  ClipboardList,
  Banknote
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
  { title: "Time Clock", url: "/time-clock", icon: Clock },
  { title: "Timesheets", url: "/timesheets", icon: ClipboardList, roles: ["project_manager", "admin", "director"] },
  { title: "Payroll", url: "/payroll", icon: Banknote, roles: ["admin", "director"] },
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
    <Sidebar className="border-r-0 gradient-sidebar">
      <SidebarHeader className="px-4 py-4 border-b border-sidebar-border/30">
        <Link href="/" className="flex items-center group">
          <div className="relative">
            <img 
              src={crewIqLogo} 
              alt="CrewIQ - Smart Construction. Powered by AI." 
              className="h-10 w-auto relative z-10 transition-all duration-300 group-hover:brightness-110" 
            />
            <div className="absolute inset-0 blur-xl opacity-40 group-hover:opacity-60 transition-opacity duration-300 bg-primary/30 rounded-full scale-150" />
          </div>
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
                        "absolute left-0 top-1 bottom-1 w-0.5 bg-primary rounded-r transition-all duration-300",
                        isActive ? "opacity-100 scale-y-100 shadow-[0_0_8px_rgba(0,217,165,0.6)]" : "opacity-0 scale-y-0"
                      )} 
                    />
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      className={cn(
                        "w-full justify-start gap-3 pl-5 pr-4 py-2.5 rounded-none transition-all duration-200",
                        "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-white/5",
                        isActive && "text-sidebar-foreground bg-white/10 font-medium shadow-[inset_0_0_20px_rgba(0,217,165,0.08)]"
                      )}
                      data-testid={`nav-${item.title.toLowerCase()}`}
                    >
                      <Link href={item.url}>
                        <IconComponent className={cn(
                          "h-4 w-4 shrink-0 transition-all duration-200",
                          isActive 
                            ? "text-primary drop-shadow-[0_0_6px_rgba(0,217,165,0.5)]" 
                            : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground/90"
                        )} />
                        <span className={cn(
                          "text-sm",
                          isActive && "text-primary/90"
                        )}>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      
      <SidebarFooter className="border-t border-white/10 py-2 mt-auto animate-fade-in">
        <div className="px-4 py-2 flex items-center gap-3 transition-all duration-200 hover:bg-white/5 rounded-md mx-2">
          <div className="relative">
            <Avatar className="h-8 w-8 transition-all duration-300 hover:scale-105 ring-2 ring-primary/30 hover:ring-primary/50">
              <AvatarImage src={user?.profileImageUrl || undefined} alt={getUserDisplayName()} />
              <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                {getUserInitials()}
              </AvatarFallback>
            </Avatar>
            <div className="absolute inset-0 rounded-full bg-primary/20 blur-md opacity-50" />
          </div>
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
          <div className="px-4 py-3 mx-2 rounded-md bg-white/5 border border-white/10">
            <div className="flex items-center gap-2 mb-2">
              <Eye className="h-3.5 w-3.5 text-primary/70" />
              <span className="text-xs text-sidebar-foreground/70 font-medium">View as Role</span>
              {isViewingAsOther && (
                <Badge 
                  variant="secondary" 
                  className="text-[10px] px-1.5 py-0 h-4 bg-primary/30 text-primary border border-primary/30 neon-glow-sm"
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
                className="w-full h-8 text-xs bg-white/5 border-white/20 text-sidebar-foreground hover:bg-white/10 transition-all duration-200"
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
        
        <SidebarMenu className="gap-0.5 px-2">
          <SidebarMenuItem className="animate-fade-in-up opacity-0 stagger-1">
            <SidebarMenuButton
              asChild
              className="w-full justify-start gap-3 pl-3 pr-4 py-2 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-white/5 rounded-md transition-all duration-200 hover-glow"
              data-testid="nav-help"
            >
              <Link href="/chat">
                <HelpCircle className="h-4 w-4 shrink-0 transition-all duration-200" />
                <span className="text-sm font-normal">Help Desk</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem className="animate-fade-in-up opacity-0 stagger-2">
            <SidebarMenuButton
              asChild
              className="w-full justify-start gap-3 pl-3 pr-4 py-2 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-white/5 rounded-md transition-all duration-200 hover-glow"
              data-testid="nav-logout"
            >
              <a href="/api/logout">
                <LogOut className="h-4 w-4 shrink-0 transition-all duration-200" />
                <span className="text-sm font-normal">Log Out</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem className="animate-fade-in-up opacity-0 stagger-3">
            <SidebarMenuButton
              onClick={toggleSidebar}
              className="w-full justify-start gap-3 pl-3 pr-4 py-2 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-white/5 rounded-md transition-all duration-200 hover-glow"
              data-testid="nav-collapse"
            >
              <ChevronLeft className="h-4 w-4 shrink-0 transition-all duration-200" />
              <span className="text-sm font-normal">Collapse</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
