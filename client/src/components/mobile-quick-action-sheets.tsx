import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Clock, Camera, Receipt, ClipboardList, Bell, HelpCircle } from "lucide-react";

interface QuickActionButtonProps {
  icon: typeof Clock;
  testId: string;
  href: string;
  label: string;
}

function QuickActionButton({ icon: Icon, testId, href, label }: QuickActionButtonProps) {
  return (
    <Link href={href}>
      <Button 
        size="icon" 
        className="h-9 w-9 rounded-full bg-primary text-primary-foreground neon-glow-sm hover:scale-105 transition-transform active:scale-95"
        data-testid={testId}
        aria-label={label}
      >
        <Icon className="h-5 w-5" />
      </Button>
    </Link>
  );
}

export function MobileQuickActionToolbar() {
  return (
    <div className="flex items-center gap-1.5 md:hidden">
      <QuickActionButton 
        icon={Clock} 
        testId="mobile-quick-clock" 
        href="/time-clock"
        label="Time Clock"
      />

      <QuickActionButton 
        icon={Receipt} 
        testId="mobile-quick-receipts" 
        href="/receipts"
        label="Receipts"
      />

      <QuickActionButton 
        icon={ClipboardList} 
        testId="mobile-quick-dailylog" 
        href="/daily-logs"
        label="Job Logs"
      />

      <QuickActionButton 
        icon={Bell} 
        testId="mobile-quick-notifications" 
        href="/notifications"
        label="Notifications"
      />

      <QuickActionButton 
        icon={HelpCircle} 
        testId="mobile-quick-help" 
        href="/help-desk"
        label="Help Desk"
      />
    </div>
  );
}
