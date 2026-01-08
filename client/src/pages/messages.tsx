import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import {
  MessageCircle,
  Search,
  Send,
  Users,
  Building2,
  Truck,
  ChevronDown,
  ChevronRight,
  Loader2,
  Inbox,
  Briefcase,
  Plus,
  Check,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Employee, Contact } from "@shared/schema";
import type { MessageThread, JobMessage } from "@shared/schema";

interface JobGroup {
  job: {
    id?: number;
    jobtreadId: string;
    name: string;
    number?: string;
    address?: string;
  };
  threads: (MessageThread & { unreadCount?: number })[];
}

interface ThreadResponse {
  thread: MessageThread;
  job: {
    jobtreadId: string;
    name: string;
    number?: string;
  };
  messages: JobMessage[];
}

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

function getThreadIcon(threadType: string) {
  switch (threadType) {
    case "internal":
    case "direct":
      return Users;
    case "client":
    case "direct_customer":
      return Building2;
    case "vendor_po":
    case "vendor_wo":
    case "direct_vendor":
      return Truck;
    default:
      return MessageCircle;
  }
}

function getThreadLabel(thread: MessageThread): string {
  switch (thread.threadType) {
    case "internal":
      return "Internal Team";
    case "direct":
      return thread.contactName || "Direct Message";
    case "client":
      return thread.contactName || "Client";
    case "direct_customer":
      return thread.contactName || "Customer";
    case "vendor_po":
      return `Vendor - PO #${thread.purchaseOrderId}`;
    case "vendor_wo":
      return `Vendor - WO #${thread.workOrderId}`;
    case "direct_vendor":
      return thread.vendorName || "Vendor";
    default:
      return "Message";
  }
}

function getThreadSubLabel(thread: MessageThread): string | null {
  switch (thread.threadType) {
    case "vendor_po":
    case "vendor_wo":
      return thread.vendorName || null;
    case "client":
      return thread.subject || null;
    default:
      return thread.subject || null;
  }
}

function getThreadBadgeClass(threadType: string): string {
  switch (threadType) {
    case "internal":
    case "direct":
      return "bg-blue-500/10 text-blue-600 dark:text-blue-400";
    case "client":
    case "direct_customer":
      return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    case "vendor_po":
    case "vendor_wo":
    case "direct_vendor":
      return "bg-amber-500/10 text-amber-600 dark:text-amber-400";
    default:
      return "bg-muted text-muted-foreground";
  }
}

interface Recipient {
  id: string;
  name: string;
  email?: string;
  type: "internal" | "vendor" | "customer";
}

