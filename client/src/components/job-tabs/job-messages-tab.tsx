import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, MessageSquare, Users, Building2, Truck, Send, Loader2 } from "lucide-react";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import type { JobtreadJob, JobMessage } from "@shared/schema";
import { format } from "date-fns";

interface JobMessagesTabProps {
  jobId: string;
  job: JobtreadJob;
}

type Channel = "internal" | "client" | "vendor";

export default function JobMessagesTab({ jobId, job }: JobMessagesTabProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [activeChannel, setActiveChannel] = useState<Channel>("internal");
  const [composerOpen, setComposerOpen] = useState(false);
  const [messageText, setMessageText] = useState("");

  const { data: messages = [], isLoading } = useQuery<JobMessage[]>({
    queryKey: ["/api/jobs", jobId, "messages"],
    queryFn: async () => {
      const response = await fetch(`/api/jobs/${jobId}/messages`);
      if (!response.ok) throw new Error("Failed to fetch messages");
      return response.json();
    },
  });

  const createMessageMutation = useMutation({
    mutationFn: async (data: { channel: Channel; body: string }) => {
      const response = await apiRequest("POST", `/api/jobs/${jobId}/messages`, {
        channel: data.channel,
        body: data.body,
        postedByType: "user",
        postedById: user?.id?.toString() || "1",
        postedByName: user?.firstName && user?.lastName 
          ? `${user.firstName} ${user.lastName}` 
          : user?.email || "User",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/jobs", jobId, "messages"] });
      setComposerOpen(false);
      setMessageText("");
      toast({
        title: "Message Sent",
        description: "Your message has been posted.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSendMessage = () => {
    if (!messageText.trim()) return;
    createMessageMutation.mutate({
      channel: activeChannel,
      body: messageText.trim(),
    });
  };

  const openComposer = (channel: Channel) => {
    setActiveChannel(channel);
    setComposerOpen(true);
  };

  const filteredMessages = messages.filter(m => m.channel === activeChannel);

  const getChannelIcon = (channel: Channel) => {
    switch (channel) {
      case "internal": return <Users className="h-4 w-4" />;
      case "client": return <Building2 className="h-4 w-4" />;
      case "vendor": return <Truck className="h-4 w-4" />;
    }
  };

  const getChannelLabel = (channel: Channel) => {
    switch (channel) {
      case "internal": return "Internal";
      case "client": return "Client";
      case "vendor": return "Vendor";
    }
  };

  const getEmptyState = (channel: Channel) => {
    switch (channel) {
      case "internal":
        return {
          icon: <Users className="h-12 w-12 text-muted-foreground mb-4" />,
          title: "No Internal Messages",
          description: "Internal team discussions for this job.",
          buttonLabel: "Start Discussion",
        };
      case "client":
        return {
          icon: <Building2 className="h-12 w-12 text-muted-foreground mb-4" />,
          title: "No Client Messages",
          description: "Messages with the client will appear here.",
          buttonLabel: "Message Client",
        };
      case "vendor":
        return {
          icon: <Truck className="h-12 w-12 text-muted-foreground mb-4" />,
          title: "No Vendor Messages",
          description: "Messages with vendors and subcontractors.",
          buttonLabel: "Message Vendor",
        };
    }
  };

  const renderMessages = (channel: Channel) => {
    const channelMessages = messages.filter(m => m.channel === channel);
    const emptyState = getEmptyState(channel);

    if (isLoading) {
      return (
        <Card>
          <CardContent className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </CardContent>
        </Card>
      );
    }

    if (channelMessages.length === 0) {
      return (
        <Card className="premium-card">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="p-4 bg-primary/10 dark:bg-primary/20 rounded-full mb-4">
              {channel === "internal" && <Users className="h-12 w-12 text-primary" />}
              {channel === "client" && <Building2 className="h-12 w-12 text-primary" />}
              {channel === "vendor" && <Truck className="h-12 w-12 text-primary" />}
            </div>
            <h3 className="text-lg font-medium mb-2">{emptyState.title}</h3>
            <p className="text-sm text-muted-foreground text-center max-w-md mb-4">
              {emptyState.description}
            </p>
            <Button 
              className="neon-glow" 
              onClick={() => openComposer(channel)}
              data-testid={`button-start-${channel}`}
            >
              <MessageSquare className="h-4 w-4 mr-2" />
              {emptyState.buttonLabel}
            </Button>
          </CardContent>
        </Card>
      );
    }

    return (
      <Card className="premium-card">
        <CardContent className="p-4">
          <ScrollArea className="h-[400px]">
            <div className="space-y-4">
              {channelMessages.map((message) => (
                <div key={message.id} className="flex gap-3" data-testid={`message-${message.id}`}>
                  <Avatar className="h-8 w-8 flex-shrink-0">
                    <AvatarFallback className="text-xs bg-primary/10 text-primary">
                      {message.postedByName?.split(" ").map(n => n[0]).join("").toUpperCase() || "U"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-medium text-sm">{message.postedByName || "User"}</span>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(message.createdAt), "MMM d, h:mm a")}
                      </span>
                    </div>
                    <p className="text-sm mt-1 whitespace-pre-wrap">{message.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
          <div className="mt-4 pt-4 border-t">
            <Button className="neon-glow" onClick={() => openComposer(channel)} data-testid={`button-reply-${channel}`}>
              <MessageSquare className="h-4 w-4 mr-2" />
              Reply
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="p-4 space-y-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-primary">Messages</h2>
        <Button className="neon-glow" onClick={() => openComposer(activeChannel)} data-testid="button-new-message">
          <Plus className="h-4 w-4 mr-2" />
          New Message
        </Button>
      </div>

      <Tabs 
        value={activeChannel} 
        onValueChange={(v) => setActiveChannel(v as Channel)}
      >
        <TabsList className="glass-card">
          <TabsTrigger value="internal" data-testid="tab-msg-internal" className="hover-glow data-[state=active]:neon-glow-sm">
            <Users className="h-4 w-4 mr-2" />
            Internal
          </TabsTrigger>
          <TabsTrigger value="client" data-testid="tab-msg-client" className="hover-glow data-[state=active]:neon-glow-sm">
            <Building2 className="h-4 w-4 mr-2" />
            Client
          </TabsTrigger>
          <TabsTrigger value="vendor" data-testid="tab-msg-vendor" className="hover-glow data-[state=active]:neon-glow-sm">
            <Truck className="h-4 w-4 mr-2" />
            Vendor
          </TabsTrigger>
        </TabsList>

        <TabsContent value="internal" className="mt-4">
          {renderMessages("internal")}
        </TabsContent>

        <TabsContent value="client" className="mt-4">
          {renderMessages("client")}
        </TabsContent>

        <TabsContent value="vendor" className="mt-4">
          {renderMessages("vendor")}
        </TabsContent>
      </Tabs>

      <Dialog open={composerOpen} onOpenChange={setComposerOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {getChannelIcon(activeChannel)}
              New {getChannelLabel(activeChannel)} Message
            </DialogTitle>
            <DialogDescription>
              Post a message to the {activeChannel} channel for {job.name}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Textarea
              placeholder="Type your message..."
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="min-h-[120px]"
              data-testid="input-message-body"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setComposerOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSendMessage}
              disabled={!messageText.trim() || createMessageMutation.isPending}
              data-testid="button-send-message"
            >
              {createMessageMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <Send className="h-4 w-4 mr-2" />
              )}
              Send
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
