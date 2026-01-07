import { LogOut, Eye, HelpCircle, ChevronLeft } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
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
import { getDesktopNav, type AppRole } from "@/config/navigation";

export function AppSidebar() {
  const [location] = useLocation();
  const { toggleSidebar } = useSidebar();
  const { user } = useAuth();
  const { viewAsRole, setViewAsRole, isViewingAsOther, actualRole } = useViewAsRole();

  const userRole = viewAsRole as AppRole;
  const isActualDirector = actualRole === "director";

  const navItems = getDesktopNav(userRole);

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
      <SidebarHeader className="px-5 py-5 border-b border-sidebar-border/20">
        <Link href="/" className="flex items-center group">
          <div className="relative">
            <img 
              src={crewIqLogo} 
              alt="CrewIQ - Smart Construction. Powered by AI." 
              className="h-12 w-auto relative z-10 transition-all duration-300 group-hover:brightness-125 group-hover:scale-[1.02]" 
            />
            <div className="absolute inset-0 blur-2xl opacity-50 group-hover:opacity-70 transition-all duration-300 bg-primary/40 rounded-full scale-[2]" />
          </div>
          <span className="sr-only neon-text">CrewIQ</span>
        </Link>
      </SidebarHeader>
      
      <SidebarContent className="py-2">
        <SidebarGroup className="py-0">
          <SidebarGroupContent>
            <SidebarMenu className="gap-0.5">
              {navItems.map((item, index) => {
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
                        isActive && "text-sidebar-foreground bg-white/10 font-medium neon-glow-sm"
                      )}
                      data-testid={`nav-${item.title.toLowerCase()}`}
                    >
                      <Link href={item.url}>
                        <IconComponent className={cn(
                          "h-4 w-4 shrink-0 transition-all duration-200",
                          isActive 
                            ? "text-primary drop-shadow-[0_0_8px_rgba(0,217,165,0.6)]" 
                            : "text-sidebar-foreground/50 group-hover:text-primary/80"
                        )} />
                        <span className={cn(
                          "text-sm transition-all duration-200",
                          isActive ? "text-primary" : "group-hover:text-sidebar-foreground"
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
      
      <SidebarFooter className="mt-auto animate-fade-in glass-panel-dark border-t-0">
        <div className="jt-toolbar-divider w-full h-px mx-0 my-0" />
        <Link href="/my-profile">
          <div className="px-4 py-3 flex items-center gap-3 transition-all duration-200 hover:bg-white/5 rounded-md mx-3 mt-3 cursor-pointer group" data-testid="nav-my-profile">
            <div className="relative">
              <Avatar className="h-9 w-9 transition-all duration-300 group-hover:scale-105 ring-2 ring-primary/40 group-hover:ring-primary/60 group-hover:shadow-[0_0_12px_rgba(0,217,165,0.3)]">
                <AvatarImage src={user?.profileImageUrl || undefined} alt={getUserDisplayName()} />
                <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
                  {getUserInitials()}
                </AvatarFallback>
              </Avatar>
              <div className="absolute inset-0 rounded-full bg-primary/25 blur-lg opacity-60 group-hover:opacity-80 transition-opacity duration-300" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-sidebar-foreground truncate group-hover:text-primary/90 transition-colors duration-200">
                {getUserDisplayName()}
              </div>
              <div className="text-xs text-sidebar-foreground/50 truncate">
                {user?.email || ""}
              </div>
            </div>
          </div>
        </Link>
        
        {isActualDirector && (
          <div className="px-4 py-3 mx-3 rounded-md bg-white/5 border border-white/10 backdrop-blur-sm">
            <div className="flex items-center gap-2 mb-2">
              <Eye className="h-3.5 w-3.5 text-primary/80" />
              <span className="text-xs text-sidebar-foreground/80 font-medium">View as Role</span>
              {isViewingAsOther && (
                <Badge 
                  variant="secondary" 
                  className="text-[10px] px-1.5 py-0 h-4 bg-primary/30 text-primary border border-primary/40 neon-glow-sm"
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
                className="w-full h-8 text-xs bg-white/5 border-white/20 text-sidebar-foreground hover:bg-white/10 hover:border-primary/30 transition-all duration-200"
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
        
        <div className="jt-toolbar-divider w-[calc(100%-1.5rem)] h-px mx-3 my-2 bg-white/10" />
        
        <SidebarMenu className="gap-1 px-3 pb-3">
          <SidebarMenuItem className="animate-fade-in-up opacity-0 stagger-1">
            <SidebarMenuButton
              asChild
              className="w-full justify-start gap-3 pl-3 pr-4 py-2.5 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-white/5 rounded-md transition-all duration-200 group"
              data-testid="nav-help"
            >
              <Link href="/chat">
                <HelpCircle className="h-4 w-4 shrink-0 transition-all duration-200 group-hover:text-primary/80" />
                <span className="text-sm font-normal">Help Desk</span>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem className="animate-fade-in-up opacity-0 stagger-2">
            <SidebarMenuButton
              asChild
              className="w-full justify-start gap-3 pl-3 pr-4 py-2.5 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-white/5 rounded-md transition-all duration-200 group"
              data-testid="nav-logout"
            >
              <a href="/api/logout">
                <LogOut className="h-4 w-4 shrink-0 transition-all duration-200 group-hover:text-primary/80" />
                <span className="text-sm font-normal">Log Out</span>
              </a>
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem className="animate-fade-in-up opacity-0 stagger-3">
            <SidebarMenuButton
              onClick={toggleSidebar}
              className="w-full justify-start gap-3 pl-3 pr-4 py-2.5 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-white/5 rounded-md transition-all duration-200 group"
              data-testid="nav-collapse"
            >
              <ChevronLeft className="h-4 w-4 shrink-0 transition-all duration-200 group-hover:text-primary/80" />
              <span className="text-sm font-normal">Collapse</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
