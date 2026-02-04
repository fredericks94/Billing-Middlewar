import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  Users, 
  Clock, 
  Receipt, 
  Settings,
  Sparkles,
  ArrowLeft
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const coreNavItems = [
  { title: "Core Dashboard", href: "/core/dashboard", icon: LayoutDashboard },
  { title: "Core Employees", href: "/core/employees", icon: Users },
  { title: "Core Time Clock", href: "/core/time-clock", icon: Clock },
  { title: "Core Receipts", href: "/core/receipts", icon: Receipt },
  { title: "Core Settings", href: "/core/settings", icon: Settings },
];

interface CoreLayoutProps {
  children: React.ReactNode;
}

export function CoreLayout({ children }: CoreLayoutProps) {
  const [location] = useLocation();

  return (
    <div className="flex h-screen w-full bg-background" data-testid="core-layout">
      <aside className="w-64 border-r bg-card flex flex-col" data-testid="core-sidebar">
        <div className="p-4 border-b">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-md bg-primary/10">
              <Sparkles className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="font-semibold text-sm">CORE SYSTEM</h2>
              <Badge variant="secondary" className="text-[10px] px-1.5 py-0">BETA</Badge>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-2 space-y-1">
          {coreNavItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors cursor-pointer",
                    isActive
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  )}
                  data-testid={`core-nav-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  <item.icon className="h-4 w-4" />
                  {item.title}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t">
          <Link href="/">
            <Button variant="ghost" size="sm" className="w-full justify-start gap-2" data-testid="button-back-to-legacy">
              <ArrowLeft className="h-4 w-4" />
              Back to Legacy
            </Button>
          </Link>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 border-b bg-card flex items-center justify-between px-4" data-testid="core-header">
          <div className="flex items-center gap-3">
            <Sparkles className="h-5 w-5 text-primary" />
            <span className="font-semibold text-lg">CORE SYSTEM (BETA)</span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">Parallel System</Badge>
            <ThemeToggle />
          </div>
        </header>

        <main className="flex-1 overflow-auto" data-testid="core-main-content">
          {children}
        </main>
      </div>
    </div>
  );
}
