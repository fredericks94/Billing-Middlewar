import { MoreHorizontal, Search, X } from "lucide-react";
import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/use-auth";
import { getMobileNav, type NavItem } from "@/config/navigation";

export function MobileNav() {
  const [location] = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const { user } = useAuth();

  const role = (user?.role as any) || "field_worker";
  const { primary, more } = getMobileNav(role);

  const isActive = (url: string) => {
    if (url === "/") return location === "/";
    return location.startsWith(url);
  };

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-primary/20 bg-sidebar/95 backdrop-blur-lg md:hidden pb-safe shadow-[0_-4px_20px_rgba(0,217,165,0.1)]">
      <div className="flex items-stretch justify-around">
        {primary.map((item: NavItem) => {
          const active = isActive(item.url);
          const Icon = item.icon;
          
          return (
            <Link
              key={item.title}
              href={item.url}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-14 transition-all duration-200",
                active 
                  ? "text-primary [text-shadow:0_0_8px_rgba(0,217,165,0.6)]" 
                  : "text-white/70 active:text-white"
              )}
              data-testid={`mobile-nav-${item.title.toLowerCase()}`}
            >
              <Icon className={cn("h-5 w-5", active && "stroke-[2.5]")} />
              <span className="text-[10px] font-medium">{item.title}</span>
            </Link>
          );
        })}
        
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger asChild>
            <button
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-0.5 py-2 min-h-14 transition-all duration-200",
                moreOpen 
                  ? "text-primary [text-shadow:0_0_8px_rgba(0,217,165,0.6)]" 
                  : "text-white/70 active:text-white"
              )}
              data-testid="mobile-nav-more"
            >
              <MoreHorizontal className="h-5 w-5" />
              <span className="text-[10px] font-medium">More</span>
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="h-[70vh] rounded-t-2xl bg-sidebar border-t border-primary/20 shadow-[0_-8px_30px_rgba(0,217,165,0.15)]">
            <SheetHeader className="pb-4">
              <SheetTitle className="text-left text-white neon-text">More Options</SheetTitle>
            </SheetHeader>
            <ScrollArea className="h-full pb-8">
              <div className="grid grid-cols-4 gap-4 pb-8">
                {more.map((item: NavItem) => {
                  const Icon = item.icon;
                  const active = isActive(item.url);
                  
                  return (
                    <Link
                      key={item.title}
                      href={item.url}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex flex-col items-center justify-center gap-2 p-3 rounded-xl min-h-20 transition-all duration-200",
                        active 
                          ? "bg-primary/20 text-primary [text-shadow:0_0_8px_rgba(0,217,165,0.6)]" 
                          : "text-white/70 hover:text-white hover:bg-white/5"
                      )}
                      data-testid={`mobile-more-${item.title.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <div className={cn(
                        "flex items-center justify-center w-12 h-12 rounded-xl transition-all duration-200",
                        active ? "bg-primary/20 shadow-[0_0_15px_rgba(0,217,165,0.3)]" : "bg-white/10"
                      )}>
                        <Icon className="h-6 w-6" />
                      </div>
                      <span className="text-xs font-medium text-center leading-tight">{item.title}</span>
                    </Link>
                  );
                })}
              </div>
            </ScrollArea>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}

export function MobileHeader() {
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => setSearchOpen(!searchOpen)}
        className="flex items-center justify-center h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
        data-testid="mobile-search-toggle"
      >
        {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
      </button>
    </div>
  );
}
