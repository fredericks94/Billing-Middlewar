import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { 
  Mail, 
  RefreshCw, 
  Download, 
  CheckCircle2, 
  AlertCircle, 
  Paperclip,
  Inbox,
  FolderOpen,
  Loader2,
  FileText,
  ArrowLeft
} from "lucide-react";
import { Link, useLocation } from "wouter";

interface OutlookEmail {
  id: string;
  subject: string;
  from: {
    emailAddress: {
      address: string;
      name: string;
    };
  };
  receivedDateTime: string;
  bodyPreview: string;
  hasAttachments: boolean;
  isRead: boolean;
}

interface MailFolder {
  id: string;
  displayName: string;
  totalItemCount: number;
  unreadItemCount: number;
}

interface ConnectionStatus {
  connected: boolean;
  email?: string;
  error?: string;
}

export default function EmailInbox() {
  const [selectedFolder, setSelectedFolder] = useState("Inbox");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const { toast } = useToast();

  const { data: connectionStatus, isLoading: checkingConnection, refetch: recheckConnection } = useQuery<ConnectionStatus>({
    queryKey: ["/api/email/status"],
  });

  const { data: folders, isLoading: loadingFolders } = useQuery<MailFolder[]>({
    queryKey: ["/api/email/folders"],
    enabled: connectionStatus?.connected === true,
  });

  const { data: emails, isLoading: loadingEmails, refetch: refetchEmails } = useQuery<OutlookEmail[]>({
    queryKey: ["/api/email/recent", selectedFolder],
    enabled: connectionStatus?.connected === true,
  });

  const processEmailMutation = useMutation({
    mutationFn: (messageId: string) => apiRequest("POST", `/api/email/${messageId}/process`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/email/recent"] });
      toast({
        title: "Email Processed",
        description: "Invoice data has been extracted and added to the review queue.",
      });
      setProcessingId(null);
    },
    onError: (error) => {
      toast({
        title: "Processing Failed",
        description: String(error),
        variant: "destructive",
      });
      setProcessingId(null);
    },
  });

  const syncEmailsMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/email/sync", { folder: selectedFolder, limit: 10 }),
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/emails"] });
      queryClient.invalidateQueries({ queryKey: ["/api/stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/email/recent"] });
      toast({
        title: "Sync Complete",
        description: `Processed ${data.processed} emails${data.failed > 0 ? `, ${data.failed} failed` : ""}.`,
      });
    },
    onError: (error) => {
      toast({
        title: "Sync Failed",
        description: String(error),
        variant: "destructive",
      });
    },
  });

  const handleProcessEmail = (messageId: string) => {
    setProcessingId(messageId);
    processEmailMutation.mutate(messageId);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = diff / (1000 * 60 * 60);
    
    if (hours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  if (checkingConnection) {
    return (
      <div className="p-4 md:p-6 space-y-4 overflow-hidden">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!connectionStatus?.connected) {
    return (
      <div className="p-4 md:p-6 overflow-hidden">
        <Card className="max-w-lg mx-auto">
          <CardHeader className="text-center">
            <div className="mx-auto w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-4">
              <AlertCircle className="h-6 w-6 text-muted-foreground" />
            </div>
            <CardTitle>Email Not Connected</CardTitle>
            <CardDescription>
              {connectionStatus?.error || "Connect your Outlook account to sync emails automatically."}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-center">
            <Button onClick={() => recheckConnection()} data-testid="button-retry-connection">
              <RefreshCw className="mr-2 h-4 w-4" />
              Retry Connection
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link href="/financial">
            <Button variant="ghost" size="icon" data-testid="button-back-to-financial">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-semibold" data-testid="text-page-title">Email Inbox</h1>
            <p className="text-sm text-muted-foreground flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-green-500" />
              Connected as {connectionStatus.email}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {!loadingFolders && folders && (
            <Select value={selectedFolder} onValueChange={setSelectedFolder}>
              <SelectTrigger className="w-[180px]" data-testid="select-folder">
                <FolderOpen className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Select folder" />
              </SelectTrigger>
              <SelectContent>
                {folders.map((folder) => (
                  <SelectItem key={folder.id} value={folder.displayName}>
                    {folder.displayName} ({folder.unreadItemCount})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button 
            variant="outline" 
            onClick={() => refetchEmails()}
            data-testid="button-refresh"
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <Button 
            onClick={() => syncEmailsMutation.mutate()}
            disabled={syncEmailsMutation.isPending}
            data-testid="button-sync-all"
          >
            {syncEmailsMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Download className="h-4 w-4 mr-2" />
            )}
            Sync Unread
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Inbox className="h-5 w-5" />
            {selectedFolder}
          </CardTitle>
          <CardDescription>
            Click "Process" to extract invoice data from an email
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loadingEmails ? (
            <div className="p-4 space-y-4">
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="flex items-center gap-4">
                  <Skeleton className="h-10 w-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : !emails || emails.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Mail className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No emails in this folder</p>
            </div>
          ) : (
            <ScrollArea className="h-[500px]">
              <div className="divide-y">
                {emails.map((email) => (
                  <div 
                    key={email.id}
                    className={`p-4 hover-elevate transition-colors ${!email.isRead ? 'bg-primary/5' : ''}`}
                    data-testid={`email-row-${email.id}`}
                  >
                    <div className="flex items-start gap-4">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${!email.isRead ? 'bg-primary/10' : 'bg-muted'}`}>
                        <Mail className={`h-5 w-5 ${!email.isRead ? 'text-primary' : 'text-muted-foreground'}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className={`font-medium truncate ${!email.isRead ? '' : 'text-muted-foreground'}`}>
                            {email.from?.emailAddress?.name || email.from?.emailAddress?.address}
                          </span>
                          {!email.isRead && (
                            <Badge variant="secondary" className="text-xs">New</Badge>
                          )}
                          {email.hasAttachments && (
                            <Paperclip className="h-3 w-3 text-muted-foreground" />
                          )}
                          <span className="text-xs text-muted-foreground ml-auto">
                            {formatDate(email.receivedDateTime)}
                          </span>
                        </div>
                        <p className={`text-sm truncate ${!email.isRead ? 'font-medium' : ''}`}>
                          {email.subject || "(No subject)"}
                        </p>
                        <p className="text-xs text-muted-foreground truncate mt-1">
                          {email.bodyPreview}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => handleProcessEmail(email.id)}
                        disabled={processingId === email.id}
                        data-testid={`button-process-${email.id}`}
                      >
                        {processingId === email.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <>
                            <FileText className="h-4 w-4 mr-1" />
                            Process
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
