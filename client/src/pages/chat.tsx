import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Send, Bot, User, Loader2, MessageSquare, Sparkles, Briefcase, Shield } from "lucide-react";
import { useViewAsRole } from "@/contexts/view-as-role-context";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface CachedJob {
  id: number;
  jobtreadId: string;
  name: string;
  number?: string;
  status?: string;
  customerName?: string;
}

interface RoleData {
  role: string;
  permissions: string[];
}

function getRoleDisplayName(role: string): string {
  const roleNames: Record<string, string> = {
    admin: "Administrator",
    director: "Director",
    project_manager: "Project Manager",
    field_worker: "Field Worker",
    accounts: "Accounts",
    client: "Client",
    vendor: "Vendor",
  };
  return roleNames[role] || role;
}

function getInitialMessage(role: string, canViewFinancials: boolean): string {
  const baseMessage = "Hello! I'm your CrewIQ invoice assistant.";
  
  if (canViewFinancials) {
    return `${baseMessage} I can help you find information about your invoices, vendors, jobs, and amounts. Try asking me something like:\n\n- "What's the total amount of pending invoices?"\n- "Show me invoices from Builder's Supply"\n- "Which jobs have the most expenses?"`;
  } else {
    return `${baseMessage} Based on your role as ${getRoleDisplayName(role)}, I can help you find information about job assignments and invoice status. Try asking me:\n\n- "What invoices are associated with my jobs?"\n- "Show me the status of recent invoices"\n- "What materials were ordered for a specific job?"`;
  }
}

export default function ChatPage() {
  const [selectedJobId, setSelectedJobId] = useState<string>("");
  const { viewAsRole } = useViewAsRole();
  
  const { data: roleData } = useQuery<RoleData>({
    queryKey: ["/api/dashboard/role"],
  });
  
  const { data: jobs = [], isLoading: jobsLoading } = useQuery<CachedJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const userRole = viewAsRole || roleData?.role || "field_worker";
  const canViewFinancials = ["admin", "director", "project_manager", "accounts"].includes(userRole);
  
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      content: getInitialMessage(userRole, canViewFinancials),
      timestamp: new Date(),
    },
  ]);
  
  useEffect(() => {
    setMessages([
      {
        role: "assistant",
        content: getInitialMessage(userRole, canViewFinancials),
        timestamp: new Date(),
      },
    ]);
  }, [userRole, canViewFinancials]);

  const [inputValue, setInputValue] = useState("");
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const chatMutation = useMutation({
    mutationFn: async (message: string) => {
      const response = await apiRequest("POST", "/api/chat", { 
        message,
        jobId: selectedJobId && selectedJobId !== "all" ? selectedJobId : undefined,
        role: userRole,
      });
      return response.json();
    },
    onSuccess: (data) => {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: data.response,
          timestamp: new Date(),
        },
      ]);
    },
    onError: () => {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: "Sorry, I encountered an error. Please try again.",
          timestamp: new Date(),
        },
      ]);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || chatMutation.isPending) return;

    const userMessage = inputValue.trim();
    setInputValue("");
    
    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        content: userMessage,
        timestamp: new Date(),
      },
    ]);

    chatMutation.mutate(userMessage);
  };

  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  const suggestedQuestions = canViewFinancials
    ? [
        "What's the total of all pending invoices?",
        "Show me invoices from the Melbourne job",
        "Which vendor has the highest total?",
        "List all flagged invoices",
      ]
    : [
        "What invoices are assigned to my jobs?",
        "Show me recent invoice activity",
        "What materials were ordered recently?",
        "List all pending invoices",
      ];

  const selectedJob = jobs.find(j => j.jobtreadId === selectedJobId);
  const scopeLabel = selectedJobId && selectedJobId !== "all" && selectedJob
    ? `${selectedJob.name}${selectedJob.number ? ` (#${selectedJob.number})` : ""}`
    : "All Jobs";

  return (
    <div className="flex flex-col h-full p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold flex items-center gap-2">
          <MessageSquare className="h-6 w-6 text-primary" />
          Invoice Assistant
        </h1>
        <p className="text-muted-foreground mt-1">
          Ask questions about your invoices, vendors, and jobs
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Briefcase className="h-4 w-4 text-muted-foreground" />
          <Select
            value={selectedJobId}
            onValueChange={setSelectedJobId}
            disabled={jobsLoading}
          >
            <SelectTrigger 
              className="w-[280px]"
              data-testid="select-job-filter"
            >
              <SelectValue placeholder="All Jobs" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" data-testid="select-option-all-jobs">All Jobs</SelectItem>
              {jobs.map((job) => (
                <SelectItem 
                  key={job.jobtreadId} 
                  value={job.jobtreadId}
                  data-testid={`select-option-job-${job.jobtreadId}`}
                >
                  {job.name}{job.number ? ` (#${job.number})` : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-muted-foreground" />
          <Badge variant="outline" data-testid="badge-user-role">
            {getRoleDisplayName(userRole)}
          </Badge>
        </div>

        <Badge 
          variant="secondary" 
          className="ml-auto"
          data-testid="badge-chat-scope"
        >
          Chatting about: {scopeLabel}
        </Badge>
      </div>

      <Card className="flex-1 flex flex-col min-h-0">
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-base font-medium flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            AI-Powered Chat
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 flex flex-col p-0 min-h-0">
          <ScrollArea className="flex-1 p-4" ref={scrollAreaRef}>
            <div className="space-y-4">
              {messages.map((message, index) => (
                <div
                  key={index}
                  className={`flex gap-3 ${
                    message.role === "user" ? "justify-end" : "justify-start"
                  }`}
                  data-testid={`chat-message-${index}`}
                >
                  {message.role === "assistant" && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                      <Bot className="h-4 w-4 text-primary" />
                    </div>
                  )}
                  <div
                    className={`max-w-[80%] rounded-lg px-4 py-3 ${
                      message.role === "user"
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted"
                    }`}
                  >
                    <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                    <p className="text-xs opacity-60 mt-1">
                      {message.timestamp.toLocaleTimeString()}
                    </p>
                  </div>
                  {message.role === "user" && (
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                      <User className="h-4 w-4 text-primary-foreground" />
                    </div>
                  )}
                </div>
              ))}
              {chatMutation.isPending && (
                <div className="flex gap-3 justify-start">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                    <Bot className="h-4 w-4 text-primary" />
                  </div>
                  <div className="bg-muted rounded-lg px-4 py-3">
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>

          {messages.length === 1 && (
            <div className="px-4 pb-4">
              <p className="text-xs text-muted-foreground mb-2">Suggested questions:</p>
              <div className="flex flex-wrap gap-2">
                {suggestedQuestions.map((question, index) => (
                  <Button
                    key={index}
                    variant="outline"
                    size="sm"
                    onClick={() => setInputValue(question)}
                    data-testid={`suggested-question-${index}`}
                  >
                    {question}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="border-t p-4 flex gap-2"
          >
            <Input
              ref={inputRef}
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask about your invoices..."
              disabled={chatMutation.isPending}
              data-testid="input-chat-message"
            />
            <Button
              type="submit"
              disabled={!inputValue.trim() || chatMutation.isPending}
              data-testid="button-send-message"
            >
              {chatMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
