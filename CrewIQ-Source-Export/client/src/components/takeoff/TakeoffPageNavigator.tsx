import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
} from "lucide-react";

interface TakeoffPageNavigatorProps {
  currentPage: number;
  pageCount: number;
  pageDropdownOpen: boolean;
  onPageChange: (page: number) => void;
  onDropdownOpenChange: (open: boolean) => void;
}

export default function TakeoffPageNavigator({
  currentPage,
  pageCount,
  pageDropdownOpen,
  onPageChange,
  onDropdownOpenChange,
}: TakeoffPageNavigatorProps) {
  return (
    <div className="flex items-center gap-1">
      <Button
        data-testid="button-prev-page"
        size="icon"
        variant="ghost"
        onClick={() => onPageChange(Math.max(1, currentPage - 1))}
        disabled={currentPage <= 1}
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Popover open={pageDropdownOpen} onOpenChange={onDropdownOpenChange}>
        <PopoverTrigger asChild>
          <Button
            data-testid="button-page-dropdown"
            variant="outline"
            size="sm"
            className="h-8 w-24 justify-between text-xs"
          >
            {currentPage} / {pageCount}
            <ChevronsUpDown className="ml-1 h-3 w-3 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-48 p-0" align="center">
          <Command>
            <CommandInput placeholder="Go to page..." data-testid="input-page-search" />
            <CommandList>
              <CommandEmpty>No page found.</CommandEmpty>
              <CommandGroup>
                {Array.from({ length: pageCount }, (_, i) => i + 1).map((page) => (
                  <CommandItem
                    key={page}
                    value={`Page ${page}`}
                    onSelect={() => {
                      onPageChange(page);
                      onDropdownOpenChange(false);
                    }}
                    data-testid={`page-option-${page}`}
                  >
                    Page {page}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      <Button
        data-testid="button-next-page"
        size="icon"
        variant="ghost"
        onClick={() => onPageChange(Math.min(pageCount, currentPage + 1))}
        disabled={currentPage >= pageCount}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}

export type { TakeoffPageNavigatorProps };
