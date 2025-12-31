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
  HelpCircle,
  ChevronLeft,
  Truck,
  Clock,
  Trash2,
  Rocket,
  LogOut,
  GitCompare,
  Database,
  UserCheck,
  ClipboardList,
  Calculator,
  Ruler,
  ShoppingCart,
  ClipboardCheck,
  Variable,
  DollarSign,
  Banknote,
  AlertTriangle,
  Eye,
  Package,
  SlidersHorizontal,
  List,
  ListTodo
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { SiXero } from "react-icons/si";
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
  roles?: string[]; // If specified, only these roles can see this item
}

// Main navigation - filtered by role
const mainNavItems: NavItem[] = [
  { title: "Getting Started", url: "/getting-started", icon: Rocket, roles: ["project_manager", "admin", "director"] },
  { title: "My Dashboard", url: "/", icon: LayoutDashboard },
  { title: "Messages", url: "/chat", icon: MessageSquare },
  { title: "Jobs", url: "/jobs", icon: Briefcase },
  { title: "Documents", url: "/review", icon: FileText, roles: ["project_manager", "admin", "director"] },
  { title: "Vendors", url: "/vendor-aliases", icon: Truck, roles: ["project_manager", "admin", "director"] },
  { title: "Reports", url: "/reports", icon: BarChart3, roles: ["project_manager", "admin", "director"] },
  { title: "Settings", url: "/settings", icon: Settings },
];

// Finance section - hidden from field workers
const financeNavItems: NavItem[] = [
  { title: "Email Inbox", url: "/inbox", icon: Mail },
  { title: "Upload Invoice", url: "/upload-invoice", icon: Upload },
  { title: "Invoice Aging", url: "/invoice-aging", icon: CalendarClock },
  { title: "Customer Invoices", url: "/customer-invoices", icon: Receipt },
  { title: "JobTread Sync", url: "/jobtread", icon: Clock },
  { title: "Bin", url: "/bin", icon: Trash2 },
];

// Financial comparison - hidden from field workers
const financialComparisonNavItems: NavItem[] = [
  { title: "JobTread Data", url: "/jobtread-data", icon: Database },
  { title: "Xero Financials", url: "/xero-financials", icon: SiXero as ComponentType<{ className?: string }> },
  { title: "Compare Systems", url: "/financial-comparison", icon: GitCompare },
];

// Time tracking - field workers only see Time Clock
const timeTrackingNavItems: NavItem[] = [
  { title: "Employees", url: "/employees", icon: UserCheck, roles: ["project_manager", "admin", "director"] },
  { title: "Time Clock", url: "/time-clock", icon: Clock },
  { title: "Timesheets", url: "/timesheets", icon: ClipboardList, roles: ["project_manager", "admin", "director"] },
  { title: "Payroll", url: "/payroll", icon: Banknote, roles: ["project_manager", "admin", "director"] },
  { title: "Schedule", url: "/schedule", icon: CalendarClock, roles: ["project_manager", "admin", "director"] },
];

// Estimating - hidden from field workers  
const estimatingNavItems: NavItem[] = [
  { title: "Quotes", url: "/quotes", icon: Calculator },
  { title: "Digital Takeoffs", url: "/takeoffs", icon: Ruler },
  { title: "Parameters", url: "/parameters", icon: Variable },
  { title: "Quote Parameters", url: "/quoting-parameters", icon: SlidersHorizontal },
  { title: "Quote Catalog", url: "/quote-catalog", icon: List },
  { title: "Scope Builder", url: "/scope-builder", icon: FileText },
  { title: "Materials", url: "/materials", icon: Package },
];

// Operations - hidden from field workers
const operationsNavItems: NavItem[] = [
  { title: "Purchase Orders", url: "/purchase-orders", icon: ShoppingCart },
  { title: "Work Orders", url: "/work-orders", icon: ClipboardCheck },
  { title: "Defect Tracking", url: "/defects", icon: AlertTriangle },
  { title: "Daily Logs", url: "/daily-logs", icon: FileText },
  { title: "Costing", url: "/costing", icon: DollarSign },
];

