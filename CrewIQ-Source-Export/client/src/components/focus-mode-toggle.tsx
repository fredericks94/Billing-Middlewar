import { Eye, EyeOff, Moon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { useFocusMode } from "@/contexts/focus-mode-context";
import { cn } from "@/lib/utils";

export function FocusModeToggle() {
  const { isFocusMode, dimLevel, toggleFocusMode, setDimLevel } = useFocusMode();

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button 
          variant="ghost" 
          size="icon" 
          data-testid="button-focus-mode"
          className={cn(
            "relative",
            isFocusMode && "text-primary"
          )}
        >
          {isFocusMode ? (
            <EyeOff className="h-4 w-4" />
          ) : (
            <Eye className="h-4 w-4" />
          )}
          {isFocusMode && (
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-primary rounded-full animate-pulse" />
          )}
          <span className="sr-only">Focus mode</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Moon className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm font-medium">Focus Mode</span>
            </div>
            <Button 
              size="sm" 
              variant={isFocusMode ? "default" : "outline"}
              onClick={toggleFocusMode}
              data-testid="button-toggle-focus"
            >
              {isFocusMode ? "On" : "Off"}
            </Button>
          </div>
          
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Dim Level</span>
              <span className="font-mono text-xs">{dimLevel}%</span>
            </div>
            <Slider
              value={[dimLevel]}
              onValueChange={([value]) => setDimLevel(value)}
              min={10}
              max={70}
              step={5}
              className="w-full"
              data-testid="slider-dim-level"
            />
          </div>
          
          <p className="text-xs text-muted-foreground">
            Dims the screen to reduce eye strain. Great for late night work.
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}
