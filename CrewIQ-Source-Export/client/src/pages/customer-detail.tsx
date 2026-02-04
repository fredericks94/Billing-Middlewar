import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useParams, Link } from "wouter";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { motion, AnimatePresence } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { fadeInUp, tabContentVariant, staggerContainer, listItemVariant } from "@/lib/motion";
import {
  ArrowLeft,
  User,
  Mail,
  Phone,
  MapPin,
  Building2,
  Edit,
  Plus,
  Briefcase,
  Activity,
  Users,
  Map,
  DollarSign,
  Calendar,
  ExternalLink,
  Send,
  Clock,
  FileText,
  TrendingUp,
  CheckCircle2,
  AlertCircle
} from "lucide-react";
import type { Contact, PortalUser, JobtreadJob } from "@shared/schema";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const contactFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  company: z.string().optional(),
  email: z.string().email("Invalid email").or(z.literal("")).optional(),
  phone: z.string().optional(),
  billingAddress: z.string().optional(),
});

type ContactFormData = z.infer<typeof contactFormSchema>;

const portalUserFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email"),
});

type PortalUserFormData = z.infer<typeof portalUserFormSchema>;

function getInitials(name: string, company?: string | null): string {
  if (company) {
    return company.charAt(0).toUpperCase();
  }
  const parts = name.split(" ");
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
  }
  return name.charAt(0).toUpperCase();
}

function formatCurrency(amount: number | null | undefined): string {
  if (amount == null) return "$0.00";
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
  }).format(amount);
}

