import { useState, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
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
  Briefcase,
  ChevronRight,
  Loader2,
  Inbox,
  ArrowLeft,
  Plus,
  X,
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { JobMessage, Employee, Contact, JobtreadVendorCached } from "@shared/schema";

interface CachedJob {
  id: number;
  jobtreadId: string;
  name: string;
  number?: string;
  status?: string;
  customerName?: string;
}

const ALL_CHANNELS = [
  { value: "all", label: "All Messages", icon: MessageCircle },
  { value: "internal", label: "Internal", icon: Users, description: "Team messages only" },
  { value: "client", label: "Client", icon: Building2, description: "Visible to client" },
  { value: "vendor", label: "Vendor", icon: Truck, description: "Visible to vendors" },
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

function getChannelIcon(channel: string) {
  switch (channel) {
    case "internal": return Users;
    case "client": return Building2;
    case "vendor": return Truck;
    default: return MessageCircle;
  }
}

function getChannelColor(channel: string) {
  switch (channel) {
    case "internal": return "bg-blue-500/10 text-blue-600 dark:text-blue-400";
    case "client": return "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400";
    case "vendor": return "bg-amber-500/10 text-amber-600 dark:text-amber-400";
    default: return "bg-muted text-muted-foreground";
  }
}

function getSenderDisplayName(
  msg: JobMessage,
  job: CachedJob | undefined,
  isCurrentUser: boolean
): string {
  if (isCurrentUser) return "You";
  
  switch (msg.channel) {
    case "client":
      return job?.customerName || "Client";
    case "vendor":
      return msg.postedByName || "Vendor";
    case "internal":
      return msg.postedByName || "Staff Member";
    default:
      return msg.postedByType === "user" ? (msg.postedByName || "Staff") : msg.postedByType;
  }
}

export default function MessagesPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeChannel, setActiveChannel] = useState("all");
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [messageChannel, setMessageChannel] = useState("internal");
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeJobId, setComposeJobId] = useState<string>("");
  const [composeChannel, setComposeChannel] = useState("internal");
  const [composeMessage, setComposeMessage] = useState("");
  const [composeRecipientId, setComposeRecipientId] = useState<string>("");

  const isDirector = user?.role === "director";

  const CHANNELS = useMemo(() => {
    if (isDirector) {
      return ALL_CHANNELS;
    }
    return ALL_CHANNELS.filter(ch => ch.value === "all" || ch.value === "internal");
  }, [isDirector]);

  const SEND_CHANNELS = useMemo(() => {
    if (isDirector) {
      return ALL_CHANNELS.filter(ch => ch.value !== "all");
    }
    return ALL_CHANNELS.filter(ch => ch.value === "internal");
  }, [isDirector]);

  const { data: jobs = [], isLoading: jobsLoading } = useQuery<CachedJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const { data: employees = [] } = useQuery<Employee[]>({
    queryKey: ["/api/employees"],
    enabled: composeOpen && composeChannel === "internal",
  });

  const { data: contacts = [] } = useQuery<Contact[]>({
    queryKey: ["/api/contacts"],
    enabled: composeOpen && composeChannel === "client",
  });

  const { data: vendors = [] } = useQuery<JobtreadVendorCached[]>({
    queryKey: ["/api/jobtread/cached-vendors"],
    enabled: composeOpen && composeChannel === "vendor",
  });

  const { data: allMessages = [], isLoading: messagesLoading } = useQuery<JobMessage[]>({
    queryKey: ["/api/messages/all"],
    queryFn: async () => {
      const allMsgs: JobMessage[] = [];
      for (const job of jobs) {
        try {
          const res = await fetch(`/api/jobs/${encodeURIComponent(job.jobtreadId)}/messages`);
          if (res.ok) {
            const jobMsgs = await res.json();
            allMsgs.push(...jobMsgs);
          }
        } catch {}
      }
      return allMsgs.sort((a, b) => 
        new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    },
    enabled: jobs.length > 0,
  });

  const { data: selectedJobMessages = [], isLoading: selectedJobMessagesLoading } = useQuery<JobMessage[]>({
    queryKey: ["/api/jobs", selectedJobId, "messages"],
    queryFn: async () => {
      if (!selectedJobId) return [];
      const res = await fetch(`/api/jobs/${encodeURIComponent(selectedJobId)}/messages`);
      if (!res.ok) throw new Error("Failed to fetch messages");
      return res.json();
    },
    enabled: !!selectedJobId,
    refetchInterval: 5000,
  });

  const sendMutation = useMutation({
    mutationFn: async (data: { jobId: string; channel: string; body: string }) => {
      return apiRequest("POST", `/api/jobs/${encodeURIComponent(data.jobId)}/messages`, {
        channel: data.channel,
        body: data.body,
        postedByType: "user",
        postedById: user?.id || "system",
        postedByName: user?.firstName && user?.lastName 
          ? `${user.firstName} ${user.lastName}` 
          : user?.email || "Staff",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", selectedJobId, "messages"] });
      queryClient.invalidateQueries({ queryKey: ["/api/messages/all"] });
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
    if (!selectedJobId || !newMessage.trim()) return;
    sendMutation.mutate({
      jobId: selectedJobId,
      channel: messageChannel,
      body: newMessage.trim(),
    });
  };

  const composeMutation = useMutation({
    mutationFn: async (data: { jobId: string; channel: string; body: string }) => {
      return apiRequest("POST", `/api/jobs/${encodeURIComponent(data.jobId)}/messages`, {
        channel: data.channel,
        body: data.body,
        postedByType: "user",
        postedById: user?.id || "system",
        postedByName: user?.firstName && user?.lastName 
          ? `${user.firstName} ${user.lastName}` 
          : user?.email || "Staff",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/messages/all"] });
      setComposeOpen(false);
      setComposeJobId("");
      setComposeMessage("");
      setComposeChannel("internal");
      setComposeRecipientId("");
      toast({ title: "Message sent", description: "Your conversation has been started." });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to send message.",
        variant: "destructive",
      });
    },
  });

  const getRecipientName = () => {
    if (!composeRecipientId) return null;
    if (composeChannel === "internal") {
      const emp = employees.find(e => String(e.id) === composeRecipientId);
      return emp ? `${emp.firstName} ${emp.lastName}` : null;
    }
    if (composeChannel === "client") {
      const contact = contacts.find(c => String(c.id) === composeRecipientId);
      return contact?.name || null;
    }
    if (composeChannel === "vendor") {
      const vendor = vendors.find(v => String(v.id) === composeRecipientId);
      return vendor?.name || null;
    }
    return null;
  };

  const handleCompose = () => {
    if (!composeJobId) {
      toast({
        title: "Select a job",
        description: "Please select a job to start a conversation.",
        variant: "destructive",
      });
      return;
    }
    if (!composeRecipientId) {
      toast({
        title: "Select a recipient",
        description: `Please select ${composeChannel === "internal" ? "an employee" : composeChannel === "client" ? "a customer" : "a vendor"} to send to.`,
        variant: "destructive",
      });
      return;
    }
    if (!composeMessage.trim()) {
      toast({
        title: "Enter a message",
        description: "Please type a message to send.",
        variant: "destructive",
      });
      return;
    }
    
    const recipientName = getRecipientName();
    composeMutation.mutate({
      jobId: composeJobId,
      channel: composeChannel,
      body: recipientName 
        ? `@${recipientName}: ${composeMessage.trim()}`
        : composeMessage.trim(),
    });
  };

  const getJobMessageCount = (jobId: string, channel?: string) => {
    let msgs = allMessages.filter(m => m.jobId === jobId);
    
    if (!isDirector) {
      msgs = msgs.filter(m => m.channel === "internal");
    }
    
    if (channel && channel !== "all") {
      msgs = msgs.filter(m => m.channel === channel);
    }
    
    return msgs.length;
  };

  const getLatestMessage = (jobId: string, channel?: string) => {
    let msgs = allMessages.filter(m => m.jobId === jobId);
    
    if (!isDirector) {
      msgs = msgs.filter(m => m.channel === "internal");
    }
    
    if (channel && channel !== "all") {
      msgs = msgs.filter(m => m.channel === channel);
    }
    
    return msgs[0];
  };

  const filteredJobs = useMemo(() => {
    let result = jobs.filter(job => {
      const messageCount = getJobMessageCount(job.jobtreadId, activeChannel);
      return messageCount > 0;
    });

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(job =>
        job.name.toLowerCase().includes(query) ||
        job.number?.toLowerCase().includes(query) ||
        job.customerName?.toLowerCase().includes(query)
      );
    }

    return result;
  }, [jobs, allMessages, searchQuery, activeChannel, isDirector]);

  const selectedJob = jobs.find(j => j.jobtreadId === selectedJobId);
  
  const filteredMessages = useMemo(() => {
    let msgs = selectedJobMessages;
    
    if (!isDirector) {
      msgs = msgs.filter(m => m.channel === "internal");
    }
    
    if (activeChannel !== "all") {
      msgs = msgs.filter(m => m.channel === activeChannel);
    }
    
    return msgs;
  }, [selectedJobMessages, activeChannel, isDirector]);

  if (selectedJobId && selectedJob) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center gap-3 p-4 border-b bg-card">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSelectedJobId(null)}
            data-testid="button-back-to-jobs"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="flex-1">
            <h2 className="font-semibold" data-testid="text-job-name">{selectedJob.name}</h2>
            <p className="text-sm text-muted-foreground">
              {selectedJob.number && `#${selectedJob.number} · `}{selectedJob.customerName}
            </p>
          </div>
        </div>

        <Tabs value={activeChannel} onValueChange={setActiveChannel} className="flex-1 flex flex-col">
          <div className="border-b px-4">
            <TabsList className="h-auto gap-1 bg-transparent p-0">
              {CHANNELS.map(ch => (
                <TabsTrigger
                  key={ch.value}
                  value={ch.value}
                  className="data-[state=active]:bg-primary/10 data-[state=active]:text-primary rounded-none border-b-2 border-transparent data-[state=active]:border-primary px-4 py-2"
                  data-testid={`tab-channel-${ch.value}`}
                >
                  <ch.icon className="h-4 w-4 mr-2" />
                  {ch.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>

          <ScrollArea className="flex-1 p-4">
            {selectedJobMessagesLoading ? (
              <div className="space-y-3">
                {[1, 2, 3].map(i => (
                  <Skeleton key={i} className="h-20 w-full" />
                ))}
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 text-center">
                <MessageCircle className="h-12 w-12 text-muted-foreground/30 mb-3" />
                <p className="text-muted-foreground">No messages yet</p>
                <p className="text-sm text-muted-foreground/70">Send the first message below</p>
              </div>
            ) : (
              <div className="space-y-1">
                {filteredMessages.map((msg, index) => {
                  const isCurrentUser = msg.postedById === String(user?.id);
                  const isInternalChannel = msg.channel === "internal";
                  const senderName = getSenderDisplayName(msg, selectedJob, isCurrentUser);
                  const showSenderName = !isCurrentUser;
                  const ChannelIcon = getChannelIcon(msg.channel);
                  
                  const prevMsg = index > 0 ? filteredMessages[index - 1] : null;
                  const isSameSender = prevMsg && prevMsg.postedById === msg.postedById;
                  const showAvatar = !isSameSender;
                  
                  if (isInternalChannel) {
                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2 ${isCurrentUser ? 'flex-row-reverse' : ''} ${showAvatar ? 'mt-3' : ''}`}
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
                        <div className={`flex flex-col max-w-[70%] ${isCurrentUser ? 'items-end' : 'items-start'}`}>
                          {showSenderName && showAvatar && (
                            <span className="text-xs text-muted-foreground mb-1 px-1">
                              {senderName}
                            </span>
                          )}
                          <div
                            className={`px-4 py-2 ${
                              isCurrentUser
                                ? 'bg-primary text-primary-foreground rounded-2xl rounded-br-md'
                                : 'bg-muted rounded-2xl rounded-bl-md'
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
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${isCurrentUser ? 'flex-row-reverse' : ''} ${showAvatar ? 'mt-4' : 'mt-1'}`}
                      data-testid={`message-${msg.id}`}
                    >
                      {showAvatar ? (
                        <Avatar className="h-8 w-8 shrink-0">
                          <AvatarFallback className="text-xs">
                            {getInitials(senderName)}
                          </AvatarFallback>
                        </Avatar>
                      ) : (
                        <div className="w-8 shrink-0" />
                      )}
                      <div className={`flex-1 max-w-[80%] ${isCurrentUser ? 'text-right' : ''}`}>
                        {showAvatar && (
                          <div className={`flex items-center gap-2 mb-1 ${isCurrentUser ? 'justify-end' : ''}`}>
                            {showSenderName && (
                              <span className="text-sm font-medium">{senderName}</span>
                            )}
                            <Badge variant="secondary" className={`text-xs ${getChannelColor(msg.channel)}`}>
                              <ChannelIcon className="h-3 w-3 mr-1" />
                              {msg.channel}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {formatMessageTime(msg.createdAt)}
                            </span>
                          </div>
                        )}
                        <div className={`rounded-lg p-3 ${
                          isCurrentUser 
                            ? 'bg-primary text-primary-foreground ml-auto' 
                            : 'bg-muted'
                        }`}>
                          <p className="text-sm whitespace-pre-wrap">{msg.body}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>

          <div className="border-t p-4 bg-card">
            {SEND_CHANNELS.length > 1 && (
              <div className="flex gap-2 mb-3 flex-wrap">
                {SEND_CHANNELS.map(ch => (
                  <Button
                    key={ch.value}
                    variant={messageChannel === ch.value ? "default" : "outline"}
                    size="sm"
                    onClick={() => setMessageChannel(ch.value)}
                    data-testid={`button-select-channel-${ch.value}`}
                  >
                    <ch.icon className="h-4 w-4 mr-1" />
                    {ch.label}
                  </Button>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <Textarea
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder={`Send ${messageChannel} message...`}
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
        </Tabs>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6 gradient-mesh min-h-full">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold" data-testid="text-page-title">Messages</h1>
          <p className="text-muted-foreground">
            {isDirector 
              ? "Communicate with team, clients, and vendors"
              : "Internal team communication"}
          </p>
        </div>
        <Button 
          onClick={() => setComposeOpen(true)}
          className="neon-glow"
          data-testid="button-compose-message"
        >
          <Plus className="h-4 w-4 mr-2" />
          Compose
        </Button>
      </div>

      <Dialog open={composeOpen} onOpenChange={setComposeOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>New Message</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="compose-job">Select Job</Label>
              <Select value={composeJobId} onValueChange={setComposeJobId}>
                <SelectTrigger id="compose-job" data-testid="select-compose-job">
                  <SelectValue placeholder="Choose a job..." />
                </SelectTrigger>
                <SelectContent>
                  {jobs.map(job => (
                    <SelectItem key={job.id} value={job.jobtreadId}>
                      <div className="flex items-center gap-2">
                        <Briefcase className="h-4 w-4 text-muted-foreground" />
                        <span>{job.name}</span>
                        {job.number && <span className="text-muted-foreground">#{job.number}</span>}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Channel</Label>
              <div className="flex gap-2 flex-wrap">
                {SEND_CHANNELS.map(ch => (
                  <Button
                    key={ch.value}
                    type="button"
                    variant={composeChannel === ch.value ? "default" : "outline"}
                    size="sm"
                    onClick={() => {
                      setComposeChannel(ch.value);
                      setComposeRecipientId("");
                    }}
                    data-testid={`button-compose-channel-${ch.value}`}
                  >
                    <ch.icon className="h-4 w-4 mr-1" />
                    {ch.label}
                  </Button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                {composeChannel === "internal" && "Only visible to team members"}
                {composeChannel === "client" && "Visible to the job's client"}
                {composeChannel === "vendor" && "Visible to assigned vendors"}
              </p>
            </div>

            <div className="space-y-2">
              <Label>
                {composeChannel === "internal" && "Send to Employee"}
                {composeChannel === "client" && "Send to Customer"}
                {composeChannel === "vendor" && "Send to Vendor"}
              </Label>
              <Select value={composeRecipientId} onValueChange={setComposeRecipientId}>
                <SelectTrigger data-testid="select-compose-recipient">
                  <SelectValue placeholder={
                    composeChannel === "internal" ? "Select an employee..." :
                    composeChannel === "client" ? "Select a customer..." :
                    "Select a vendor..."
                  } />
                </SelectTrigger>
                <SelectContent>
                  {composeChannel === "internal" && employees.filter(e => e.status === "active").map(emp => (
                    <SelectItem key={emp.id} value={String(emp.id)}>
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-blue-500" />
                        <span>{emp.firstName} {emp.lastName}</span>
                        {emp.role && (
                          <span className="text-xs text-muted-foreground capitalize">({emp.role.replace("_", " ")})</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                  {composeChannel === "client" && contacts.map(contact => (
                    <SelectItem key={contact.id} value={String(contact.id)}>
                      <div className="flex items-center gap-2">
                        <Building2 className="h-4 w-4 text-emerald-500" />
                        <span>{contact.name}</span>
                        {contact.email && (
                          <span className="text-xs text-muted-foreground">({contact.email})</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                  {composeChannel === "vendor" && vendors.map(vendor => (
                    <SelectItem key={vendor.id} value={String(vendor.id)}>
                      <div className="flex items-center gap-2">
                        <Truck className="h-4 w-4 text-amber-500" />
                        <span>{vendor.name}</span>
                        {vendor.vendorType && (
                          <span className="text-xs text-muted-foreground capitalize">({vendor.vendorType.replace("_", " ")})</span>
                        )}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="compose-message">Message</Label>
              <Textarea
                id="compose-message"
                value={composeMessage}
                onChange={(e) => setComposeMessage(e.target.value)}
                placeholder="Type your message..."
                rows={4}
                data-testid="input-compose-message"
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button 
              variant="outline" 
              onClick={() => setComposeOpen(false)}
              data-testid="button-cancel-compose"
            >
              Cancel
            </Button>
            <Button
              onClick={handleCompose}
              disabled={composeMutation.isPending || !composeJobId || !composeRecipientId || !composeMessage.trim()}
              data-testid="button-send-compose"
            >
              {composeMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              Send Message
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
        <div className="relative flex-1 max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search jobs..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
            data-testid="input-search-jobs"
          />
        </div>
        <Tabs value={activeChannel} onValueChange={setActiveChannel}>
          <TabsList>
            {CHANNELS.map(ch => (
              <TabsTrigger key={ch.value} value={ch.value} data-testid={`filter-channel-${ch.value}`}>
                <ch.icon className="h-4 w-4 mr-1" />
                {ch.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </div>

      {jobsLoading || messagesLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <Card className="premium-card">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Inbox className="h-16 w-16 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-medium mb-2">No Messages Found</h3>
            <p className="text-muted-foreground text-center max-w-md">
              {searchQuery 
                ? "No jobs with messages match your search."
                : activeChannel !== "all"
                  ? `No jobs have ${activeChannel} messages yet.`
                  : "No jobs have messages yet. Messages will appear here once conversations start."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredJobs.map(job => {
            const messageCount = getJobMessageCount(job.jobtreadId, activeChannel);
            const latestMessage = getLatestMessage(job.jobtreadId, activeChannel);
            const latestSenderName = latestMessage 
              ? getSenderDisplayName(latestMessage, job, latestMessage.postedById === String(user?.id))
              : null;
            
            return (
              <Card
                key={job.id}
                className="premium-card cursor-pointer transition-all hover:shadow-lg"
                onClick={() => setSelectedJobId(job.jobtreadId)}
                data-testid={`card-job-${job.id}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <Briefcase className="h-5 w-5 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-medium truncate" data-testid={`text-job-name-${job.id}`}>
                          {job.name}
                        </h3>
                        <p className="text-sm text-muted-foreground truncate">
                          {job.number && `#${job.number} · `}{job.customerName}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="secondary" className="bg-primary/10 text-primary">
                        <MessageCircle className="h-3 w-3 mr-1" />
                        {messageCount}
                      </Badge>
                      <ChevronRight className="h-5 w-5 text-muted-foreground" />
                    </div>
                  </div>
                  
                  {latestMessage ? (
                    <div className="text-sm text-muted-foreground">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="font-medium text-foreground/80">{latestSenderName}:</span>
                        {latestMessage.channel !== "internal" && (
                          <Badge variant="outline" className={`text-[10px] px-1.5 py-0 ${getChannelColor(latestMessage.channel)}`}>
                            {latestMessage.channel}
                          </Badge>
                        )}
                      </div>
                      <p className="truncate">{latestMessage.body}</p>
                      <p className="text-xs mt-1">{formatMessageTime(latestMessage.createdAt)}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No messages yet</p>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
