import { useOfflineSync } from '@/hooks/use-offline-sync';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { WifiOff, RefreshCw, CloudOff, Cloud, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface OfflineIndicatorProps {
  className?: string;
  showPendingCount?: boolean;
  compact?: boolean;
}

export function OfflineIndicator({ 
  className, 
  showPendingCount = true,
  compact = false 
}: OfflineIndicatorProps) {
  const { 
    isOnline, 
    pendingEntriesCount, 
    isSyncing, 
    syncNow,
    syncError 
  } = useOfflineSync();

  if (isOnline && pendingEntriesCount === 0 && !isSyncing) {
    return null;
  }

  if (compact) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div 
            className={cn(
              "flex items-center gap-1",
              className
            )}
            data-testid="offline-indicator-compact"
          >
            {!isOnline ? (
              <Badge 
                variant="destructive" 
                className="gap-1 text-xs"
                data-testid="badge-offline"
              >
                <WifiOff className="h-3 w-3" />
                Offline
              </Badge>
            ) : isSyncing ? (
              <Badge 
                variant="secondary" 
                className="gap-1 text-xs"
                data-testid="badge-syncing"
              >
                <Loader2 className="h-3 w-3 animate-spin" />
                Syncing
              </Badge>
            ) : pendingEntriesCount > 0 ? (
              <Badge 
                variant="outline" 
                className="gap-1 text-xs border-amber-500 text-amber-600 dark:text-amber-400"
                data-testid="badge-pending"
              >
                <CloudOff className="h-3 w-3" />
                {pendingEntriesCount}
              </Badge>
            ) : null}
          </div>
        </TooltipTrigger>
        <TooltipContent>
          {!isOnline ? (
            <p>You are offline. Time entries will sync when you reconnect.</p>
          ) : isSyncing ? (
            <p>Syncing offline entries...</p>
          ) : pendingEntriesCount > 0 ? (
            <p>{pendingEntriesCount} entries waiting to sync</p>
          ) : (
            <p>All entries synced</p>
          )}
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div 
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-md text-sm",
        !isOnline 
          ? "bg-destructive/10 text-destructive border border-destructive/20" 
          : syncError 
            ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
            : "bg-muted text-muted-foreground border border-border",
        className
      )}
      data-testid="offline-indicator"
    >
      {!isOnline ? (
        <>
          <WifiOff className="h-4 w-4 shrink-0" />
          <span className="font-medium">You are offline</span>
          {showPendingCount && pendingEntriesCount > 0 && (
            <Badge 
              variant="secondary" 
              className="ml-auto"
              data-testid="badge-pending-count"
            >
              {pendingEntriesCount} pending
            </Badge>
          )}
        </>
      ) : isSyncing ? (
        <>
          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
          <span>Syncing offline entries...</span>
        </>
      ) : pendingEntriesCount > 0 ? (
        <>
          <CloudOff className="h-4 w-4 shrink-0" />
          <span>
            {pendingEntriesCount} {pendingEntriesCount === 1 ? 'entry' : 'entries'} to sync
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => syncNow()}
            className="ml-auto gap-1"
            data-testid="button-sync-now"
          >
            <RefreshCw className="h-3 w-3" />
            Sync Now
          </Button>
        </>
      ) : syncError ? (
        <>
          <CloudOff className="h-4 w-4 shrink-0" />
          <span className="truncate">{syncError}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => syncNow()}
            className="ml-auto gap-1"
            data-testid="button-retry-sync"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </Button>
        </>
      ) : (
        <>
          <Cloud className="h-4 w-4 shrink-0" />
          <span>All entries synced</span>
        </>
      )}
    </div>
  );
}

export function OfflineBanner({ className }: { className?: string }) {
  const { isOnline, pendingEntriesCount, isSyncing } = useOfflineSync();

  if (isOnline && pendingEntriesCount === 0 && !isSyncing) {
    return null;
  }

  return (
    <div 
      className={cn(
        "w-full py-2 px-4 text-center text-sm font-medium animate-fade-in",
        !isOnline 
          ? "bg-destructive text-destructive-foreground" 
          : "bg-amber-500 text-white",
        className
      )}
      data-testid="offline-banner"
    >
      {!isOnline ? (
        <span className="flex items-center justify-center gap-2">
          <WifiOff className="h-4 w-4" />
          You are offline. Time entries will be saved locally and synced when you reconnect.
          {pendingEntriesCount > 0 && ` (${pendingEntriesCount} pending)`}
        </span>
      ) : isSyncing ? (
        <span className="flex items-center justify-center gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          Syncing {pendingEntriesCount} offline {pendingEntriesCount === 1 ? 'entry' : 'entries'}...
        </span>
      ) : (
        <span className="flex items-center justify-center gap-2">
          <CloudOff className="h-4 w-4" />
          {pendingEntriesCount} {pendingEntriesCount === 1 ? 'entry' : 'entries'} waiting to sync
        </span>
      )}
    </div>
  );
}
