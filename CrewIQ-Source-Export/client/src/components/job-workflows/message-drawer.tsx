import { useState, useRef, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  MessageCircle,
  Send,
  User,
  Building2,
  Truck,
  Users,
  X,
  Loader2,
} from "lucide-react";
import type { JobMessage } from "@shared/schema";

interface MessageDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  jobId: number | string;
  jobName: string;
}

const CHANNELS = [
  { value: "internal", label: "Internal", icon: Users, description: "Team messages only" },
  { value: "client", label: "Client", icon: Building2, description: "Visible to client" },
  { value: "vendor", label: "Vendor", icon: Truck, description: "Visible to vendor" },
];

function formatMessageTime(date: string | Date | null | undefined): string {
  if (!date) return "";
  const d = new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  
  return d.toLocaleDateString("en-AU", {
    day: "2-digit",
    month: "short",
  });
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function MessageDrawer({
  open,
  onOpenChange,
  jobId,
  jobName,
}: MessageDrawerProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [activeChannel, setActiveChannel] = useState("internal");
  const [drafts, setDrafts] = useState<Record<string, string>>({ internal: "", client: "", vendor: "" });
  const scrollRefInternal = useRef<HTMLDivElement>(null);
  const scrollRefClient = useRef<HTMLDivElement>(null);
  const scrollRefVendor = useRef<HTMLDivElement>(null);
  const scrollRefs: Record<string, React.RefObject<HTMLDivElement>> = {
    internal: scrollRefInternal,
    client: scrollRefClient,
    vendor: scrollRefVendor,
  };

  const { data: messages = [], isLoading } = useQuery<JobMessage[]>({
    queryKey: ["/api/jobs", jobId, "messages"],
    queryFn: async () => {
      const res = await fetch(`/api/jobs/${encodeURIComponent(String(jobId))}/messages`);
      if (!res.ok) throw new Error("Failed to fetch messages");
      return res.json();
    },
    enabled: open,
    refetchInterval: open ? 10000 : false,
  });

  const sendMutation = useMutation({
    mutationFn: async (data: { channel: string; body: string }) => {
      return apiRequest("POST", `/api/jobs/${encodeURIComponent(String(jobId))}/messages`, {
        ...data,
        postedByType: "user",
        postedById: user?.id || "system",
      });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "messages"] });
      setDrafts((prev) => ({ ...prev, [variables.channel]: "" }));
      toast({ title: "Message sent" });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send message.",
        variant: "destructive",
      });
    },
  });

  const getMessagesForChannel = (channelValue: string) => {
    return messages.filter((m) => m.channel === channelValue);
  };

  const getMessageCounts = useMemo(() => {
    const counts: Record<string, number> = { internal: 0, client: 0, vendor: 0 };
    messages.forEach((m) => {
      if (counts[m.channel] !== undefined) {
        counts[m.channel]++;
      }
    });
    return counts;
  }, [messages]);

  useEffect(() => {
    const scrollRef = scrollRefs[activeChannel];
    const channelMessages = getMessagesForChannel(activeChannel);
    if (scrollRef?.current && channelMessages.length) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, activeChannel]);

  const handleSend = (channelValue: string) => {
    const draft = drafts[channelValue] || "";
    if (!draft.trim()) return;
    sendMutation.mutate({ channel: channelValue, body: draft.trim() });
  };

  const handleKeyDown = (e: React.KeyboardEvent, channelValue: string) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(channelValue);
    }
  };

  const handleClose = () => {
    setDrafts({ internal: "", client: "", vendor: "" });
    onOpenChange(false);
  };

  const updateDraft = (channelValue: string, value: string) => {
    setDrafts((prev) => ({ ...prev, [channelValue]: value }));
  };

  return (
    <Sheet open={open} onOpenChange={handleClose}>
      <SheetContent side="right" className="w-full sm:max-w-lg p-0 flex flex-col">
        <SheetHeader className="px-4 py-3 border-b shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-md bg-primary/10 flex items-center justify-center">
                <MessageCircle className="h-5 w-5 text-primary" />
              </div>
              <div>
                <SheetTitle className="text-left" data-testid="drawer-messages-title">Job Messages</SheetTitle>
                <SheetDescription className="text-left text-sm">{jobName}</SheetDescription>
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleClose}
              data-testid="button-close-messages-drawer"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </SheetHeader>

        <Tabs value={activeChannel} onValueChange={setActiveChannel} className="flex-1 flex flex-col overflow-hidden">
          <div className="px-4 py-2 border-b">
            <TabsList className="w-full" data-testid="tabs-message-channels">
              {CHANNELS.map((channel) => (
                <TabsTrigger
                  key={channel.value}
                  value={channel.value}
                  className="flex-1 gap-1"
                  data-testid={`tab-channel-${channel.value}`}
                >
                  <channel.icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{channel.label}</span>
                  {getMessageCounts[channel.value] > 0 && (
                    <Badge variant="secondary" className="ml-1 text-xs">
                      {getMessageCounts[channel.value]}
                    </Badge>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          {CHANNELS.map((channel) => (
            <TabsContent
              key={channel.value}
              value={channel.value}
              className="flex-1 flex flex-col mt-0 overflow-hidden"
            >
              <div className="px-4 py-2 border-b bg-muted/30">
                <p className="text-xs text-muted-foreground">{channel.description}</p>
              </div>

              <ScrollArea className="flex-1 p-4" ref={scrollRefs[channel.value] as React.RefObject<HTMLDivElement>}>
                {isLoading ? (
                  <div className="space-y-4">
                    <Skeleton className="h-16 w-3/4" />
                    <Skeleton className="h-16 w-3/4 ml-auto" />
                    <Skeleton className="h-16 w-3/4" />
                  </div>
                ) : getMessagesForChannel(channel.value).length > 0 ? (
                  <div className="space-y-4" data-testid={`message-list-${channel.value}`}>
                    {getMessagesForChannel(channel.value).map((message) => {
                      const isCurrentUser = message.postedById === user?.id || message.postedById === "system";
                      const senderName = message.postedByType === "user" 
                        ? (isCurrentUser ? "You" : `User`)
                        : message.postedByType === "client"
                        ? "Client"
                        : "Vendor";

                      return (
                        <div
                          key={message.id}
                          className={`flex gap-3 ${isCurrentUser ? "flex-row-reverse" : ""}`}
                          data-testid={`message-${message.id}`}
                        >
                          <Avatar className="h-8 w-8 shrink-0">
                            <AvatarFallback className={isCurrentUser ? "bg-primary text-primary-foreground" : "bg-muted"}>
                              {message.postedByType === "user" ? (
                                <User className="h-4 w-4" />
                              ) : message.postedByType === "client" ? (
                                <Building2 className="h-4 w-4" />
                              ) : (
                                <Truck className="h-4 w-4" />
                              )}
                            </AvatarFallback>
                          </Avatar>
                          <div className={`max-w-[75%] ${isCurrentUser ? "text-right" : ""}`}>
                            <div
                              className={`rounded-lg p-3 ${
                                isCurrentUser
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-muted"
                              }`}
                            >
                              <p className="text-sm whitespace-pre-wrap">{message.body}</p>
                            </div>
                            <div className={`flex items-center gap-2 mt-1 text-xs text-muted-foreground ${isCurrentUser ? "justify-end" : ""}`}>
                              <span>{senderName}</span>
                              <span>{formatMessageTime(message.createdAt)}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <Card>
                    <CardContent className="flex flex-col items-center justify-center py-12 text-center">
                      <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                        <MessageCircle className="h-6 w-6 text-muted-foreground" />
                      </div>
                      <h3 className="font-medium mb-2">No Messages Yet</h3>
                      <p className="text-sm text-muted-foreground max-w-xs">
                        Start a conversation in the {channel.label.toLowerCase()} channel.
                      </p>
                    </CardContent>
                  </Card>
                )}
              </ScrollArea>

              <div className="p-4 border-t shrink-0">
                <div className="flex gap-2">
                  <Textarea
                    placeholder={`Message ${channel.label.toLowerCase()} channel...`}
                    value={drafts[channel.value] || ""}
                    onChange={(e) => updateDraft(channel.value, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, channel.value)}
                    rows={2}
                    className="resize-none"
                    data-testid={`input-message-${channel.value}`}
                  />
                  <Button
                    onClick={() => handleSend(channel.value)}
                    disabled={!(drafts[channel.value] || "").trim() || sendMutation.isPending}
                    data-testid={`button-send-message-${channel.value}`}
                  >
                    {sendMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Press Enter to send. Shift+Enter for new line.
                </p>
              </div>
            </TabsContent>
          ))}
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