// Admin section - hidden from field workers
const adminNavItems: NavItem[] = [
  { title: "User Management", url: "/user-management", icon: Users },
  { title: "SWMS Templates", url: "/swms-templates", icon: Shield },
  { title: "Task Templates", url: "/task-templates", icon: ListTodo },
  { title: "Approval Settings", url: "/approval-settings", icon: ShieldCheck },
  { title: "Notifications", url: "/notification-settings", icon: Bell },
  { title: "Payment Sync", url: "/payment-sync", icon: ArrowLeftRight },
  { title: "Vendor Rules", url: "/vendor-rules", icon: Shield },
  { title: "Audit Log", url: "/audit", icon: ScrollText },
];


interface RoleData {
  role: string;
  permissions: string[];
  employeeId?: number;
}

const ROLE_LABELS: Record<UserRole, string> = {
  director: "Director",
  admin: "Admin",
  project_manager: "Project Manager",
  field_worker: "Field Worker",
};

export function AppSidebar() {
  const [location] = useLocation();
  const { toggleSidebar } = useSidebar();
  const { user } = useAuth();
  const { viewAsRole, setViewAsRole, isViewingAsOther, canUseViewAs, actualRole } = useViewAsRole();
  
  // Get user role from API (only needed to check if director for showing switcher)
  const { data: roleData } = useQuery<RoleData>({
    queryKey: ["/api/dashboard/role"],
  });
  
  // Use viewAsRole from context for navigation filtering
  const userRole = viewAsRole;
  const isFieldWorker = viewAsRole === "field_worker";
  const isActualDirector = actualRole === "director";
  
  // Filter nav items based on role
  const filterByRole = (items: NavItem[]) => {
    return items.filter(item => {
      if (!item.roles) return true; // No role restriction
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

  const isActive = (url: string) => {
    if (url === "/") return location === "/";
    return location.startsWith(url);
  };

  const renderNavItem = (item: NavItem, index: number = 0) => {
    const active = isActive(item.url);
    const IconComponent = item.icon;
    const staggerClass = `stagger-${Math.min(index + 1, 6)}`;
    
    return (
      <SidebarMenuItem key={item.title} className={cn("relative group animate-fade-in-up opacity-0", staggerClass)}>
        {/* Active indicator bar with smooth animation */}
        <div 
          className={cn(
            "absolute left-0 top-1 bottom-1 w-0.5 bg-primary rounded-r transition-premium",
            active ? "opacity-100 scale-y-100" : "opacity-0 scale-y-0"
          )} 
        />
        <SidebarMenuButton
          asChild
          isActive={active}
          className={cn(
            "w-full justify-start gap-3 pl-5 pr-4 py-2.5 rounded-none transition-premium",
            "text-sidebar-foreground/60 hover:text-sidebar-foreground hover:bg-sidebar-accent/70",
            active && "text-sidebar-foreground bg-sidebar-accent font-medium"
          )}
          data-testid={`nav-${item.title.toLowerCase().replace(/\s+/g, "-")}`}
        >
          <Link href={item.url}>
            <IconComponent className={cn(
              "h-4 w-4 shrink-0 transition-premium",
              active ? "text-primary" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground/80"
            )} />
            <span className="text-sm">{item.title}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    );
  };

  return (
    <Sidebar className="border-r-0 bg-sidebar">
      <SidebarHeader className="px-4 py-6 border-b border-sidebar-border bg-gradient-to-b from-sidebar-accent/30 to-transparent animate-fade-in">
        <Link href="/" className="flex items-center group">
          <div className="relative">
            <img 
              src={crewIqLogo} 
              alt="CrewIQ - Smart Construction. Powered by AI." 
              className="h-12 w-auto transition-premium group-hover:scale-[1.02]" 
            />
            <div className="absolute inset-0 emerald-glow opacity-0 group-hover:opacity-100 transition-opacity duration-300 rounded-lg pointer-events-none" />
          </div>
        </Link>
      </SidebarHeader>
      
      <SidebarContent className="py-1">
        {/* Main navigation - filtered by role */}
        <SidebarGroup className="py-0 animate-fade-in-up opacity-0 stagger-1">
          <SidebarGroupContent>
            <SidebarMenu className="gap-0">
              {filterByRole(mainNavItems).map((item, index) => renderNavItem(item, index))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Finance section - hidden from field workers */}
        {!isFieldWorker && (
          <>
            <div className="mx-4 my-3 border-t border-sidebar-border/50 transition-premium" />
            <SidebarGroup className="py-0 animate-fade-in-up opacity-0 stagger-2">
              <div className="px-5 py-2 text-[10px] font-semibold text-primary/80 uppercase tracking-widest transition-premium">
                Finance
              </div>
              <SidebarGroupContent>
                <SidebarMenu className="gap-0">
                  {financeNavItems.map((item, index) => renderNavItem(item, index))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <div className="mx-4 my-3 border-t border-sidebar-border/50 transition-premium" />
            <SidebarGroup className="py-0 animate-fade-in-up opacity-0 stagger-3">
              <div className="px-5 py-2 text-[10px] font-semibold text-primary/80 uppercase tracking-widest transition-premium">
                Financial Data
              </div>
              <SidebarGroupContent>
                <SidebarMenu className="gap-0">
                  {financialComparisonNavItems.map((item, index) => renderNavItem(item, index))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}

        <div className="mx-4 my-3 border-t border-sidebar-border/50 transition-premium" />
        
        {/* Time Tracking - field workers only see Time Clock */}
        <SidebarGroup className="py-0 animate-fade-in-up opacity-0 stagger-4">
          <div className="px-5 py-2 text-[10px] font-semibold text-primary/80 uppercase tracking-widest transition-premium">
            Time Tracking
          </div>
          <SidebarGroupContent>
            <SidebarMenu className="gap-0">
              {filterByRole(timeTrackingNavItems).map((item, index) => renderNavItem(item, index))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* Estimating section - hidden from field workers */}
        {!isFieldWorker && (
          <>
            <div className="mx-4 my-3 border-t border-sidebar-border/50 transition-premium" />
            <SidebarGroup className="py-0 animate-fade-in-up opacity-0 stagger-5">
              <div className="px-5 py-2 text-[10px] font-semibold text-primary/80 uppercase tracking-widest transition-premium">
                Estimating
              </div>
              <SidebarGroupContent>
                <SidebarMenu className="gap-0">
                  {estimatingNavItems.map((item, index) => renderNavItem(item, index))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            <div className="mx-4 my-3 border-t border-sidebar-border/50 transition-premium" />
            <SidebarGroup className="py-0 animate-fade-in-up opacity-0 stagger-6">
              <div className="px-5 py-2 text-[10px] font-semibold text-primary/80 uppercase tracking-widest transition-premium">
                Operations
              </div>
              <SidebarGroupContent>
                <SidebarMenu className="gap-0">
                  {operationsNavItems.map((item, index) => renderNavItem(item, index))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}

        {/* Admin section - only for admin and director roles */}
        {(userRole === "admin" || userRole === "director") && (
          <>
            <div className="mx-4 my-3 border-t border-sidebar-border/50 transition-premium" />
            <SidebarGroup className="py-0 animate-fade-in-up opacity-0 stagger-6">
              <div className="px-5 py-2 text-[10px] font-semibold text-primary/80 uppercase tracking-widest transition-premium">
                Admin
              </div>
              <SidebarGroupContent>
                <SidebarMenu className="gap-0">
                  {adminNavItems.map((item, index) => renderNavItem(item, index))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </>
        )}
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
