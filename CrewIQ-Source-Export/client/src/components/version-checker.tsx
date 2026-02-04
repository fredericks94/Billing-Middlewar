import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

const VERSION_CHECK_INTERVAL = 60000; // Check every 60 seconds

export function VersionChecker() {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [currentVersion, setCurrentVersion] = useState<string | null>(null);

  useEffect(() => {
    const checkVersion = async () => {
      try {
        const response = await fetch("/api/version", { cache: "no-store" });
        if (response.ok) {
          const data = await response.json();
          if (currentVersion === null) {
            setCurrentVersion(data.version);
          } else if (data.version !== currentVersion) {
            setUpdateAvailable(true);
          }
        }
      } catch {
        // Ignore errors
      }
    };

    checkVersion();
    const interval = setInterval(checkVersion, VERSION_CHECK_INTERVAL);
    return () => clearInterval(interval);
  }, [currentVersion]);

  if (!updateAvailable) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 animate-in slide-in-from-bottom-4">
      <div className="bg-primary text-primary-foreground px-4 py-3 rounded-lg shadow-lg flex items-center gap-3">
        <span className="text-sm font-medium">New version available</span>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => window.location.reload()}
          className="gap-2"
          data-testid="btn-refresh-app"
        >
          <RefreshCw className="h-3 w-3" />
          Refresh
        </Button>
      </div>
    </div>
  );
}
