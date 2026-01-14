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
    <Sidebar className="border-r border-sidebar-border">
      <SidebarHeader className="px-4 py-5 border-b border-sidebar-border">
        <Link href="/" className="flex items-center group">
          <img 
            src={companyBranding?.logoUrl || crewIqLogo} 
            alt={companyBranding?.companyName || "CrewIQ - Smart Construction. Powered by AI."} 
            className="h-8 w-auto transition-opacity group-hover:opacity-80" 
          />
          <span className="sr-only">{companyBranding?.companyName || "CrewIQ"}</span>
        </Link>
        {companyBranding?.companyName && companyBranding.companyName !== "Company Name" && (
          <div className="mt-3">
            <p className="text-sm font-medium text-sidebar-foreground truncate" data-testid="text-company-name">
              {companyBranding.companyName}
            </p>
            {companyBranding.tradingName && companyBranding.tradingName !== companyBranding.companyName && (
              <p className="text-xs text-sidebar-foreground/50 truncate">
                Trading as {companyBranding.tradingName}
              </p>
            )}
          </div>
        )}
      </SidebarHeader>
      
      <SidebarContent className="py-3 px-2">
        <SidebarGroup className="py-0">
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {navItems.map((item) => {
                const isActive = isNavItemActive(item.url);
                const IconComponent = item.icon;
                
                return (
                  <SidebarMenuItem key={item.title} className="relative">
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      className={cn(
                        "w-full justify-start gap-3 px-3 py-2 rounded-lg transition-colors duration-150",
                        "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent",
                        isActive && "text-sidebar-foreground bg-sidebar-accent font-medium"
                      )}
                      data-testid={`nav-${item.title.toLowerCase()}`}
                    >
                      <Link href={item.url}>
                        <IconComponent className={cn(
                          "h-4 w-4 shrink-0",
                          isActive ? "text-primary" : "text-sidebar-foreground/50"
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
      
      <SidebarFooter className="mt-auto border-t border-sidebar-border p-3">
        <Link href="/my-profile">
          <div className="px-2 py-2 flex items-center gap-3 hover:bg-sidebar-accent rounded-lg cursor-pointer transition-colors" data-testid="nav-my-profile">
            <Avatar className="h-8 w-8">
              <AvatarImage src={user?.profileImageUrl || undefined} alt={getUserDisplayName()} />
              <AvatarFallback className="bg-primary text-primary-foreground text-xs font-medium">
                {getUserInitials()}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-sidebar-foreground truncate">
                {getUserDisplayName()}
              </div>
            </div>
          </div>
        </Link>
        
        {isActualDirector && (
          <div className="px-2 py-2 mt-2 rounded-lg bg-sidebar-accent">
            <div className="flex items-center gap-2 mb-2">
              <Eye className="h-3.5 w-3.5 text-sidebar-foreground/60" />
              <span className="text-xs text-sidebar-foreground/70 font-medium">View as</span>
              {isViewingAsOther && (
                <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5 h-auto bg-primary/20 text-primary border-0" data-testid="badge-viewing-as">
                  Active
                </Badge>
              )}
            </div>
            <Select value={viewAsRole} onValueChange={(value) => setViewAsRole(value as UserRole)}>
              <SelectTrigger className="w-full h-8 text-xs bg-sidebar border-sidebar-border text-sidebar-foreground" data-testid="select-view-as-role">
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
        
        <div className="flex items-center gap-1 mt-3">
          <SidebarMenuButton asChild className="flex-1 justify-center gap-2 py-2 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-lg text-xs" data-testid="nav-help">
            <Link href="/chat">
              <HelpCircle className="h-4 w-4" />
              <span>Help</span>
            </Link>
          </SidebarMenuButton>
          <SidebarMenuButton asChild className="flex-1 justify-center gap-2 py-2 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-lg text-xs" data-testid="nav-logout">
            <a href="/api/logout">
              <LogOut className="h-4 w-4" />
              <span>Logout</span>
            </a>
          </SidebarMenuButton>
          <SidebarMenuButton onClick={toggleSidebar} className="px-2 py-2 text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent rounded-lg" data-testid="nav-collapse">
            <ChevronLeft className="h-4 w-4" />
          </SidebarMenuButton>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
