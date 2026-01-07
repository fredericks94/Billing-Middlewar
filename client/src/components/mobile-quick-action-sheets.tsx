import { useState, lazy, Suspense } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Loader2, Clock, Camera, Receipt, ClipboardList, Bell, HelpCircle, X } from "lucide-react";

const TimeClockPage = lazy(() => import("@/pages/time-clock"));
const UploadInvoicePage = lazy(() => import("@/pages/upload-invoice"));
const DailyLogsPage = lazy(() => import("@/pages/daily-logs"));
const ReviewQueue = lazy(() => import("@/pages/review-queue"));
const MessagesPage = lazy(() => import("@/pages/messages"));

function SheetLoader() {
  return (
    <div className="flex items-center justify-center h-64">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  );
}

interface QuickActionSheetProps {
  icon: typeof Clock;
  testId: string;
  title: string;
  children: React.ReactNode;
}

function QuickActionSheet({ icon: Icon, testId, title, children }: QuickActionSheetProps) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button 
          size="icon" 
          className="h-9 w-9 rounded-full bg-primary text-primary-foreground neon-glow-sm hover:scale-105 transition-transform active:scale-95"
          data-testid={testId}
        >
          <Icon className="h-5 w-5" />
        </Button>
      </SheetTrigger>
      <SheetContent 
        side="right" 
        className="w-full sm:max-w-lg p-0 border-l-0 overflow-hidden"
      >
        <SheetHeader className="px-4 py-3 border-b bg-sidebar sticky top-0 z-10">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-lg font-semibold text-foreground">{title}</SheetTitle>
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => setOpen(false)}
              className="h-8 w-8"
              data-testid="button-close-sheet"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
        </SheetHeader>
        <div className="overflow-y-auto h-[calc(100vh-60px)]">
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}

export function MobileQuickActionToolbar() {
  return (
    <div className="flex items-center gap-1.5 md:hidden">
      <QuickActionSheet icon={Clock} testId="mobile-quick-clock" title="Time Clock">
        <Suspense fallback={<SheetLoader />}>
          <div className="mobile-sheet-content">
            <TimeClockPage />
          </div>
        </Suspense>
      </QuickActionSheet>

      <QuickActionSheet icon={Camera} testId="mobile-quick-upload" title="Upload Invoice">
        <Suspense fallback={<SheetLoader />}>
          <div className="mobile-sheet-content">
            <UploadInvoicePage />
          </div>
        </Suspense>
      </QuickActionSheet>

      <QuickActionSheet icon={Receipt} testId="mobile-quick-receipts" title="Record Expense">
        <Suspense fallback={<SheetLoader />}>
          <div className="mobile-sheet-content">
            <UploadInvoicePage />
          </div>
        </Suspense>
      </QuickActionSheet>

      <QuickActionSheet icon={ClipboardList} testId="mobile-quick-dailylog" title="Job Logs">
        <Suspense fallback={<SheetLoader />}>
          <div className="mobile-sheet-content">
            <DailyLogsPage />
          </div>
        </Suspense>
      </QuickActionSheet>

      <QuickActionSheet icon={Bell} testId="mobile-quick-notifications" title="Review Queue">
        <Suspense fallback={<SheetLoader />}>
          <div className="mobile-sheet-content">
            <ReviewQueue />
          </div>
        </Suspense>
      </QuickActionSheet>

      <QuickActionSheet icon={HelpCircle} testId="mobile-quick-help" title="Messages">
        <Suspense fallback={<SheetLoader />}>
          <div className="mobile-sheet-content">
            <MessagesPage />
          </div>
        </Suspense>
      </QuickActionSheet>
    </div>
  );
}