export default function MessagesPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedThreadId, setSelectedThreadId] = useState<number | null>(null);
  const [expandedJobs, setExpandedJobs] = useState<Set<string>>(new Set());
  const [newMessage, setNewMessage] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  
  const [composeOpen, setComposeOpen] = useState(false);
  const [recipientType, setRecipientType] = useState<"internal" | "vendor" | "customer">("internal");
  const [selectedRecipients, setSelectedRecipients] = useState<Recipient[]>([]);
  const [composeMessage, setComposeMessage] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [recipientSearch, setRecipientSearch] = useState("");

  const { data: threadGroups = [], isLoading: threadsLoading } = useQuery<JobGroup[]>({
    queryKey: ["/api/message-threads"],
  });

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
    enabled: composeOpen && recipientType === "internal",
  });

  const { data: vendors = [] } = useQuery<{ id: number; name: string; email?: string }[]>({
    queryKey: ["/api/vendors"],
    enabled: composeOpen && recipientType === "vendor",
  });

  const { data: contacts = [] } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
    enabled: composeOpen && recipientType === "customer",
  });

  const { data: selectedThreadData, isLoading: threadLoading } = useQuery<ThreadResponse>({
    queryKey: ["/api/message-threads", selectedThreadId],
    enabled: !!selectedThreadId,
    refetchInterval: 5000,
  });

  const sendMutation = useMutation({
    mutationFn: async (data: { threadId: number; body: string }) => {
      return apiRequest("POST", `/api/message-threads/${data.threadId}/messages`, {
        body: data.body,
        postedByType: "user",
        postedById: user?.id || "system",
        postedByName:
          user?.firstName && user?.lastName
            ? `${user.firstName} ${user.lastName}`
            : user?.email || "Staff",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/message-threads", selectedThreadId] });
      queryClient.invalidateQueries({ queryKey: ["/api/message-threads"] });
      setNewMessage("");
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

  const handleSend = () => {
    if (!selectedThreadId || !newMessage.trim()) return;
    sendMutation.mutate({
      threadId: selectedThreadId,
      body: newMessage.trim(),
    });
  };

  const composeMutation = useMutation({
    mutationFn: async (data: { recipients: Recipient[]; subject: string; body: string }) => {
      return apiRequest("POST", "/api/direct-messages", {
        recipients: data.recipients,
        subject: data.subject,
        body: data.body,
        senderType: "user",
        senderId: user?.id || "system",
        senderName: user?.firstName && user?.lastName
          ? `${user.firstName} ${user.lastName}`
          : user?.email || "Staff",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/message-threads"] });
      setComposeOpen(false);
      setSelectedRecipients([]);
      setComposeMessage("");
      setComposeSubject("");
      toast({ title: "Message sent successfully" });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send message.",
        variant: "destructive",
      });
    },
  });

  const handleComposeSend = () => {
    if (selectedRecipients.length === 0 || !composeMessage.trim()) return;
    composeMutation.mutate({
      recipients: selectedRecipients,
      subject: composeSubject.trim(),
      body: composeMessage.trim(),
    });
  };

  const addRecipient = (recipient: Recipient) => {
    if (!selectedRecipients.find(r => r.id === recipient.id && r.type === recipient.type)) {
      setSelectedRecipients([...selectedRecipients, recipient]);
    }
    setRecipientSearch("");
  };

  const removeRecipient = (recipient: Recipient) => {
    setSelectedRecipients(selectedRecipients.filter(r => !(r.id === recipient.id && r.type === recipient.type)));
  };

  const availableRecipients = useMemo(() => {
    const search = recipientSearch.toLowerCase();
    let items: Recipient[] = [];
    
    if (recipientType === "internal") {
      items = employees.map(e => ({
        id: String(e.id),
        name: `${e.firstName} ${e.lastName}`.trim(),
        email: e.email || undefined,
        type: "internal" as const,
      }));
    } else if (recipientType === "vendor") {
      items = vendors.map(v => ({
        id: String(v.id),
        name: v.name,
        email: v.email || undefined,
        type: "vendor" as const,
      }));
    } else if (recipientType === "customer") {
      items = contacts.map(c => ({
        id: String(c.id),
        name: c.name,
        email: c.email || undefined,
        type: "customer" as const,
      }));
    }
    
    return items
      .filter(r => !selectedRecipients.find(sr => sr.id === r.id && sr.type === r.type))
      .filter(r => r.name.toLowerCase().includes(search) || (r.email && r.email.toLowerCase().includes(search)));
  }, [recipientType, employees, vendors, contacts, selectedRecipients, recipientSearch]);

  const toggleJobExpanded = (jobId: string) => {
    setExpandedJobs((prev) => {
      const next = new Set(prev);
      if (next.has(jobId)) {
        next.delete(jobId);
      } else {
        next.add(jobId);
      }
      return next;
    });
  };

  useEffect(() => {
    if (threadGroups.length > 0 && expandedJobs.size === 0) {
      const allJobIds = new Set(threadGroups.map((g) => g.job.jobtreadId));
      setExpandedJobs(allJobIds);
    }
  }, [threadGroups]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedThreadData?.messages]);

  const filteredGroups = useMemo(() => {
    if (!searchQuery) return threadGroups;

    const query = searchQuery.toLowerCase();
    return threadGroups
      .map((group) => ({
        ...group,
        threads: group.threads.filter((thread) => {
          const label = getThreadLabel(thread).toLowerCase();
          const subLabel = getThreadSubLabel(thread)?.toLowerCase() || "";
          const preview = thread.lastMessagePreview?.toLowerCase() || "";
          return (
            label.includes(query) ||
            subLabel.includes(query) ||
            preview.includes(query) ||
            group.job.name.toLowerCase().includes(query) ||
            group.job.number?.toLowerCase().includes(query)
          );
        }),
      }))
      .filter((group) => group.threads.length > 0);
  }, [threadGroups, searchQuery]);

  const selectedThread = selectedThreadData?.thread;
  const selectedJob = selectedThreadData?.job;
  const messages = selectedThreadData?.messages || [];

  return (
    <div className="flex h-full">
      <div className="w-80 border-r flex flex-col bg-card">
        <div className="p-4 border-b">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h1 className="text-lg font-semibold" data-testid="text-page-title">
              Messages
            </h1>
            <Button
              size="sm"
              onClick={() => setComposeOpen(true)}
              data-testid="button-compose"
            >
              <Plus className="h-4 w-4 mr-1" />
              Compose
            </Button>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-search-threads"
            />
          </div>
        </div>

        <ScrollArea className="flex-1">
          {threadsLoading ? (
            <div className="p-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : filteredGroups.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 p-4 text-center">
              <Inbox className="h-12 w-12 text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground font-medium">No conversations yet</p>
              <p className="text-sm text-muted-foreground/70 mt-1">
                Start conversations from Jobs, Purchase Orders, or Work Orders
              </p>
            </div>
          ) : (
            <div className="py-2">
              {filteredGroups.map((group) => {
                const isExpanded = expandedJobs.has(group.job.jobtreadId);
                return (
                  <Collapsible
                    key={group.job.jobtreadId}
                    open={isExpanded}
                    onOpenChange={() => toggleJobExpanded(group.job.jobtreadId)}
                  >
                    <CollapsibleTrigger
                      className="flex items-center gap-2 w-full px-4 py-2 text-left hover-elevate"
                      data-testid={`trigger-job-${group.job.jobtreadId}`}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                      ) : (
                        <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />
                      )}
                      <div className="h-8 w-8 rounded-md bg-primary/10 flex items-center justify-center shrink-0">
                        <Briefcase className="h-4 w-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-sm truncate">{group.job.name}</p>
                        {group.job.number && (
                          <p className="text-xs text-muted-foreground truncate">
                            #{group.job.number}
                          </p>
                        )}
                      </div>
                      <Badge variant="secondary" className="shrink-0">
                        {group.threads.length}
                      </Badge>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="pl-6 space-y-1">
                        {group.threads.map((thread) => {
                          const Icon = getThreadIcon(thread.threadType);
                          const isSelected = selectedThreadId === thread.id;
                          return (
                            <button
                              key={thread.id}
                              onClick={() => setSelectedThreadId(thread.id)}
                              className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors rounded-md mx-2 mr-4 ${
                                isSelected
                                  ? "bg-primary/10"
                                  : "hover-elevate"
                              }`}
                              data-testid={`thread-${thread.id}`}
                            >
                              <div
                                className={`h-8 w-8 rounded-md flex items-center justify-center shrink-0 ${getThreadBadgeClass(
                                  thread.threadType
                                )}`}
                              >
                                <Icon className="h-4 w-4" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center justify-between gap-2">
                                  <p className="font-medium text-sm truncate">
                                    {getThreadLabel(thread)}
                                  </p>
                                  {thread.lastMessageAt && (
                                    <span className="text-xs text-muted-foreground shrink-0">
                                      {formatMessageTime(thread.lastMessageAt)}
                                    </span>
                                  )}
                                </div>
                                {getThreadSubLabel(thread) && (
                                  <p className="text-xs text-muted-foreground truncate">
                                    {getThreadSubLabel(thread)}
                                  </p>
                                )}
                                {thread.lastMessagePreview && (
                                  <p className="text-xs text-muted-foreground/70 truncate mt-0.5">
                                    {thread.lastMessagePreview}
                                  </p>
                                )}
                              </div>
                              {thread.unreadCount && thread.unreadCount > 0 && (
                                <Badge className="shrink-0">
                                  {thread.unreadCount}
                                </Badge>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </div>

      <div className="flex-1 flex flex-col">
        {!selectedThreadId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
            <div className="h-16 w-16 rounded-full bg-muted flex items-center justify-center mb-4">
              <MessageCircle className="h-8 w-8 text-muted-foreground" />
            </div>
            <h2 className="text-lg font-medium mb-2" data-testid="text-no-thread-selected">
              Select a conversation
            </h2>
            <p className="text-muted-foreground max-w-sm">
              Choose a conversation from the list to view and send messages
            </p>
          </div>
        ) : threadLoading ? (
          <div className="flex-1 flex items-center justify-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : selectedThread && selectedJob ? (
          <>
            <div className="flex items-center gap-4 p-4 border-b bg-card">
              <div
                className={`h-10 w-10 rounded-md flex items-center justify-center shrink-0 ${getThreadBadgeClass(
                  selectedThread.threadType
                )}`}
              >
                {(() => {
                  const Icon = getThreadIcon(selectedThread.threadType);
                  return <Icon className="h-5 w-5" />;
                })()}
              </div>
              <div className="flex-1 min-w-0">
                <h2 className="font-semibold truncate" data-testid="text-thread-title">
                  {getThreadLabel(selectedThread)}
                </h2>
                <p className="text-sm text-muted-foreground truncate">
                  {selectedJob.name}
                  {selectedJob.number && ` • #${selectedJob.number}`}
                </p>
              </div>
            </div>

            <ScrollArea className="flex-1 p-4">
              {messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-48 text-center">
                  <MessageCircle className="h-12 w-12 text-muted-foreground/30 mb-3" />
                  <p className="text-muted-foreground">No messages yet</p>
                  <p className="text-sm text-muted-foreground/70">
                    Send the first message below
                  </p>
                </div>
              ) : (
                <div className="space-y-1">
                  {messages.map((msg, index) => {
                    const isCurrentUser = msg.postedById === String(user?.id);
                    const senderName = isCurrentUser ? "You" : msg.postedByName || "Unknown";

                    const prevMsg = index > 0 ? messages[index - 1] : null;
                    const isSameSender = prevMsg && prevMsg.postedById === msg.postedById;
                    const showAvatar = !isSameSender;

                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2 ${
                          isCurrentUser ? "flex-row-reverse" : ""
                        } ${showAvatar ? "mt-3" : ""}`}
                        data-testid={`message-${msg.id}`}
                      >
                        {showAvatar ? (
                          <Avatar className="h-7 w-7 shrink-0">
                            <AvatarFallback className="text-xs bg-muted">
                              {getInitials(senderName)}
                            </AvatarFallback>
                          </Avatar>
                        ) : (
                          <div className="w-7 shrink-0" />
                        )}
                        <div
                          className={`flex flex-col max-w-[70%] ${
                            isCurrentUser ? "items-end" : "items-start"
                          }`}
                        >
                          {!isCurrentUser && showAvatar && (
                            <span className="text-xs text-muted-foreground mb-1 px-1">
                              {senderName}
                            </span>
                          )}
                          <div
                            className={`px-4 py-2 ${
                              isCurrentUser
                                ? "bg-primary text-primary-foreground rounded-2xl rounded-br-md"
                                : "bg-muted rounded-2xl rounded-bl-md"
                            }`}
                          >
                            <p className="text-sm whitespace-pre-wrap">{msg.body}</p>
                          </div>
                          <span className="text-[10px] text-muted-foreground mt-0.5 px-1">
                            {formatMessageTime(msg.createdAt)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </ScrollArea>

            <div className="border-t p-4 bg-card">
              <div className="flex gap-2">
                <Textarea
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  className="resize-none"
                  rows={2}
                  data-testid="input-message"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                />
                <Button
                  onClick={handleSend}
                  disabled={!newMessage.trim() || sendMutation.isPending}
                  data-testid="button-send-message"
                >
                  {sendMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center">
            <p className="text-muted-foreground">Thread not found</p>
          </div>
        )}
      </div>

      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Compose Message</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium mb-2 block">Recipient Type</label>
              <Tabs value={recipientType} onValueChange={(v) => setRecipientType(v as typeof recipientType)}>
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="internal" data-testid="tab-internal">
                    <Users className="h-4 w-4 mr-1" />
                    Internal
                  </TabsTrigger>
                  <TabsTrigger value="vendor" data-testid="tab-vendor">
                    <Truck className="h-4 w-4 mr-1" />
                    Vendor
                  </TabsTrigger>
                  <TabsTrigger value="customer" data-testid="tab-customer">
                    <Building2 className="h-4 w-4 mr-1" />
                    Customer
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Recipients</label>
              {selectedRecipients.length > 0 && (
                <div className="flex flex-wrap gap-1 mb-2">
                  {selectedRecipients.map((r) => (
                    <Badge key={`${r.type}-${r.id}`} variant="secondary" className="gap-1">
                      {r.name}
                      <button
                        onClick={() => removeRecipient(r)}
                        className="ml-1 hover:text-destructive"
                        data-testid={`remove-recipient-${r.id}`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
              )}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={`Search ${recipientType === "internal" ? "employees" : recipientType === "vendor" ? "vendors" : "customers"}...`}
                  value={recipientSearch}
                  onChange={(e) => setRecipientSearch(e.target.value)}
                  className="pl-10"
                  data-testid="input-recipient-search"
                />
              </div>
              {recipientSearch && availableRecipients.length > 0 && (
                <div className="border rounded-md mt-2 max-h-40 overflow-auto">
                  {availableRecipients.slice(0, 10).map((r) => (
                    <button
                      key={`${r.type}-${r.id}`}
                      onClick={() => addRecipient(r)}
                      className="w-full px-3 py-2 text-left hover-elevate flex items-center justify-between"
                      data-testid={`recipient-option-${r.id}`}
                    >
                      <div>
                        <p className="text-sm font-medium">{r.name}</p>
                        {r.email && <p className="text-xs text-muted-foreground">{r.email}</p>}
                      </div>
                      <Plus className="h-4 w-4 text-muted-foreground" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Subject (optional)</label>
              <Input
                placeholder="Enter subject..."
                value={composeSubject}
                onChange={(e) => setComposeSubject(e.target.value)}
                data-testid="input-compose-subject"
              />
            </div>

            <div>
              <label className="text-sm font-medium mb-2 block">Message</label>
              <Textarea
                placeholder="Type your message..."
                value={composeMessage}
                onChange={(e) => setComposeMessage(e.target.value)}
                rows={4}
                data-testid="input-compose-message"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setComposeOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleComposeSend}
              disabled={selectedRecipients.length === 0 || !composeMessage.trim() || composeMutation.isPending}
              data-testid="button-send-compose"
            >
              {composeMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-1 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-1" />
              )}
              Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
