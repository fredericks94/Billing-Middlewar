import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useQuery } from "@tanstack/react-query";
import { Braces, FunctionSquare, Loader2 } from "lucide-react";

interface TakeoffParameter {
  id: number;
  jobId: string;
  name: string;
  paramType: string;
  value: number;
  unit: string;
  category?: string;
  tradeColor?: string;
}

interface ParameterPickerProps {
  jobId: string;
  onSelect: (parameterRef: string) => void;
  triggerClassName?: string;
}

const BUILT_IN_REFS = [
  { name: "Parent Quantity", description: "Quantity from parent cost group" },
  { name: "quantity", description: "Current item quantity" },
  { name: "unitCost", description: "Current item unit cost" },
  { name: "unitPrice", description: "Current item unit price" },
  { name: "marginPercent", description: "Current item margin %" },
];

export function ParameterPicker({ jobId, onSelect, triggerClassName }: ParameterPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const { data: parameters = [], isLoading } = useQuery<TakeoffParameter[]>({
    queryKey: ["/api/jobs", jobId, "takeoff-parameters"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/takeoff-parameters`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: open,
  });

  const filteredParameters = useMemo(() => {
    if (!search) return parameters;
    const lower = search.toLowerCase();
    return parameters.filter(p => 
      p.name.toLowerCase().includes(lower) || 
      (p.category?.toLowerCase().includes(lower))
    );
  }, [parameters, search]);

  const filteredBuiltIns = useMemo(() => {
    if (!search) return BUILT_IN_REFS;
    const lower = search.toLowerCase();
    return BUILT_IN_REFS.filter(r => 
      r.name.toLowerCase().includes(lower) || 
      r.description.toLowerCase().includes(lower)
    );
  }, [search]);

  const handleSelect = (name: string) => {
    onSelect(`{${name}}`);
    setOpen(false);
    setSearch("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={triggerClassName || "h-7 w-7"}
          data-testid="button-parameter-picker"
          title="Insert parameter reference"
        >
          <Braces className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="start">
        <Command>
          <CommandInput
            placeholder="Search parameters..."
            value={search}
            onValueChange={setSearch}
            data-testid="input-parameter-search"
          />
          <CommandList>
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                <CommandEmpty>No parameters found.</CommandEmpty>
                
                {filteredParameters.length > 0 && (
                  <CommandGroup heading="Takeoff Parameters">
                    {filteredParameters.map((param) => (
                      <CommandItem
                        key={param.id}
                        value={param.name}
                        onSelect={() => handleSelect(param.name)}
                        className="flex items-center gap-2"
                        data-testid={`param-option-${param.id}`}
                      >
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: param.tradeColor || "#6B7280" }}
                        />
                        <span className="flex-1 truncate">{param.name}</span>
                        <Badge variant="outline" className="text-xs">
                          {param.value.toFixed(1)} {param.unit}
                        </Badge>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                )}

                {filteredBuiltIns.length > 0 && (
                  <>
                    {filteredParameters.length > 0 && <CommandSeparator />}
                    <CommandGroup heading="Built-in References">
                      {filteredBuiltIns.map((ref) => (
                        <CommandItem
                          key={ref.name}
                          value={ref.name}
                          onSelect={() => handleSelect(ref.name)}
                          className="flex items-center gap-2"
                          data-testid={`builtin-option-${ref.name.replace(/\s+/g, "-")}`}
                        >
                          <FunctionSquare className="h-4 w-4 text-muted-foreground" />
                          <span className="flex-1">{`{${ref.name}}`}</span>
                          <span className="text-xs text-muted-foreground truncate max-w-[100px]">
                            {ref.description}
                          </span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </>
                )}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

interface FormulaInputWithPickerProps {
  jobId: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  inputId?: string;
}

export function FormulaInputWithPicker({
  jobId,
  value,
  onChange,
  placeholder = "e.g., {Living Room} + {Bedroom 1}",
  className,
  inputId,
}: FormulaInputWithPickerProps) {
  const handleParameterSelect = (paramRef: string) => {
    onChange(value + paramRef);
  };

  return (
    <div className="flex items-center gap-1">
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 ${className || ""}`}
        data-testid={inputId || "input-formula"}
      />
      <ParameterPicker
        jobId={jobId}
        onSelect={handleParameterSelect}
      />
    </div>
  );
}
