import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
} from "lucide-react";
import type { JobMessage } from "@shared/schema";

interface CachedJob {
  id: number;
  jobtreadId: string;
  name: string;
  number?: string;
  status?: string;
  customerName?: string;
}

const CHANNELS = [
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

export default function MessagesPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeChannel, setActiveChannel] = useState("all");
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [messageChannel, setMessageChannel] = useState("internal");

  const { data: jobs = [], isLoading: jobsLoading } = useQuery<CachedJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const { data: allMessages = [], isLoading: messagesLoading, refetch: refetchMessages } = useQuery<JobMessage[]>({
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

  const filteredJobs = jobs.filter(job => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      job.name.toLowerCase().includes(query) ||
      job.number?.toLowerCase().includes(query) ||
      job.customerName?.toLowerCase().includes(query)
    );
  });

  const getJobMessageCount = (jobId: string, channel?: string) => {
    return allMessages.filter(m => 
      m.jobId === jobId && (!channel || channel === "all" || m.channel === channel)
    ).length;
  };

  const getLatestMessage = (jobId: string) => {
    return allMessages.find(m => m.jobId === jobId);
  };

  const selectedJob = jobs.find(j => j.jobtreadId === selectedJobId);
  const filteredMessages = selectedJobMessages.filter(m =>
    activeChannel === "all" || m.channel === activeChannel
  );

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
              <div className="space-y-3">
                {filteredMessages.map(msg => {
                  const ChannelIcon = getChannelIcon(msg.channel);
                  const isCurrentUser = msg.postedById === String(user?.id);
                  
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-3 ${isCurrentUser ? 'flex-row-reverse' : ''}`}
                      data-testid={`message-${msg.id}`}
                    >
                      <Avatar className="h-8 w-8 shrink-0">
                        <AvatarFallback className="text-xs">
                          {msg.postedByType === "user" ? "U" : msg.postedByType[0].toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className={`flex-1 max-w-[80%] ${isCurrentUser ? 'text-right' : ''}`}>
                        <div className="flex items-center gap-2 mb-1">
                          {!isCurrentUser && (
                            <span className="text-sm font-medium">
                              {msg.postedByType === "user" ? "Staff" : msg.postedByType}
                            </span>
                          )}
                          <Badge variant="secondary" className={`text-xs ${getChannelColor(msg.channel)}`}>
                            <ChannelIcon className="h-3 w-3 mr-1" />
                            {msg.channel}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatMessageTime(msg.createdAt)}
                          </span>
                        </div>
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
            <div className="flex gap-2 mb-3">
              {CHANNELS.filter(c => c.value !== "all").map(ch => (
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
          <p className="text-muted-foreground">Communicate with team, clients, and vendors</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="relative flex-1 max-w-md">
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

      {jobsLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Skeleton key={i} className="h-32 w-full" />
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <Card className="premium-card">
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Inbox className="h-16 w-16 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-medium mb-2">No Jobs Found</h3>
            <p className="text-muted-foreground text-center max-w-md">
              {searchQuery 
                ? "No jobs match your search. Try a different search term."
                : "No jobs available. Jobs will appear here once synced from JobTread."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredJobs.map(job => {
            const messageCount = getJobMessageCount(job.jobtreadId, activeChannel);
            const latestMessage = getLatestMessage(job.jobtreadId);
            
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
                    <ChevronRight className="h-5 w-5 text-muted-foreground shrink-0" />
                  </div>
                  
                  {latestMessage ? (
                    <div className="text-sm text-muted-foreground">
                      <p className="truncate">{latestMessage.body}</p>
                      <p className="text-xs mt-1">{formatMessageTime(latestMessage.createdAt)}</p>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">No messages yet</p>
                  )}
                  
                  {messageCount > 0 && (
                    <Badge variant="secondary" className="mt-3">
                      <MessageCircle className="h-3 w-3 mr-1" />
                      {messageCount} message{messageCount !== 1 ? 's' : ''}
                    </Badge>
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
