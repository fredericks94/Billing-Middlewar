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
  Settings,
  ChevronDown,
  ChevronRight,
  LogOut,
  Eye,
  HelpCircle,
  ChevronLeft,
  LayoutDashboard,
  AlertCircle,
  ClipboardList,
  Mail,
  MessageCircle,
  Megaphone,
  Bot,
  Users,
  UserCheck,
  Receipt,
  CreditCard,
  FileCheck,
  PiggyBank,
  ScanLine,
  Kanban,
  List,
  Plus,
  FileSpreadsheet,
  ClipboardCheck,
  FileCog,
  Image,
  Upload,
  Ruler,
  Clock,
  FileBarChart,
  Shield,
  UserCog,
  Lock,
  Layers,
  CheckSquare,
  Plug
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import crewIqLogo from "@assets/e95ed742-c511-482f-bd02-8218fd103ecc_1767152987539.png";
import type { ComponentType } from "react";
import { useState, useEffect } from "react";

interface SubNavItem {
  title: string;
  url: string;
  icon: ComponentType<{ className?: string }>;
  roles?: string[];
}

interface NavModule {
  title: string;
  icon: ComponentType<{ className?: string }>;
  baseUrl: string;
  roles?: string[];
  subItems: SubNavItem[];
}

const navModules: NavModule[] = [
  {
    title: "Home",
    icon: Home,
    baseUrl: "/",
    subItems: [
      { title: "Dashboard", url: "/", icon: LayoutDashboard },
      { title: "Action Required", url: "/home/action-required", icon: AlertCircle },
      { title: "My Work", url: "/home/my-work", icon: ClipboardList },
    ],
  },
  {
    title: "Messages",
    icon: MessageSquare,
    baseUrl: "/messages",
    subItems: [
      { title: "Inbox", url: "/messages", icon: Mail },
      { title: "Job Threads", url: "/messages/job", icon: MessageCircle },
      { title: "Announcements", url: "/messages/announcements", icon: Megaphone },
      { title: "AI Assistant", url: "/messages/ai", icon: Bot },
    ],
  },
  {
    title: "Schedule",
    icon: Calendar,
    baseUrl: "/schedule",
    subItems: [
      { title: "Company Schedule", url: "/schedule", icon: Calendar },
      { title: "Jobs Schedule", url: "/schedule/jobs", icon: Briefcase },
      { title: "Crew Schedule", url: "/schedule/crew", icon: Users },
      { title: "Time Clock", url: "/schedule/time-clock", icon: Clock },
      { title: "Timesheets", url: "/schedule/timesheets", icon: ClipboardList, roles: ["project_manager", "admin", "director"] },
      { title: "Payroll", url: "/schedule/payroll", icon: DollarSign, roles: ["project_manager", "admin", "director"] },
    ],
  },
  {
    title: "Financial",
    icon: DollarSign,
    baseUrl: "/financial",
    roles: ["project_manager", "admin", "director"],
    subItems: [
      { title: "Dashboard", url: "/financial", icon: LayoutDashboard },
      { title: "Vendor Bills", url: "/financial/vendor-bills", icon: Receipt },
      { title: "Vendor Payments", url: "/financial/vendor-payments", icon: CreditCard },
      { title: "Client Invoicing", url: "/financial/client-invoicing", icon: FileCheck },
      { title: "Receipts", url: "/financial/receipts", icon: FileText },
      { title: "Profitability", url: "/financial/profitability", icon: PiggyBank },
      { title: "Invoice Aging", url: "/financial/invoice-aging", icon: Clock },
      { title: "Email Inbox", url: "/financial/inbox", icon: Mail },
    ],
  },
  {
    title: "Jobs",
    icon: Briefcase,
    baseUrl: "/jobs",
    subItems: [
      { title: "All Jobs", url: "/jobs", icon: List },
      { title: "Board View", url: "/jobs/board", icon: Kanban },
      { title: "List View", url: "/jobs/list", icon: List },
      { title: "New Job", url: "/jobs/new", icon: Plus, roles: ["project_manager", "admin", "director"] },
    ],
  },
  {
    title: "Documents",
    icon: FileText,
    baseUrl: "/documents",
    roles: ["project_manager", "admin", "director"],
    subItems: [
      { title: "All Documents", url: "/documents", icon: FileText },
      { title: "Invoices", url: "/documents/invoices", icon: Receipt },
      { title: "Quotes", url: "/documents/quotes", icon: FileSpreadsheet },
      { title: "Purchase Orders", url: "/documents/purchase-orders", icon: ClipboardCheck },
      { title: "Work Orders", url: "/documents/work-orders", icon: FileCog },
      { title: "Variations", url: "/documents/variations", icon: FileText },
    ],
  },
  {
    title: "Vendors",
    icon: Truck,
    baseUrl: "/vendors",
    roles: ["project_manager", "admin", "director"],
    subItems: [
      { title: "All Vendors", url: "/vendors", icon: Truck },
      { title: "Board View", url: "/vendors/board", icon: Kanban },
      { title: "List View", url: "/vendors/list", icon: List },
      { title: "New Vendor", url: "/vendors/new", icon: Plus },
    ],
  },
  {
    title: "Files",
    icon: FolderOpen,
    baseUrl: "/files",
    subItems: [
      { title: "All Files", url: "/files", icon: FolderOpen },
      { title: "Plans", url: "/files/plans", icon: FileText },
      { title: "Photos", url: "/files/photos", icon: Image },
      { title: "Uploads", url: "/files/uploads", icon: Upload },
      { title: "Takeoffs", url: "/files/takeoffs", icon: Ruler },
    ],
  },
  {
    title: "Reports",
    icon: BarChart3,
    baseUrl: "/reports",
    roles: ["project_manager", "admin", "director"],
    subItems: [
      { title: "Overview", url: "/reports", icon: BarChart3 },
      { title: "Jobs Report", url: "/reports/jobs", icon: Briefcase },
      { title: "Labour Report", url: "/reports/labour", icon: Users },
      { title: "Vendors Report", url: "/reports/vendors", icon: Truck },
      { title: "Documents Report", url: "/reports/documents", icon: FileBarChart },
      { title: "Compliance", url: "/reports/compliance", icon: Shield },
    ],
  },
  {
    title: "Settings",
    icon: Settings,
    baseUrl: "/settings",
    subItems: [
      { title: "General", url: "/settings", icon: Settings },
      { title: "Users", url: "/settings/users", icon: UserCog, roles: ["admin", "director"] },
      { title: "Employees", url: "/settings/employees", icon: UserCheck, roles: ["project_manager", "admin", "director"] },
      { title: "Roles & Permissions", url: "/settings/roles", icon: Lock, roles: ["admin", "director"] },
      { title: "Task Templates", url: "/settings/task-templates", icon: Layers, roles: ["project_manager", "admin", "director"] },
      { title: "SWMS Templates", url: "/settings/swms-templates", icon: Shield, roles: ["project_manager", "admin", "director"] },
      { title: "Approvals", url: "/settings/approval-settings", icon: CheckSquare, roles: ["project_manager", "admin", "director"] },
      { title: "Notifications", url: "/settings/notifications", icon: Mail, roles: ["project_manager", "admin", "director"] },
      { title: "Integrations", url: "/settings/jobtread-sync", icon: Plug, roles: ["admin", "director"] },
    ],
  },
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
  
  const [expandedModules, setExpandedModules] = useState<Set<string>>(new Set());
  
  useEffect(() => {
    const activeModule = navModules.find(module => {
      if (module.baseUrl === "/" && location === "/") return true;
      if (module.baseUrl !== "/" && location.startsWith(module.baseUrl)) return true;
      return module.subItems.some(sub => {
        if (sub.url === "/" && location === "/") return true;
        if (sub.url !== "/" && location.startsWith(sub.url)) return true;
        return false;
      });
    });
    
    if (activeModule) {
      setExpandedModules(prev => new Set([...prev, activeModule.title]));
    }
  }, [location]);
  
  const toggleModule = (title: string) => {
    setExpandedModules(prev => {
      const newSet = new Set(prev);
      if (newSet.has(title)) {
        newSet.delete(title);
      } else {
        newSet.add(title);
      }
      return newSet;
    });
  };
  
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

  const isSubItemActive = (url: string) => {
    if (url === "/") return location === "/";
    return location === url || location.startsWith(url + "/");
  };

  const isModuleActive = (module: NavModule) => {
    if (module.baseUrl === "/" && location === "/") return true;
    if (module.baseUrl !== "/" && location.startsWith(module.baseUrl)) return true;
    return module.subItems.some(sub => isSubItemActive(sub.url));
  };

  const renderModule = (module: NavModule, index: number) => {
    const filteredSubItems = filterByRole(module.subItems);
    if (filteredSubItems.length === 0) return null;
    
    const isExpanded = expandedModules.has(module.title);
    const isActive = isModuleActive(module);
    const IconComponent = module.icon;
    const staggerClass = `stagger-${Math.min(index + 1, 6)}`;
    
    return (
      <Collapsible
        key={module.title}
        open={isExpanded}
        onOpenChange={() => toggleModule(module.title)}
        className={cn("animate-fade-in-up opacity-0", staggerClass)}
      >
        <SidebarMenuItem className="relative group">
          <div 
            className={cn(
              "absolute left-0 top-1 bottom-1 w-0.5 bg-primary rounded-r transition-premium",
              isActive ? "opacity-100 scale-y-100" : "opacity-0 scale-y-0"
            )} 
          />
          <CollapsibleTrigger asChild>
            <SidebarMenuButton
              className={cn(
                "w-full justify-start gap-3 pl-5 pr-4 py-2.5 rounded-none transition-premium",
                "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/70",
                isActive && "text-sidebar-foreground bg-sidebar-accent/50 font-medium"
              )}
              data-testid={`nav-module-${module.title.toLowerCase()}`}
            >
              <IconComponent className={cn(
                "h-4 w-4 shrink-0 transition-premium",
                isActive ? "text-primary" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground/80"
              )} />
              <span className="text-sm flex-1">{module.title}</span>
              {isExpanded ? (
                <ChevronDown className="h-4 w-4 shrink-0 text-sidebar-foreground/40 transition-transform" />
              ) : (
                <ChevronRight className="h-4 w-4 shrink-0 text-sidebar-foreground/40 transition-transform" />
              )}
            </SidebarMenuButton>
          </CollapsibleTrigger>
        </SidebarMenuItem>
        
        <CollapsibleContent className="overflow-hidden data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:slide-up data-[state=open]:slide-down duration-200">
          <SidebarMenu className="gap-0 pl-4">
            {filteredSubItems.map((subItem) => {
              const SubIcon = subItem.icon;
              const subActive = isSubItemActive(subItem.url);
              
              return (
                <SidebarMenuItem key={subItem.url} className="relative group">
                  <div 
                    className={cn(
                      "absolute left-0 top-1 bottom-1 w-0.5 bg-primary/60 rounded-r transition-premium",
                      subActive ? "opacity-100 scale-y-100" : "opacity-0 scale-y-0"
                    )} 
                  />
                  <SidebarMenuButton
                    asChild
                    isActive={subActive}
                    className={cn(
                      "w-full justify-start gap-3 pl-5 pr-4 py-2 rounded-none transition-premium",
                      "text-sidebar-foreground/50 hover:text-sidebar-foreground hover:bg-sidebar-accent/50",
                      subActive && "text-sidebar-foreground bg-sidebar-accent font-medium"
                    )}
                    data-testid={`nav-${subItem.title.toLowerCase().replace(/\s+/g, "-")}`}
                  >
                    <Link href={subItem.url}>
                      <SubIcon className={cn(
                        "h-3.5 w-3.5 shrink-0 transition-premium",
                        subActive ? "text-primary" : "text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70"
                      )} />
                      <span className="text-xs">{subItem.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </CollapsibleContent>
      </Collapsible>
    );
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
              {filterByRole(navModules).map((module, index) => renderModule(module, index))}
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