function formatDate(date: Date | string | null): string {
  if (!date) return "-";
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getStatusBadgeClass(status: string | null): string {
  const statusLower = status?.toLowerCase() || "";
  if (statusLower.includes("complete")) return "bg-cyan-500/10 text-cyan-600 border-cyan-500/20";
  if (statusLower.includes("sold") || statusLower.includes("approved")) return "bg-green-500/10 text-green-600 border-green-500/20";
  if (statusLower.includes("quoted")) return "bg-yellow-500/10 text-yellow-600 border-yellow-500/20";
  if (statusLower.includes("estimating")) return "bg-orange-500/10 text-orange-600 border-orange-500/20";
  if (statusLower.includes("lead")) return "bg-red-500/10 text-red-600 border-red-500/20";
  if (statusLower.includes("declined") || statusLower.includes("lost")) return "bg-slate-500/10 text-slate-600 border-slate-500/20";
  return "bg-muted text-muted-foreground";
}

const defaultIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

L.Marker.prototype.options.icon = defaultIcon;

function OverviewTab({ 
  contact, 
  jobs 
}: { 
  contact: Contact; 
  jobs: JobtreadJob[];
}) {
  const activeJobs = jobs.filter(j => 
    !["complete", "completed", "declined", "lost", "did_not_win"].includes(j.status?.toLowerCase() || "")
  );
  
  const totalRevenue = jobs.reduce((sum, job) => sum + (job.paidInvoices || 0), 0);
  
  const recentActivity = useMemo(() => {
    const activities: Array<{
      id: string;
      type: string;
      title: string;
      subtitle: string;
      date: Date;
      icon: typeof Briefcase;
    }> = [];
    
    jobs.forEach(job => {
      if (job.status) {
        activities.push({
          id: `job-${job.id}`,
          type: "job_status",
          title: `Job: ${job.name}`,
          subtitle: `Status: ${job.status}`,
          date: new Date(),
          icon: Briefcase,
        });
      }
    });
    
    return activities.slice(0, 10);
  }, [jobs]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <Briefcase className="h-8 w-8 mx-auto mb-2 text-primary" />
              <div className="text-3xl font-bold" data-testid="text-total-jobs">
                {jobs.length}
              </div>
              <div className="text-sm text-muted-foreground">Total Jobs</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <Activity className="h-8 w-8 mx-auto mb-2 text-green-500" />
              <div className="text-3xl font-bold" data-testid="text-active-jobs">
                {activeJobs.length}
              </div>
              <div className="text-sm text-muted-foreground">Active Jobs</div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <DollarSign className="h-8 w-8 mx-auto mb-2 text-emerald-500" />
              <div className="text-3xl font-bold" data-testid="text-total-revenue">
                {formatCurrency(totalRevenue)}
              </div>
              <div className="text-sm text-muted-foreground">Total Revenue</div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Recent Activity
          </CardTitle>
          <CardDescription>Latest job activity for this customer</CardDescription>
        </CardHeader>
        <CardContent>
          {jobs.length > 0 ? (
            <div className="space-y-4">
              {jobs.slice(0, 5).map((job) => (
                <div key={job.id} className="flex items-start gap-3 py-3 border-b last:border-0">
                  <div className="rounded-full p-2 bg-primary/10">
                    <Briefcase className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium">{job.name}</p>
                    <p className="text-sm text-muted-foreground">{job.address || "No address"}</p>
                  </div>
                  <div className="text-right">
                    <Badge className={getStatusBadgeClass(job.status)}>
                      {job.status || "Unknown"}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Activity className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No activity yet</p>
              <p className="text-sm">Activity will appear here as jobs progress</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function JobsTab({ jobs }: { jobs: JobtreadJob[] }) {
  if (jobs.length === 0) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="text-center text-muted-foreground">
            <Briefcase className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No jobs found for this customer</p>
            <p className="text-sm">Jobs will appear here when created</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Briefcase className="h-5 w-5" />
          Customer Jobs
        </CardTitle>
        <CardDescription>All jobs associated with this customer</CardDescription>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Job</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Value</TableHead>
              <TableHead className="w-16"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {jobs.map((job) => (
              <TableRow key={job.id} data-testid={`row-job-${job.id}`}>
                <TableCell>
                  <div>
                    <p className="font-medium">{job.name}</p>
                    {job.number && (
                      <p className="text-xs text-muted-foreground">#{job.number}</p>
                    )}
                  </div>
                </TableCell>
                <TableCell>
                  <p className="text-sm text-muted-foreground">
                    {job.address || job.locationAddress || "-"}
                  </p>
                </TableCell>
                <TableCell>
                  <Badge className={getStatusBadgeClass(job.status)}>
                    {job.status || "Unknown"}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {formatCurrency(job.approvedOrders || 0)}
                </TableCell>
                <TableCell>
                  <Link href={`/jobs/${job.jobtreadId}`}>
                    <Button size="icon" variant="ghost" data-testid={`button-view-job-${job.id}`}>
                      <ExternalLink className="h-4 w-4" />
                    </Button>
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}

function PortalUsersTab({ 
  contactId, 
  portalUsers, 
  isLoading,
  onInviteUser 
}: { 
  contactId: number;
  portalUsers: PortalUser[];
  isLoading: boolean;
  onInviteUser: () => void;
}) {
  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-6">
          <div className="space-y-2">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Portal Users
            </CardTitle>
            <CardDescription>Users with access to the client portal</CardDescription>
          </div>
          <Button onClick={onInviteUser} data-testid="button-invite-portal-user">
            <Plus className="h-4 w-4 mr-2" />
            Invite User
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {portalUsers.length > 0 ? (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>User</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Login</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {portalUsers.map((user) => (
                <TableRow key={user.id} data-testid={`row-portal-user-${user.id}`}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar className="h-8 w-8">
                        <AvatarFallback>
                          {user.name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-medium">{user.name}</span>
                    </div>
                  </TableCell>
                  <TableCell>{user.email}</TableCell>
                  <TableCell>
                    <Badge variant={user.status === "active" ? "default" : "secondary"}>
                      {user.status === "active" ? (
                        <><CheckCircle2 className="h-3 w-3 mr-1" /> Active</>
                      ) : user.status === "invited" ? (
                        <><Send className="h-3 w-3 mr-1" /> Invited</>
                      ) : (
                        <><AlertCircle className="h-3 w-3 mr-1" /> Inactive</>
                      )}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {user.lastLoginAt ? formatDate(user.lastLoginAt) : "Never"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="text-center py-8 text-muted-foreground">
            <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No portal users</p>
            <p className="text-sm">Invite users to give them access to the client portal</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function LocationTab({ address }: { address: string | null | undefined }) {
  const [coordinates, setCoordinates] = useState<[number, number] | null>(null);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeError, setGeocodeError] = useState<string | null>(null);

  useEffect(() => {
    if (!address) {
      setGeocodeError("No billing address provided");
      return;
    }

    const geocodeAddress = async () => {
      setIsGeocoding(true);
      setGeocodeError(null);
      
      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address)}&limit=1`
        );
        const data = await response.json();
        
        if (data && data.length > 0) {
          setCoordinates([parseFloat(data[0].lat), parseFloat(data[0].lon)]);
        } else {
          setGeocodeError("Could not find location for this address");
        }
      } catch (error) {
        setGeocodeError("Failed to geocode address");
      } finally {
        setIsGeocoding(false);
      }
    };

    geocodeAddress();
  }, [address]);

  if (isGeocoding) {
    return (
      <Card>
        <CardContent className="py-12">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-4" />
            <p className="text-muted-foreground">Loading map...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (geocodeError || !coordinates) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Map className="h-5 w-5" />
            Location
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <MapPin className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>{geocodeError || "No location available"}</p>
            {address && (
              <p className="text-sm mt-2">Address: {address}</p>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Map className="h-5 w-5" />
          Location
        </CardTitle>
        <CardDescription>{address}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-[400px] rounded-lg overflow-hidden border">
          <MapContainer
            center={coordinates}
            zoom={15}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <Marker position={coordinates}>
              <Popup>{address}</Popup>
            </Marker>
          </MapContainer>
        </div>
      </CardContent>
    </Card>
  );
}

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const contactId = parseInt(id || "0");
  const { toast } = useToast();
  
  const [activeTab, setActiveTab] = useState("overview");
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);

  const { data: contact, isLoading: contactLoading } = useQuery<Contact>({
    queryKey: ["/api/contacts", contactId],
    enabled: contactId > 0,
  });

  const { data: portalUsers = [], isLoading: portalUsersLoading } = useQuery<PortalUser[]>({
    queryKey: ["/api/portal-users", { contactId }],
    enabled: contactId > 0,
  });

  const { data: allJobs = [] } = useQuery<JobtreadJob[]>({
    queryKey: ["/api/jobtread/cached-jobs"],
  });

  const customerJobs = useMemo(() => {
    if (!contact) return [];
    return allJobs.filter(job => 
      job.customerName?.toLowerCase() === contact.name?.toLowerCase() ||
      job.customerName?.toLowerCase() === contact.company?.toLowerCase()
    );
  }, [allJobs, contact]);

  const contactForm = useForm<ContactFormData>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      name: "",
      company: "",
      email: "",
      phone: "",
      billingAddress: "",
    },
  });

  const portalUserForm = useForm<PortalUserFormData>({
    resolver: zodResolver(portalUserFormSchema),
    defaultValues: {
      name: "",
      email: "",
    },
  });

  useEffect(() => {
    if (contact) {
      contactForm.reset({
        name: contact.name || "",
        company: contact.company || "",
        email: contact.email || "",
        phone: contact.phone || "",
        billingAddress: contact.billingAddress || "",
      });
    }
  }, [contact, contactForm]);

  const updateContactMutation = useMutation({
    mutationFn: async (data: ContactFormData) => {
      const response = await apiRequest("PATCH", `/api/contacts/${contactId}`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contacts", contactId] });
      toast({ title: "Contact updated successfully" });
      setIsEditDialogOpen(false);
    },
    onError: () => {
      toast({ title: "Failed to update contact", variant: "destructive" });
    },
  });

  const createPortalUserMutation = useMutation({
    mutationFn: async (data: PortalUserFormData) => {
      const response = await apiRequest("POST", "/api/portal-users", {
        ...data,
        contactId,
        status: "invited",
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/portal-users", { contactId }] });
      toast({ title: "Portal user invited successfully" });
      setIsInviteDialogOpen(false);
      portalUserForm.reset();
    },
    onError: () => {
      toast({ title: "Failed to invite portal user", variant: "destructive" });
    },
  });

  const handleSubmitContact = (data: ContactFormData) => {
    updateContactMutation.mutate(data);
  };

  const handleSubmitPortalUser = (data: PortalUserFormData) => {
    createPortalUserMutation.mutate(data);
  };

  if (contactLoading) {
    return (
      <div className="container max-w-7xl py-8 px-4 md:px-8 space-y-6">
        <div className="flex items-center gap-4">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-6 w-48" />
            <Skeleton className="h-4 w-32" />
          </div>
        </div>
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!contact) {
    return (
      <div className="container max-w-7xl py-8 px-4 md:px-8">
        <Card>
          <CardContent className="py-12">
            <div className="text-center text-muted-foreground">
              <User className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Customer not found</p>
              <Link href="/vendors">
                <Button variant="outline" className="mt-4">
                  Back to Customers
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <motion.div 
      className="container max-w-7xl py-8 px-4 md:px-8 space-y-6"
      variants={fadeInUp}
      initial="initial"
      animate="animate"
    >
      <div className="flex items-center gap-4 mb-6">
        <Link href="/vendors">
          <Button variant="ghost" size="icon" data-testid="button-back">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div className="flex items-center gap-4 flex-1">
          <Avatar className="h-16 w-16 border-2 border-primary/20">
            <AvatarFallback className="text-xl font-semibold bg-primary/10 text-primary">
              {getInitials(contact.name, contact.company)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold" data-testid="text-customer-name">
                {contact.name}
              </h1>
              {contact.company && (
                <Badge variant="outline" className="flex items-center gap-1">
                  <Building2 className="h-3 w-3" />
                  {contact.company}
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
              {contact.email && (
                <span className="flex items-center gap-1">
                  <Mail className="h-3 w-3" />
                  {contact.email}
                </span>
              )}
              {contact.phone && (
                <span className="flex items-center gap-1">
                  <Phone className="h-3 w-3" />
                  {contact.phone}
                </span>
              )}
              {contact.billingAddress && (
                <span className="flex items-center gap-1">
                  <MapPin className="h-3 w-3" />
                  {contact.billingAddress}
                </span>
              )}
            </div>
          </div>
          <Button onClick={() => setIsEditDialogOpen(true)} data-testid="button-edit-contact">
            <Edit className="h-4 w-4 mr-2" />
            Edit
          </Button>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-4 max-w-xl">
          <TabsTrigger value="overview" className="flex items-center gap-2" data-testid="tab-overview">
            <Activity className="h-4 w-4" />
            <span className="hidden sm:inline">Overview</span>
          </TabsTrigger>
          <TabsTrigger value="jobs" className="flex items-center gap-2" data-testid="tab-jobs">
            <Briefcase className="h-4 w-4" />
            <span className="hidden sm:inline">Jobs</span>
          </TabsTrigger>
          <TabsTrigger value="portal" className="flex items-center gap-2" data-testid="tab-portal">
            <Users className="h-4 w-4" />
            <span className="hidden sm:inline">Portal</span>
          </TabsTrigger>
          <TabsTrigger value="location" className="flex items-center gap-2" data-testid="tab-location">
            <Map className="h-4 w-4" />
            <span className="hidden sm:inline">Location</span>
          </TabsTrigger>
        </TabsList>

        <AnimatePresence mode="wait">
          <TabsContent value="overview" className="mt-6">
            <motion.div
              key="overview"
              variants={tabContentVariant}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <OverviewTab contact={contact} jobs={customerJobs} />
            </motion.div>
          </TabsContent>

          <TabsContent value="jobs" className="mt-6">
            <motion.div
              key="jobs"
              variants={tabContentVariant}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <JobsTab jobs={customerJobs} />
            </motion.div>
          </TabsContent>

          <TabsContent value="portal" className="mt-6">
            <motion.div
              key="portal"
              variants={tabContentVariant}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <PortalUsersTab 
                contactId={contactId}
                portalUsers={portalUsers}
                isLoading={portalUsersLoading}
                onInviteUser={() => setIsInviteDialogOpen(true)}
              />
            </motion.div>
          </TabsContent>

          <TabsContent value="location" className="mt-6">
            <motion.div
              key="location"
              variants={tabContentVariant}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              <LocationTab address={contact.billingAddress} />
            </motion.div>
          </TabsContent>
        </AnimatePresence>
      </Tabs>

      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Contact</DialogTitle>
            <DialogDescription>Update customer contact information</DialogDescription>
          </DialogHeader>
          <Form {...contactForm}>
            <form onSubmit={contactForm.handleSubmit(handleSubmitContact)} className="space-y-4">
              <FormField
                control={contactForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-contact-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={contactForm.control}
                name="company"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Company</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-contact-company" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={contactForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} data-testid="input-contact-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={contactForm.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-contact-phone" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={contactForm.control}
                name="billingAddress"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Billing Address</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-contact-address" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={updateContactMutation.isPending}
                  data-testid="button-save-contact"
                >
                  {updateContactMutation.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Portal User</DialogTitle>
            <DialogDescription>Send an invitation to access the client portal</DialogDescription>
          </DialogHeader>
          <Form {...portalUserForm}>
            <form onSubmit={portalUserForm.handleSubmit(handleSubmitPortalUser)} className="space-y-4">
              <FormField
                control={portalUserForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} data-testid="input-portal-user-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={portalUserForm.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <Input type="email" {...field} data-testid="input-portal-user-email" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsInviteDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  type="submit" 
                  disabled={createPortalUserMutation.isPending}
                  data-testid="button-send-invite"
                >
                  {createPortalUserMutation.isPending ? "Sending..." : (
                    <>
                      <Send className="h-4 w-4 mr-2" />
                      Send Invitation
                    </>
                  )}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
