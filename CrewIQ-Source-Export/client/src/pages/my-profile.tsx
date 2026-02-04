import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import type { Employee, LeaveRequest } from "@shared/schema";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { 
  Camera, 
  Save, 
  Plus, 
  Calendar, 
  User, 
  Building, 
  Phone, 
  CreditCard, 
  Shield,
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  Loader2 
} from "lucide-react";
import { format } from "date-fns";

const personalDetailsSchema = z.object({
  bankAccountName: z.string().optional(),
  bankBsb: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  superFundName: z.string().optional(),
  superMemberNumber: z.string().optional(),
  taxFileNumber: z.string().optional(),
  emergencyContactName: z.string().optional(),
  emergencyContactPhone: z.string().optional(),
});

const leaveRequestSchema = z.object({
  leaveType: z.string().min(1, "Please select a leave type"),
  startDate: z.string().min(1, "Please select a start date"),
  endDate: z.string().min(1, "Please select an end date"),
  reason: z.string().optional(),
});

type PersonalDetailsFormData = z.infer<typeof personalDetailsSchema>;
type LeaveRequestFormData = z.infer<typeof leaveRequestSchema>;

function getStatusIcon(status: string) {
  switch (status) {
    case "approved":
      return <CheckCircle className="h-4 w-4 text-green-500" />;
    case "rejected":
      return <XCircle className="h-4 w-4 text-red-500" />;
    case "pending":
    default:
      return <Clock className="h-4 w-4 text-amber-500" />;
  }
}

function getStatusBadge(status: string) {
  switch (status) {
    case "approved":
      return <Badge className="jt-badge jt-badge-success">{status}</Badge>;
    case "rejected":
      return <Badge className="jt-badge jt-badge-error">{status}</Badge>;
    case "pending":
    default:
      return <Badge className="jt-badge jt-badge-warning">{status}</Badge>;
  }
}

function getLeaveTypeLabel(type: string) {
  const types: Record<string, string> = {
    annual: "Annual Leave",
    sick: "Sick Leave",
    personal: "Personal Leave",
    unpaid: "Unpaid Leave",
    other: "Other",
  };
  return types[type] || type;
}

