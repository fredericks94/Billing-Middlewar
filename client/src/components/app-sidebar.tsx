import { LogOut, Eye, HelpCircle, ChevronLeft } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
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
import type { CompanyBranding } from "@shared/schema";

export function AppSidebar() {
  const [location] = useLocation();
  const { toggleSidebar } = useSidebar();
  const { user } = useAuth();
  const { viewAsRole, setViewAsRole, isViewingAsOther, actualRole } = useViewAsRole();

  const { data: companyBranding } = useQuery<CompanyBranding>({
    queryKey: ["/api/company-branding"],
  });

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
      <SidebarHeader className="px-5 py-4 border-b border-sidebar-border/20">
        <Link href="/" className="flex items-center group">
          <div className="relative">
            <img 
              src={companyBranding?.logoUrl || crewIqLogo} 
              alt={companyBranding?.companyName || "CrewIQ - Smart Construction. Powered by AI."} 
              className="h-10 w-auto relative z-10 transition-all duration-300 group-hover:brightness-125 group-hover:scale-[1.02]" 
            />
            <div className="absolute inset-0 blur-2xl opacity-50 group-hover:opacity-70 transition-all duration-300 bg-primary/40 rounded-full scale-[2]" />
          </div>
          <span className="sr-only neon-text">{companyBranding?.companyName || "CrewIQ"}</span>
        </Link>
        {companyBranding?.companyName && companyBranding.companyName !== "Company Name" && (
          <div className="mt-2">
            <p className="text-sm font-semibold text-sidebar-foreground truncate" data-testid="text-company-name">
              {companyBranding.companyName}
            </p>
            {companyBranding.tradingName && companyBranding.tradingName !== companyBranding.companyName && (
              <p className="text-xs text-sidebar-foreground/60 truncate">
                Trading as {companyBranding.tradingName}
              </p>
            )}
          </div>
        )}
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
      
      <SidebarFooter className="mt-auto border-t border-white/10 pt-2 pb-2 px-2">
        <Link href="/my-profile">
          <div className="px-2 py-1.5 flex items-center gap-2 hover:bg-white/5 rounded-md cursor-pointer group" data-testid="nav-my-profile">
            <Avatar className="h-7 w-7 ring-1 ring-primary/30">
              <AvatarImage src={user?.profileImageUrl || undefined} alt={getUserDisplayName()} />
              <AvatarFallback className="bg-primary text-primary-foreground text-[10px] font-semibold">
                {getUserInitials()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-sidebar-foreground truncate">
                {getUserDisplayName()}
              </div>
            </div>
          </div>
        </Link>
        
        {isActualDirector && (
          <div className="px-2 py-1.5 rounded-md bg-white/5">
            <div className="flex items-center gap-1.5 mb-1">
              <Eye className="h-3 w-3 text-primary/70" />
              <span className="text-[10px] text-sidebar-foreground/70">View as</span>
              {isViewingAsOther && (
                <Badge variant="secondary" className="text-[9px] px-1 py-0 h-3.5 bg-primary/20 text-primary border-0" data-testid="badge-viewing-as">
                  Active
                </Badge>
              )}
            </div>
            <Select value={viewAsRole} onValueChange={(value) => setViewAsRole(value as UserRole)}>
              <SelectTrigger className="w-full h-7 text-[11px] bg-white/5 border-white/10 text-sidebar-foreground" data-testid="select-view-as-role">
                <SelectValue placeholder="Role" />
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
        
        <div className="flex items-center gap-1 px-1">
          <SidebarMenuButton asChild className="flex-1 justify-center gap-1.5 py-1.5 text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-white/5 rounded-md text-[11px]" data-testid="nav-help">
            <Link href="/chat">
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Help</span>
            </Link>
          </SidebarMenuButton>
          <SidebarMenuButton asChild className="flex-1 justify-center gap-1.5 py-1.5 text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-white/5 rounded-md text-[11px]" data-testid="nav-logout">
            <a href="/api/logout">
              <LogOut className="h-3.5 w-3.5" />
              <span>Logout</span>
            </a>
          </SidebarMenuButton>
          <SidebarMenuButton onClick={toggleSidebar} className="px-2 py-1.5 text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-white/5 rounded-md" data-testid="nav-collapse">
            <ChevronLeft className="h-3.5 w-3.5" />
          </SidebarMenuButton>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
