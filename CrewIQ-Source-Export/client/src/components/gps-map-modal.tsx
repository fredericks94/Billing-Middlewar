import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Navigation, Clock, AlertCircle, MapPinned, Loader2 } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, Polyline } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const clockInIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const jobSiteIcon = new L.Icon({
  iconUrl: "https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-green.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function calculateHaversineDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)}m`;
  }
  return `${km.toFixed(2)}km`;
}

interface GpsMapModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clockInLat: number | null;
  clockInLng: number | null;
  clockInAddress?: string | null;
  jobLat: number | null;
  jobLng: number | null;
  jobId?: string | null;
  jobName?: string | null;
  jobAddress?: string | null;
  employeeName?: string;
  clockInTime?: string;
}

export function GpsMapModal({
  open,
  onOpenChange,
  clockInLat,
  clockInLng,
  clockInAddress,
  jobLat,
  jobLng,
  jobId,
  jobName,
  jobAddress,
  employeeName,
  clockInTime,
}: GpsMapModalProps) {
  const { toast } = useToast();
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [localJobLat, setLocalJobLat] = useState<number | null>(jobLat);
  const [localJobLng, setLocalJobLng] = useState<number | null>(jobLng);
  
  const hasClockInCoords = clockInLat != null && clockInLng != null;
  const hasJobCoords = (localJobLat ?? jobLat) != null && (localJobLng ?? jobLng) != null;
  const hasBothCoords = hasClockInCoords && hasJobCoords;
  
  const effectiveJobLat = localJobLat ?? jobLat;
  const effectiveJobLng = localJobLng ?? jobLng;
  
  const handleGeocodeJob = async () => {
    if (!jobId) return;
    
    setIsGeocoding(true);
    try {
      const response = await apiRequest("POST", `/api/jobs/${jobId}/geocode`);
      const data = await response.json();
      
      if (data.success) {
        setLocalJobLat(data.lat);
        setLocalJobLng(data.lng);
        queryClient.invalidateQueries({ queryKey: ["/api/jobtread/cached-jobs"] });
        toast({
          title: "Location Set",
          description: `Job site location has been set from the address.`,
        });
      } else {
        toast({
          title: "Could not geocode",
          description: data.error || "Failed to get coordinates from address",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to geocode job address",
        variant: "destructive",
      });
    } finally {
      setIsGeocoding(false);
    }
  };

  const distance = hasBothCoords && effectiveJobLat && effectiveJobLng
    ? calculateHaversineDistance(clockInLat!, clockInLng!, effectiveJobLat, effectiveJobLng)
    : null;

  const center: [number, number] = hasClockInCoords
    ? [clockInLat!, clockInLng!]
    : hasJobCoords && effectiveJobLat && effectiveJobLng
    ? [effectiveJobLat, effectiveJobLng]
    : [-33.8688, 151.2093];

  const bounds = hasBothCoords && effectiveJobLat && effectiveJobLng
    ? L.latLngBounds(
        [clockInLat!, clockInLng!],
        [effectiveJobLat, effectiveJobLng]
      )
    : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" />
            GPS Clock-In Location
          </DialogTitle>
          <DialogDescription>
            {employeeName && `${employeeName}'s clock-in location`}
            {clockInTime && ` at ${clockInTime}`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!hasClockInCoords && (
            <div className="flex items-center gap-2 p-3 rounded-md bg-muted text-muted-foreground">
              <AlertCircle className="h-4 w-4" />
              <span className="text-sm">No GPS coordinates recorded for this clock-in</span>
            </div>
          )}

          {hasClockInCoords && (
            <div className="h-[300px] rounded-md overflow-hidden border">
              <MapContainer
                center={center}
                zoom={hasBothCoords ? 13 : 15}
                style={{ height: "100%", width: "100%" }}
                bounds={bounds}
                boundsOptions={{ padding: [50, 50] }}
              >
                <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                
                <Marker position={[clockInLat!, clockInLng!]} icon={clockInIcon}>
                  <Popup>
                    <div className="text-sm">
                      <strong>Clock-In Location</strong>
                      {clockInAddress && <p className="text-muted-foreground">{clockInAddress}</p>}
                      <p className="text-xs text-muted-foreground mt-1">
                        {clockInLat!.toFixed(6)}, {clockInLng!.toFixed(6)}
                      </p>
                    </div>
                  </Popup>
                </Marker>

                {hasJobCoords && effectiveJobLat && effectiveJobLng && (
                  <>
                    <Marker position={[effectiveJobLat, effectiveJobLng]} icon={jobSiteIcon}>
                      <Popup>
                        <div className="text-sm">
                          <strong>Job Site: {jobName || "Unknown"}</strong>
                          {jobAddress && <p className="text-muted-foreground">{jobAddress}</p>}
                          <p className="text-xs text-muted-foreground mt-1">
                            {effectiveJobLat.toFixed(6)}, {effectiveJobLng.toFixed(6)}
                          </p>
                        </div>
                      </Popup>
                    </Marker>
                    
                    <Polyline
                      positions={[
                        [clockInLat!, clockInLng!],
                        [effectiveJobLat, effectiveJobLng],
                      ]}
                      color="#3b82f6"
                      weight={2}
                      dashArray="5, 10"
                    />
                  </>
                )}
              </MapContainer>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <div className="h-3 w-3 rounded-full bg-blue-500" />
                Clock-In Location
              </div>
              {hasClockInCoords ? (
                <div className="text-sm text-muted-foreground">
                  {clockInAddress || `${clockInLat!.toFixed(6)}, ${clockInLng!.toFixed(6)}`}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground">Not recorded</div>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium">
                <div className="h-3 w-3 rounded-full bg-green-500" />
                Job Site
              </div>
              {hasJobCoords && effectiveJobLat && effectiveJobLng ? (
                <div className="text-sm text-muted-foreground">
                  {jobAddress || jobName || `${effectiveJobLat.toFixed(6)}, ${effectiveJobLng.toFixed(6)}`}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-sm text-muted-foreground">No job coordinates</div>
                  {jobId && jobAddress && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleGeocodeJob}
                      disabled={isGeocoding}
                      data-testid="button-set-from-address"
                    >
                      {isGeocoding ? (
                        <>
                          <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                          Setting...
                        </>
                      ) : (
                        <>
                          <MapPinned className="h-3 w-3 mr-1" />
                          Set from Address
                        </>
                      )}
                    </Button>
                  )}
                </div>
              )}
            </div>
          </div>

          {distance !== null && (
            <div className="flex items-center justify-between p-3 rounded-md bg-muted">
              <div className="flex items-center gap-2">
                <Navigation className="h-4 w-4" />
                <span className="text-sm font-medium">Distance from Job Site</span>
              </div>
              <Badge variant={distance > 0.5 ? "destructive" : "default"}>
                {formatDistance(distance)}
              </Badge>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
