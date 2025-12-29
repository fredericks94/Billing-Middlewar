import { 
  Home, 
  MessageSquare, 
  FileText, 
  Briefcase,
  BarChart3,
  MoreHorizontal
} from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";

interface NavItem {
  title: string;
  url: string;
  icon: typeof Home;
}

const mobileNavItems: NavItem[] = [
  { title: "Home", url: "/", icon: Home },
  { title: "Messages", url: "/chat", icon: MessageSquare },
  { title: "Documents", url: "/review", icon: FileText },
  { title: "Jobs", url: "/jobs", icon: Briefcase },
  { title: "Reports", url: "/reports", icon: BarChart3 },
  { title: "More", url: "/settings", icon: MoreHorizontal },
];

export function MobileNav() {
  const [location] = useLocation();

  const isActive = (url: string) => {
    if (url === "/") return location === "/";
    return location.startsWith(url);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t bg-background md:hidden">
      <div className="flex items-center justify-around">
        {mobileNavItems.map((item) => {
          const active = isActive(item.url);
          const Icon = item.icon;
          
          return (
            <Link
              key={item.title}
              href={item.url}
              className={cn(
                "flex flex-1 flex-col items-center gap-1 py-2 text-xs",
                active 
                  ? "text-primary" 
                  : "text-muted-foreground"
              )}
              data-testid={`mobile-nav-${item.title.toLowerCase()}`}
            >
              <Icon className="h-5 w-5" />
              <span>{item.title}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
