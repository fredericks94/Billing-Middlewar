import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  getPendingEntries, 
  getPendingEntriesCount, 
  markAsSynced, 
  markAsError,
  deleteSyncedEntries,
  type OfflineTimeEntry 
} from '@/lib/offline-storage';
import { apiRequest } from '@/lib/queryClient';

interface UseOfflineSyncResult {
  isOnline: boolean;
  pendingEntriesCount: number;
  isSyncing: boolean;
  lastSyncTime: Date | null;
  syncError: string | null;
  syncNow: () => Promise<void>;
  refreshPendingCount: () => Promise<void>;
}

export function useOfflineSync(): UseOfflineSyncResult {
  const [isOnline, setIsOnline] = useState(() => 
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [pendingEntriesCount, setPendingEntriesCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  
  const syncInProgressRef = useRef(false);

  const refreshPendingCount = useCallback(async () => {
    try {
      const count = await getPendingEntriesCount();
      setPendingEntriesCount(count);
    } catch (error) {
      console.error('Failed to get pending entries count:', error);
    }
  }, []);

  const syncEntry = async (entry: OfflineTimeEntry): Promise<boolean> => {
    if (!entry.id) return false;

    try {
      if (entry.clockOutTime) {
        const clockInResponse = await apiRequest('POST', '/api/time-entries/clock-in', {
          employeeId: entry.employeeId,
          jobId: entry.jobId,
          jobName: entry.jobName,
          task: entry.task,
          clockInLat: entry.gpsLocation?.clockInLat,
          clockInLng: entry.gpsLocation?.clockInLng,
          clockInAddress: entry.gpsLocation?.clockInAddress,
          geofenceStatusIn: entry.geofenceData?.geofenceStatusIn,
          geofenceDistanceInMeters: entry.geofenceData?.geofenceDistanceInMeters,
          offlineClockInTime: entry.clockInTime,
        });

        if (!clockInResponse.ok) {
          throw new Error('Failed to sync clock-in');
        }

        const timeEntry = await clockInResponse.json();

        const clockOutResponse = await apiRequest('POST', `/api/time-entries/clock-out/${timeEntry.id}`, {
          clockOutLat: entry.gpsLocation?.clockOutLat,
          clockOutLng: entry.gpsLocation?.clockOutLng,
          clockOutAddress: entry.gpsLocation?.clockOutAddress,
          breakMinutes: entry.breakMinutes,
          notes: entry.notes,
          geofenceStatusOut: entry.geofenceData?.geofenceStatusOut,
          geofenceDistanceOutMeters: entry.geofenceData?.geofenceDistanceOutMeters,
          offlineClockOutTime: entry.clockOutTime,
        });

        if (!clockOutResponse.ok) {
          throw new Error('Failed to sync clock-out');
        }
      } else {
        const response = await apiRequest('POST', '/api/time-entries/clock-in', {
          employeeId: entry.employeeId,
          jobId: entry.jobId,
          jobName: entry.jobName,
          task: entry.task,
          clockInLat: entry.gpsLocation?.clockInLat,
          clockInLng: entry.gpsLocation?.clockInLng,
          clockInAddress: entry.gpsLocation?.clockInAddress,
          geofenceStatusIn: entry.geofenceData?.geofenceStatusIn,
          geofenceDistanceInMeters: entry.geofenceData?.geofenceDistanceInMeters,
          offlineClockInTime: entry.clockInTime,
        });

        if (!response.ok) {
          throw new Error('Failed to sync clock-in');
        }
      }

      await markAsSynced(entry.id);
      return true;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown sync error';
      await markAsError(entry.id, errorMessage);
      console.error(`Failed to sync entry ${entry.id}:`, error);
      return false;
    }
  };

  const syncNow = useCallback(async () => {
    if (syncInProgressRef.current || !isOnline) {
      return;
    }

    syncInProgressRef.current = true;
    setIsSyncing(true);
    setSyncError(null);

    try {
      const pendingEntries = await getPendingEntries();
      
      if (pendingEntries.length === 0) {
        setLastSyncTime(new Date());
        return;
      }

      let successCount = 0;
      let failCount = 0;

      for (const entry of pendingEntries) {
        const success = await syncEntry(entry);
        if (success) {
          successCount++;
        } else {
          failCount++;
        }
      }

      await deleteSyncedEntries();

      await refreshPendingCount();

      setLastSyncTime(new Date());

      if (failCount > 0) {
        setSyncError(`${failCount} of ${pendingEntries.length} entries failed to sync`);
      }

      console.log(`[OfflineSync] Synced ${successCount} entries, ${failCount} failed`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Sync failed';
      setSyncError(errorMessage);
      console.error('[OfflineSync] Sync error:', error);
    } finally {
      setIsSyncing(false);
      syncInProgressRef.current = false;
    }
  }, [isOnline, refreshPendingCount]);

  useEffect(() => {
    const handleOnline = () => {
      console.log('[OfflineSync] Back online');
      setIsOnline(true);
    };

    const handleOffline = () => {
      console.log('[OfflineSync] Gone offline');
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  useEffect(() => {
    if (isOnline) {
      const timeoutId = setTimeout(() => {
        syncNow();
      }, 2000);
      
      return () => clearTimeout(timeoutId);
    }
  }, [isOnline, syncNow]);

  useEffect(() => {
    refreshPendingCount();
    
    const intervalId = setInterval(refreshPendingCount, 30000);
    
    return () => clearInterval(intervalId);
  }, [refreshPendingCount]);

  return {
    isOnline,
    pendingEntriesCount,
    isSyncing,
    lastSyncTime,
    syncError,
    syncNow,
    refreshPendingCount,
  };
}
