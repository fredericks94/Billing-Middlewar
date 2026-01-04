import { useQuery } from "@tanstack/react-query";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent } from "@/components/ui/card";
import { Maximize2, Ruler, Calendar, Loader2, FileText, ArrowRight } from "lucide-react";
import { useLocation } from "wouter";

interface TakeoffDetailSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  takeoffId: number | null;
  jobId: string;
}

interface MeasurementData {
  id: number;
  name: string;
  measurementType: string;
  value: number;
  unit: string;
}

export function TakeoffDetailSheet({ open, onOpenChange, takeoffId, jobId }: TakeoffDetailSheetProps) {
  const [, setLocation] = useLocation();

  const { data: takeoff, isLoading } = useQuery<{
    id: number;
    name: string;
    createdAt: string;
    planFilePath?: string;
    measurements: MeasurementData[];
  }>({
    queryKey: ["/api/takeoffs", takeoffId],
    queryFn: async () => {
      const res = await fetch(`/api/takeoffs/${takeoffId}`);
      if (!res.ok) throw new Error("Failed to fetch takeoff");
      return res.json();
    },
    enabled: !!takeoffId && open,
  });

  const handleOpenFullScreen = () => {
    onOpenChange(false);
    setLocation(`/takeoffs/${takeoffId}`);
  };

  if (!takeoffId) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-hidden flex flex-col">
        <SheetHeader className="flex-shrink-0">
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 min-w-0">
              <SheetTitle className="text-lg truncate">{takeoff?.name || "Takeoff Details"}</SheetTitle>
              <SheetDescription className="flex items-center gap-2 mt-1">
                <Calendar className="h-3 w-3" />
                Created {takeoff?.createdAt ? new Date(takeoff.createdAt).toLocaleDateString() : "..."}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        {isLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : (
          <ScrollArea className="flex-1 mt-4">
            <div className="space-y-4 pr-4">
              {takeoff?.planFilePath && (
                <Card className="bg-muted/50">
                  <CardContent className="p-4 flex items-center gap-3">
                    <FileText className="h-5 w-5 text-primary" />
                    <div className="flex-1">
                      <p className="text-sm font-medium">Plan Uploaded</p>
                      <p className="text-xs text-muted-foreground">Click below to view and measure</p>
                    </div>
                  </CardContent>
                </Card>
              )}

              <div className="space-y-2">
                <h3 className="font-medium flex items-center gap-2">
                  <Ruler className="h-4 w-4 text-primary" />
                  Measurements ({takeoff?.measurements?.length || 0})
                </h3>
                
                {takeoff?.measurements && takeoff.measurements.length > 0 ? (
                  <div className="space-y-2">
                    {takeoff.measurements.slice(0, 5).map((m) => (
                      <Card key={m.id} className="overflow-hidden">
                        <CardContent className="p-3 flex items-center justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-sm truncate">{m.name || "Unnamed"}</p>
                            <p className="text-xs text-muted-foreground">{m.measurementType}</p>
                          </div>
                          <Badge variant="secondary">
                            {m.value?.toFixed(2) || "N/A"} {m.unit || ""}
                          </Badge>
                        </CardContent>
                      </Card>
                    ))}
                    {takeoff.measurements.length > 5 && (
                      <p className="text-xs text-muted-foreground text-center">
                        +{takeoff.measurements.length - 5} more measurements
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    No measurements yet. Open full view to add measurements.
                  </div>
                )}
              </div>

              <Button 
                className="w-full" 
                onClick={handleOpenFullScreen}
                data-testid="button-fullscreen-takeoff"
              >
                <Maximize2 className="h-4 w-4 mr-2" />
                Open Full Takeoff View
                <ArrowRight className="h-4 w-4 ml-2" />
              </Button>
            </div>
          </ScrollArea>
        )}
      </SheetContent>
    </Sheet>
  );
}
