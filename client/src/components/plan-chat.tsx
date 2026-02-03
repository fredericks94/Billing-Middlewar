import { useState, useRef, useEffect, useCallback } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  MessageSquare,
  Send,
  ChevronRight,
  ChevronLeft,
  Loader2,
  Sparkles,
  User,
  Bot,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  highlights?: string[];
}

interface ScopeItem {
  id: number;
  jobId: string;
  parentId?: number | null;
  sortOrder?: number;
  code?: string | null;
  name: string;
  trade?: string | null;
  category?: string | null;
  tradeColor?: string | null;
  unit?: string | null;
  aiQuantity?: number | null;
  aiConfidence?: number | null;
  validatedQuantity?: number | null;
  finalQuantity?: number | null;
  scopeDescription?: string | null;
  scopeNotes?: string | null;
  defaultUnitCost?: number | null;
  defaultMarginPercent?: number | null;
  status: "proposed" | "in_takeoff" | "validated" | "budgeted" | "locked";
  isFromAi?: boolean;
  isManuallyAdded?: boolean;
  isDeleted?: boolean;
  createdAt: string;
  updatedAt: string;
}

interface PlanChatProps {
  jobId: string;
  scopeItems: ScopeItem[];
  scopeAnalysis: any;
  onHighlightRoom?: (roomName: string) => void;
  className?: string;
}

const SUGGESTED_QUESTIONS = [
  "What's the total ceiling area?",
  "List all bedrooms",
  "What's the wall area for kitchen?",
  "How many rooms are there?",
  "What materials are needed?",
  "What's the total cornice length?",
  "List all rooms with dimensions",
  "What's on the first floor?",
];

const SESSION_STORAGE_KEY = "plan-chat-history";

