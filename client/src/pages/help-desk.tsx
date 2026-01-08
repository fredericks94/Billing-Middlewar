import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
  HelpCircle, 
  Book, 
  MessageSquare, 
  Video, 
  FileText, 
  ExternalLink,
  Clock,
  CheckCircle2,
  AlertCircle,
  Mail,
  Phone
} from "lucide-react";

const helpTopics = [
  {
    id: "getting-started",
    title: "Getting Started",
    description: "Learn the basics of CrewIQ",
    icon: Book,
    articles: 5,
  },
  {
    id: "time-tracking",
    title: "Time Tracking & GPS",
    description: "Clock in/out, timesheets, and travel logs",
    icon: Clock,
    articles: 8,
  },
  {
    id: "invoices",
    title: "Invoice Processing",
    description: "AI-powered invoice extraction and approvals",
    icon: FileText,
    articles: 6,
  },
  {
    id: "jobs",
    title: "Job Management",
    description: "Creating and managing construction jobs",
    icon: CheckCircle2,
    articles: 12,
  },
];

const recentUpdates = [
  { title: "AI Daily Log Review", date: "Jan 8, 2026", type: "New Feature" },
  { title: "Mobile Quick Actions", date: "Jan 7, 2026", type: "Improvement" },
  { title: "Bulk Import Tool", date: "Jan 5, 2026", type: "New Feature" },
];

export default function HelpDeskPage() {
  return (
    <div className="p-4 md:p-6 space-y-6 max-w-4xl mx-auto">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight" data-testid="heading-help-desk">
          Help Desk
        </h1>
        <p className="text-muted-foreground">
          Find answers, learn features, and get support
        </p>
      </div>

      <Card className="bg-primary/5 border-primary/20">
        <CardContent className="p-4 md:p-6">
          <div className="flex flex-col md:flex-row items-start md:items-center gap-4">
            <div className="p-3 rounded-full bg-primary/10">
              <HelpCircle className="h-8 w-8 text-primary" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-medium">Need help with something?</h2>
              <p className="text-sm text-muted-foreground mt-1">
                Browse our help topics below or contact our support team directly.
              </p>
            </div>
            <div className="flex gap-2 w-full md:w-auto">
              <Button variant="outline" className="flex-1 md:flex-none gap-2" data-testid="button-email-support">
                <Mail className="h-4 w-4" />
                Email Support
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="space-y-4">
        <h2 className="text-lg font-medium">Help Topics</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {helpTopics.map((topic) => {
            const Icon = topic.icon;
            return (
              <Card 
                key={topic.id} 
                className="hover-elevate cursor-pointer"
                data-testid={`help-topic-${topic.id}`}
              >
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className="p-2 rounded-lg bg-muted">
                      <Icon className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-medium">{topic.title}</h3>
                        <Badge variant="secondary" className="shrink-0">
                          {topic.articles} articles
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground mt-1">
                        {topic.description}
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-medium">Recent Updates</h2>
        <Card>
          <CardContent className="p-0 divide-y">
            {recentUpdates.map((update, index) => (
              <div 
                key={index} 
                className="flex items-center justify-between gap-3 p-4"
                data-testid={`recent-update-${index}`}
              >
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded bg-primary/10">
                    <AlertCircle className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">{update.title}</p>
                    <p className="text-xs text-muted-foreground">{update.date}</p>
                  </div>
                </div>
                <Badge variant="outline">{update.type}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-lg font-medium">Quick Links</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <Button variant="outline" className="justify-start gap-2 h-auto py-3" data-testid="button-video-tutorials">
            <Video className="h-4 w-4" />
            Video Tutorials
          </Button>
          <Button variant="outline" className="justify-start gap-2 h-auto py-3" data-testid="button-documentation">
            <Book className="h-4 w-4" />
            Documentation
          </Button>
          <Button variant="outline" className="justify-start gap-2 h-auto py-3" data-testid="button-feature-requests">
            <MessageSquare className="h-4 w-4" />
            Feature Requests
          </Button>
        </div>
      </div>

      <Card className="bg-muted/50">
        <CardContent className="p-4 text-center">
          <p className="text-sm text-muted-foreground">
            Can't find what you're looking for? Contact us at{" "}
            <a href="mailto:support@crewiq.com" className="text-primary hover:underline">
              support@crewiq.com
            </a>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
