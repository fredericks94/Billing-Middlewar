import { 
  Home, 
  Clock, 
  Briefcase,
  Shield,
  User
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
  { title: "Clock", url: "/time-clock", icon: Clock },
  { title: "Jobs", url: "/jobs", icon: Briefcase },
  { title: "Safety", url: "/safety", icon: Shield },
  { title: "Profile", url: "/settings", icon: User },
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