function generateMessageId(): string {
  return `msg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
}

export function PlanChat({
  jobId,
  scopeItems,
  scopeAnalysis,
  onHighlightRoom,
  className,
}: PlanChatProps) {
  const [isOpen, setIsOpen] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const stored = sessionStorage.getItem(`${SESSION_STORAGE_KEY}-${jobId}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.map((msg: any) => ({
          ...msg,
          timestamp: new Date(msg.timestamp),
        }));
      }
    } catch {
    }
    return [];
  });
  const [inputValue, setInputValue] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      sessionStorage.setItem(
        `${SESSION_STORAGE_KEY}-${jobId}`,
        JSON.stringify(messages)
      );
    } catch {
    }
  }, [messages, jobId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await apiRequest("POST", `/api/jobs/${jobId}/plan-chat`, {
        message,
      });
      return response.json();
    },
    onSuccess: (data) => {
      const assistantMessage: ChatMessage = {
        id: generateMessageId(),
        role: "assistant",
        content: data.response,
        timestamp: new Date(),
        highlights: data.highlights,
      };
      setMessages((prev) => [...prev, assistantMessage]);

      if (data.highlights && data.highlights.length > 0 && onHighlightRoom) {
        data.highlights.forEach((room: string) => onHighlightRoom(room));
      }
    },
    onError: (error) => {
      const errorMessage: ChatMessage = {
        id: generateMessageId(),
        role: "assistant",
        content: "Sorry, I encountered an error processing your question. Please try again.",
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    },
  });

  const handleSend = useCallback(() => {
    const trimmedInput = inputValue.trim();
    if (!trimmedInput || chatMutation.isPending) return;

    const userMessage: ChatMessage = {
      id: generateMessageId(),
      role: "user",
      content: trimmedInput,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInputValue("");
    chatMutation.mutate(trimmedInput);
  }, [inputValue, chatMutation]);

  const handleKeyPress = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const handleSuggestedQuestion = useCallback(
    (question: string) => {
      setInputValue(question);
      setTimeout(() => {
        const userMessage: ChatMessage = {
          id: generateMessageId(),
          role: "user",
          content: question,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, userMessage]);
        chatMutation.mutate(question);
      }, 100);
    },
    [chatMutation]
  );

  const clearHistory = useCallback(() => {
    setMessages([]);
    sessionStorage.removeItem(`${SESSION_STORAGE_KEY}-${jobId}`);
  }, [jobId]);

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  if (!isOpen) {
    return (
      <Button
        variant="outline"
        size="icon"
        className={cn(
          "fixed right-4 bottom-4 z-50 h-12 w-12 rounded-full shadow-lg",
          className
        )}
        onClick={() => setIsOpen(true)}
        data-testid="button-open-chat"
      >
        <MessageSquare className="h-5 w-5" />
      </Button>
    );
  }

  return (
    <Card
      className={cn(
        "flex flex-col h-full border-l bg-background",
        className
      )}
      data-testid="plan-chat-panel"
    >
      <CardHeader className="flex flex-row items-center justify-between gap-2 py-3 px-4 border-b">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <CardTitle className="text-sm font-medium">Plan Assistant</CardTitle>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearHistory}
              className="h-7 px-2 text-xs text-muted-foreground"
              data-testid="button-clear-chat"
            >
              Clear
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            onClick={() => setIsOpen(false)}
            data-testid="button-close-chat"
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="flex-1 flex flex-col p-0 overflow-hidden">
        <ScrollArea className="flex-1 p-4" ref={scrollRef}>
          {messages.length === 0 ? (
            <div className="space-y-4">
              <div className="text-center text-muted-foreground text-sm py-4">
                <Bot className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>Ask me anything about your construction plans!</p>
                <p className="text-xs mt-1">I can help with areas, quantities, and room details.</p>
              </div>

              <div className="space-y-2">
                <p className="text-xs text-muted-foreground font-medium px-1">
                  Try asking:
                </p>
                <div className="flex flex-wrap gap-2">
                  {SUGGESTED_QUESTIONS.slice(0, 6).map((question, index) => (
                    <Badge
                      key={index}
                      variant="outline"
                      className="cursor-pointer hover-elevate text-xs py-1 px-2"
                      onClick={() => handleSuggestedQuestion(question)}
                      data-testid={`chip-suggestion-${index}`}
                    >
                      {question}
                    </Badge>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "flex gap-2",
                    message.role === "user" ? "justify-end" : "justify-start"
                  )}
                  data-testid={`message-${message.role}-${message.id}`}
                >
                  {message.role === "assistant" && (
                    <div className="flex-shrink-0 h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center">
                      <Bot className="h-4 w-4 text-primary" />
                    </div>
                  )}
                  <div
                    className={cn(
                      "max-w-[85%] rounded-lg px-3 py-2 text-sm",
                      message.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted"
                    )}
                  >
                    <p className="whitespace-pre-wrap">{message.content}</p>
                    {message.highlights && message.highlights.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-2">
                        {message.highlights.map((room, idx) => (
                          <Badge
                            key={idx}
                            variant="secondary"
                            className="text-xs cursor-pointer"
                            onClick={() => onHighlightRoom?.(room)}
                            data-testid={`highlight-room-${idx}`}
                          >
                            {room}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <span className="text-[10px] opacity-60 mt-1 block">
                      {formatTime(message.timestamp)}
                    </span>
                  </div>
                  {message.role === "user" && (
                    <div className="flex-shrink-0 h-7 w-7 rounded-full bg-primary flex items-center justify-center">
                      <User className="h-4 w-4 text-primary-foreground" />
                    </div>
                  )}
                </div>
              ))}

              {chatMutation.isPending && (
                <div className="flex gap-2 justify-start" data-testid="typing-indicator">
                  <div className="flex-shrink-0 h-7 w-7 rounded-full bg-primary/10 flex items-center justify-center">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                  <div className="bg-muted rounded-lg px-3 py-2">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </ScrollArea>

        {messages.length > 0 && (
          <div className="px-4 py-2 border-t">
            <div className="flex flex-wrap gap-1">
              {SUGGESTED_QUESTIONS.slice(0, 4).map((question, index) => (
                <Badge
                  key={index}
                  variant="outline"
                  className="cursor-pointer hover-elevate text-xs py-0.5 px-2"
                  onClick={() => handleSuggestedQuestion(question)}
                  data-testid={`chip-quick-${index}`}
                >
                  {question}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="p-3 border-t">
          <div className="flex gap-2">
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask about your plans..."
              disabled={chatMutation.isPending}
              className="flex-1"
              data-testid="input-chat-message"
            />
            <Button
              size="icon"
              onClick={handleSend}
              disabled={!inputValue.trim() || chatMutation.isPending}
              data-testid="button-send-message"
            >
              {chatMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default PlanChat;