export default function MyProfilePage() {
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [isLeaveDialogOpen, setIsLeaveDialogOpen] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const { data: currentEmployee, isLoading: employeesLoading, error: employeeError } = useQuery<Employee>({
    queryKey: ["/api/employees/me"],
  });

  const { data: leaveRequests = [], isLoading: leaveLoading } = useQuery<LeaveRequest[]>({
    queryKey: ["/api/leave-requests/my"],
    enabled: !!currentEmployee?.id,
  });

  const myLeaveRequests = leaveRequests;

  const personalDetailsForm = useForm<PersonalDetailsFormData>({
    resolver: zodResolver(personalDetailsSchema),
    defaultValues: {
      bankAccountName: currentEmployee?.bankAccountName || "",
      bankBsb: currentEmployee?.bankBsb || "",
      bankAccountNumber: currentEmployee?.bankAccountNumber || "",
      superFundName: currentEmployee?.superFundName || "",
      superMemberNumber: currentEmployee?.superMemberNumber || "",
      taxFileNumber: currentEmployee?.taxFileNumber || "",
      emergencyContactName: currentEmployee?.emergencyContactName || "",
      emergencyContactPhone: currentEmployee?.emergencyContactPhone || "",
    },
    values: {
      bankAccountName: currentEmployee?.bankAccountName || "",
      bankBsb: currentEmployee?.bankBsb || "",
      bankAccountNumber: currentEmployee?.bankAccountNumber || "",
      superFundName: currentEmployee?.superFundName || "",
      superMemberNumber: currentEmployee?.superMemberNumber || "",
      taxFileNumber: currentEmployee?.taxFileNumber || "",
      emergencyContactName: currentEmployee?.emergencyContactName || "",
      emergencyContactPhone: currentEmployee?.emergencyContactPhone || "",
    },
  });

  const leaveForm = useForm<LeaveRequestFormData>({
    resolver: zodResolver(leaveRequestSchema),
    defaultValues: {
      leaveType: "",
      startDate: "",
      endDate: "",
      reason: "",
    },
  });

  const updatePersonalDetailsMutation = useMutation({
    mutationFn: async (data: PersonalDetailsFormData) => {
      if (!currentEmployee?.id) throw new Error("Employee not found");
      return apiRequest("PATCH", `/api/employees/${currentEmployee.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees/me"] });
      toast({
        title: "Personal details updated",
        description: "Your personal details have been saved successfully.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update personal details",
        variant: "destructive",
      });
    },
  });

  const createLeaveRequestMutation = useMutation({
    mutationFn: async (data: LeaveRequestFormData) => {
      if (!currentEmployee?.id) throw new Error("Employee not found");
      return apiRequest("POST", "/api/leave-requests", {
        ...data,
        employeeId: currentEmployee.id,
        status: "pending",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leave-requests/my"] });
      setIsLeaveDialogOpen(false);
      leaveForm.reset();
      toast({
        title: "Leave request submitted",
        description: "Your leave request has been submitted for approval.",
      });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to submit leave request",
        variant: "destructive",
      });
    },
  });

  const uploadPhotoMutation = useMutation({
    mutationFn: async (file: File) => {
      if (!currentEmployee?.id) throw new Error("Employee not found");
      
      const formData = new FormData();
      formData.append("file", file);
      
      const response = await fetch("/api/upload/profile-photo", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      
      if (!response.ok) {
        throw new Error("Failed to upload photo");
      }
      
      const { url } = await response.json();
      
      return apiRequest("PATCH", `/api/employees/${currentEmployee.id}`, {
        profilePhotoUrl: url,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/employees/me"] });
      toast({
        title: "Photo updated",
        description: "Your profile photo has been updated successfully.",
      });
      setUploadingPhoto(false);
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to upload photo",
        variant: "destructive",
      });
      setUploadingPhoto(false);
    },
  });

  const handlePhotoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setUploadingPhoto(true);
      uploadPhotoMutation.mutate(file);
    }
  };

  const onSubmitPersonalDetails = (data: PersonalDetailsFormData) => {
    updatePersonalDetailsMutation.mutate(data);
  };

  const onSubmitLeaveRequest = (data: LeaveRequestFormData) => {
    createLeaveRequestMutation.mutate(data);
  };

  if (authLoading || employeesLoading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <Loader2 className="h-8 w-8 animate-spin text-primary" data-testid="loading-spinner" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="jt-page">
        <div className="flex flex-col items-center justify-center h-full min-h-[400px] gap-4">
          <AlertCircle className="h-12 w-12 text-muted-foreground" />
          <p className="text-lg text-muted-foreground">Please log in to view your profile</p>
        </div>
      </div>
    );
  }

  if (!currentEmployee) {
    return (
      <div className="jt-page">
        <div className="flex flex-col items-center justify-center h-full min-h-[400px] gap-4">
          <AlertCircle className="h-12 w-12 text-muted-foreground" />
          <p className="text-lg text-muted-foreground">No employee record found for your account</p>
          <p className="text-sm text-muted-foreground">Please contact your administrator to set up your employee profile</p>
        </div>
      </div>
    );
  }

  return (
    <div className="jt-page">
      <div className="jt-page-header">
        <div className="flex items-center gap-4">
          <User className="h-6 w-6 text-primary" />
          <h1 className="jt-page-title" data-testid="text-page-title">My Profile</h1>
        </div>
      </div>

      <div className="jt-page-content">
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader className="text-center">
              <div className="flex flex-col items-center gap-4">
                <div className="relative">
                  <Avatar className="h-32 w-32">
                    <AvatarImage 
                      src={currentEmployee.profilePhotoUrl || undefined} 
                      alt={`${currentEmployee.firstName} ${currentEmployee.lastName}`}
                      data-testid="img-profile-photo"
                    />
                    <AvatarFallback className="text-2xl">
                      {currentEmployee.firstName?.[0]}{currentEmployee.lastName?.[0]}
                    </AvatarFallback>
                  </Avatar>
                  <label 
                    htmlFor="photo-upload"
                    className="absolute bottom-0 right-0 p-2 bg-primary rounded-full cursor-pointer hover-elevate transition-all"
                    data-testid="button-upload-photo"
                  >
                    {uploadingPhoto ? (
                      <Loader2 className="h-4 w-4 text-primary-foreground animate-spin" />
                    ) : (
                      <Camera className="h-4 w-4 text-primary-foreground" />
                    )}
                  </label>
                  <input
                    id="photo-upload"
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handlePhotoUpload}
                    disabled={uploadingPhoto}
                    data-testid="input-photo-upload"
                  />
                </div>
                <div>
                  <CardTitle data-testid="text-employee-name">
                    {currentEmployee.firstName} {currentEmployee.lastName}
                  </CardTitle>
                  <CardDescription data-testid="text-employee-role">
                    {currentEmployee.role?.replace("_", " ")}
                  </CardDescription>
                </div>
                <Badge className="jt-badge jt-badge-teal" data-testid="text-employee-status">
                  {currentEmployee.status}
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {currentEmployee.email && (
                  <div className="flex items-center gap-2 text-sm">
                    <User className="h-4 w-4 text-muted-foreground" />
                    <span data-testid="text-employee-email">{currentEmployee.email}</span>
                  </div>
                )}
                {currentEmployee.phone && (
                  <div className="flex items-center gap-2 text-sm">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                    <span data-testid="text-employee-phone">{currentEmployee.phone}</span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          <div className="lg:col-span-2 space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5 text-primary" />
                  Leave Balances
                </CardTitle>
                <CardDescription>Your current leave entitlements</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-emerald-700 dark:text-emerald-300">Annual Leave</span>
                      <Badge className="jt-badge jt-badge-success" data-testid="badge-annual-leave">
                        {((currentEmployee.annualLeaveBalance || 0) / 7.6).toFixed(1)} days
                      </Badge>
                    </div>
                    <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400" data-testid="text-annual-leave-hours">
                      {(currentEmployee.annualLeaveBalance || 0).toFixed(1)} hrs
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Accrued: {(currentEmployee.annualLeaveAccrued || 0).toFixed(1)} hrs total
                    </div>
                  </div>
                  <div className="p-4 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-blue-700 dark:text-blue-300">Sick Leave</span>
                      <Badge className="jt-badge jt-badge-info" data-testid="badge-sick-leave">
                        {((currentEmployee.sickLeaveBalance || 0) / 7.6).toFixed(1)} days
                      </Badge>
                    </div>
                    <div className="text-2xl font-bold text-blue-600 dark:text-blue-400" data-testid="text-sick-leave-hours">
                      {(currentEmployee.sickLeaveBalance || 0).toFixed(1)} hrs
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Accrued: {(currentEmployee.sickLeaveAccrued || 0).toFixed(1)} hrs total
                    </div>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground mt-3 text-center">
                  Leave balances are updated by payroll. Contact admin if you believe there is an error.
                </p>
              </CardContent>
            </Card>

            <Tabs defaultValue="leave" className="space-y-4">
              <TabsList data-testid="tabs-profile">
                <TabsTrigger value="leave" data-testid="tab-leave">
                  <Calendar className="h-4 w-4 mr-2" />
                  Leave Requests
                </TabsTrigger>
                <TabsTrigger value="payment" data-testid="tab-payment">
                  <CreditCard className="h-4 w-4 mr-2" />
                  Payment Details
                </TabsTrigger>
                <TabsTrigger value="emergency" data-testid="tab-emergency">
                  <Shield className="h-4 w-4 mr-2" />
                  Emergency Contact
                </TabsTrigger>
              </TabsList>

              <TabsContent value="leave" className="space-y-4">
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between gap-2">
                    <div>
                      <CardTitle>Leave Requests</CardTitle>
                      <CardDescription>Submit and track your leave requests</CardDescription>
                    </div>
                    <Dialog open={isLeaveDialogOpen} onOpenChange={setIsLeaveDialogOpen}>
                      <DialogTrigger asChild>
                        <Button className="neon-glow" data-testid="button-new-leave-request">
                          <Plus className="h-4 w-4 mr-2" />
                          New Request
                        </Button>
                      </DialogTrigger>
                      <DialogContent>
                        <DialogHeader>
                          <DialogTitle>Submit Leave Request</DialogTitle>
                        </DialogHeader>
                        <Form {...leaveForm}>
                          <form onSubmit={leaveForm.handleSubmit(onSubmitLeaveRequest)} className="space-y-4">
                            <FormField
                              control={leaveForm.control}
                              name="leaveType"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Leave Type</FormLabel>
                                  <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl>
                                      <SelectTrigger data-testid="select-leave-type">
                                        <SelectValue placeholder="Select leave type" />
                                      </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                      <SelectItem value="annual">Annual Leave</SelectItem>
                                      <SelectItem value="sick">Sick Leave</SelectItem>
                                      <SelectItem value="personal">Personal Leave</SelectItem>
                                      <SelectItem value="unpaid">Unpaid Leave</SelectItem>
                                      <SelectItem value="other">Other</SelectItem>
                                    </SelectContent>
                                  </Select>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            <div className="grid grid-cols-2 gap-4">
                              <FormField
                                control={leaveForm.control}
                                name="startDate"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>Start Date</FormLabel>
                                    <FormControl>
                                      <Input 
                                        type="date" 
                                        {...field} 
                                        data-testid="input-start-date"
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />

                              <FormField
                                control={leaveForm.control}
                                name="endDate"
                                render={({ field }) => (
                                  <FormItem>
                                    <FormLabel>End Date</FormLabel>
                                    <FormControl>
                                      <Input 
                                        type="date" 
                                        {...field} 
                                        data-testid="input-end-date"
                                      />
                                    </FormControl>
                                    <FormMessage />
                                  </FormItem>
                                )}
                              />
                            </div>

                            <FormField
                              control={leaveForm.control}
                              name="reason"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Reason (Optional)</FormLabel>
                                  <FormControl>
                                    <Textarea 
                                      placeholder="Provide any additional details about your leave request"
                                      {...field}
                                      data-testid="input-leave-reason"
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />

                            <div className="flex justify-end gap-2">
                              <DialogClose asChild>
                                <Button variant="outline" type="button" data-testid="button-cancel-leave">
                                  Cancel
                                </Button>
                              </DialogClose>
                              <Button 
                                type="submit" 
                                className="neon-glow"
                                disabled={createLeaveRequestMutation.isPending}
                                data-testid="button-submit-leave"
                              >
                                {createLeaveRequestMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                                ) : (
                                  <Plus className="h-4 w-4 mr-2" />
                                )}
                                Submit Request
                              </Button>
                            </div>
                          </form>
                        </Form>
                      </DialogContent>
                    </Dialog>
                  </CardHeader>
                  <CardContent>
                    {leaveLoading ? (
                      <div className="flex justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-primary" />
                      </div>
                    ) : myLeaveRequests.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                        <p>No leave requests yet</p>
                        <p className="text-sm">Click "New Request" to submit a leave request</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {myLeaveRequests.map((request) => (
                          <div
                            key={request.id}
                            className="flex items-center justify-between p-4 rounded-md border bg-muted/30"
                            data-testid={`card-leave-request-${request.id}`}
                          >
                            <div className="flex items-center gap-4">
                              {getStatusIcon(request.status)}
                              <div>
                                <p className="font-medium">
                                  {getLeaveTypeLabel(request.leaveType)}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {request.startDate} - {request.endDate}
                                </p>
                                {request.reason && (
                                  <p className="text-sm text-muted-foreground mt-1">
                                    {request.reason}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1">
                              {getStatusBadge(request.status)}
                              {request.rejectionReason && (
                                <p className="text-xs text-red-500">{request.rejectionReason}</p>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="payment" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Payment Details</CardTitle>
                    <CardDescription>
                      Your bank account and superannuation details for payroll
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Form {...personalDetailsForm}>
                      <form onSubmit={personalDetailsForm.handleSubmit(onSubmitPersonalDetails)} className="space-y-6">
                        <div className="space-y-4">
                          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                            <Building className="h-4 w-4" />
                            Bank Account
                          </h3>
                          <div className="grid gap-4 md:grid-cols-2">
                            <FormField
                              control={personalDetailsForm.control}
                              name="bankAccountName"
                              render={({ field }) => (
                                <FormItem className="md:col-span-2">
                                  <FormLabel>Account Name</FormLabel>
                                  <FormControl>
                                    <Input 
                                      placeholder="Name on bank account"
                                      {...field}
                                      data-testid="input-bank-account-name"
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={personalDetailsForm.control}
                              name="bankBsb"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>BSB</FormLabel>
                                  <FormControl>
                                    <Input 
                                      placeholder="000-000"
                                      {...field}
                                      data-testid="input-bank-bsb"
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={personalDetailsForm.control}
                              name="bankAccountNumber"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Account Number</FormLabel>
                                  <FormControl>
                                    <Input 
                                      placeholder="Account number"
                                      {...field}
                                      data-testid="input-bank-account-number"
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>

                        <Separator />

                        <div className="space-y-4">
                          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                            <CreditCard className="h-4 w-4" />
                            Superannuation
                          </h3>
                          <div className="grid gap-4 md:grid-cols-2">
                            <FormField
                              control={personalDetailsForm.control}
                              name="superFundName"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Super Fund Name</FormLabel>
                                  <FormControl>
                                    <Input 
                                      placeholder="Super fund name"
                                      {...field}
                                      data-testid="input-super-fund-name"
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                            <FormField
                              control={personalDetailsForm.control}
                              name="superMemberNumber"
                              render={({ field }) => (
                                <FormItem>
                                  <FormLabel>Member Number</FormLabel>
                                  <FormControl>
                                    <Input 
                                      placeholder="Member number"
                                      {...field}
                                      data-testid="input-super-member-number"
                                    />
                                  </FormControl>
                                  <FormMessage />
                                </FormItem>
                              )}
                            />
                          </div>
                        </div>

                        <Separator />

                        <div className="space-y-4">
                          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                            <Shield className="h-4 w-4" />
                            Tax Information
                          </h3>
                          <FormField
                            control={personalDetailsForm.control}
                            name="taxFileNumber"
                            render={({ field }) => (
                              <FormItem className="max-w-md">
                                <FormLabel>Tax File Number (TFN)</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="XXX XXX XXX"
                                    {...field}
                                    data-testid="input-tax-file-number"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="flex justify-end">
                          <Button 
                            type="submit" 
                            className="neon-glow"
                            disabled={updatePersonalDetailsMutation.isPending}
                            data-testid="button-save-payment-details"
                          >
                            {updatePersonalDetailsMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Save className="h-4 w-4 mr-2" />
                            )}
                            Save Payment Details
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="emergency" className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Emergency Contact</CardTitle>
                    <CardDescription>
                      Emergency contact information for workplace safety
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Form {...personalDetailsForm}>
                      <form onSubmit={personalDetailsForm.handleSubmit(onSubmitPersonalDetails)} className="space-y-4">
                        <div className="grid gap-4 md:grid-cols-2">
                          <FormField
                            control={personalDetailsForm.control}
                            name="emergencyContactName"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Contact Name</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Emergency contact name"
                                    {...field}
                                    data-testid="input-emergency-contact-name"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={personalDetailsForm.control}
                            name="emergencyContactPhone"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Contact Phone</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="Phone number"
                                    {...field}
                                    data-testid="input-emergency-contact-phone"
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        </div>

                        <div className="flex justify-end">
                          <Button 
                            type="submit" 
                            className="neon-glow"
                            disabled={updatePersonalDetailsMutation.isPending}
                            data-testid="button-save-emergency-contact"
                          >
                            {updatePersonalDetailsMutation.isPending ? (
                              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                            ) : (
                              <Save className="h-4 w-4 mr-2" />
                            )}
                            Save Emergency Contact
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </div>
  );
}
