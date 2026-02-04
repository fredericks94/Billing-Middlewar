import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { CompanyBranding } from "@shared/schema";
import { Building2, Palette, CreditCard, FileText, Upload, ImageIcon, ArrowLeft } from "lucide-react";
import { Link } from "wouter";

interface BrandingFormData {
  companyName: string;
  tradingName: string;
  logoUrl: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  address: string;
  city: string;
  state: string;
  postcode: string;
  country: string;
  phone: string;
  email: string;
  website: string;
  abn: string;
  acn: string;
  bankName: string;
  bankBsb: string;
  bankAccount: string;
  paymentTerms: string;
  invoiceNotes: string;
  quoteNotes: string;
}

function LoadingSkeleton() {
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
          <Skeleton className="h-4 w-72" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-24 w-full" />
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-48" />
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function ColorPreview({ primaryColor, secondaryColor, accentColor }: { primaryColor: string; secondaryColor: string; accentColor: string }) {
  return (
    <div className="mt-4 p-4 rounded-md border bg-card">
      <p className="text-sm font-medium mb-3">Color Preview</p>
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex flex-col items-center gap-1">
          <div 
            className="w-12 h-12 rounded-md border shadow-sm" 
            style={{ backgroundColor: primaryColor }}
          />
          <span className="text-xs text-muted-foreground">Primary</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <div 
            className="w-12 h-12 rounded-md border shadow-sm" 
            style={{ backgroundColor: secondaryColor }}
          />
          <span className="text-xs text-muted-foreground">Secondary</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <div 
            className="w-12 h-12 rounded-md border shadow-sm" 
            style={{ backgroundColor: accentColor }}
          />
          <span className="text-xs text-muted-foreground">Accent</span>
        </div>
        <div className="flex-1 min-w-[200px]">
          <div className="p-3 rounded-md border" style={{ borderColor: primaryColor }}>
            <div className="flex items-center gap-2 mb-2">
              <div className="w-8 h-8 rounded" style={{ backgroundColor: primaryColor }} />
              <span className="font-medium" style={{ color: secondaryColor }}>Sample Document</span>
            </div>
            <div className="text-sm" style={{ color: secondaryColor }}>
              This preview shows how your brand colors will appear on documents.
            </div>
            <div className="mt-2">
              <span className="text-xs px-2 py-1 rounded" style={{ backgroundColor: accentColor, color: 'white' }}>
                Status Badge
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CompanyBrandingPage() {
  const { toast } = useToast();
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const { data: branding, isLoading } = useQuery<CompanyBranding>({
    queryKey: ['/api/company-branding'],
  });

  const form = useForm<BrandingFormData>({
    defaultValues: {
      companyName: "",
      tradingName: "",
      logoUrl: "",
      primaryColor: "#0ea5e9",
      secondaryColor: "#1e293b",
      accentColor: "#10b981",
      address: "",
      city: "",
      state: "",
      postcode: "",
      country: "Australia",
      phone: "",
      email: "",
      website: "",
      abn: "",
      acn: "",
      bankName: "",
      bankBsb: "",
      bankAccount: "",
      paymentTerms: "Payment due within 14 days",
      invoiceNotes: "",
      quoteNotes: "",
    },
  });

  useEffect(() => {
    if (branding) {
      form.reset({
        companyName: branding.companyName || "",
        tradingName: branding.tradingName || "",
        logoUrl: branding.logoUrl || "",
        primaryColor: branding.primaryColor || "#0ea5e9",
        secondaryColor: branding.secondaryColor || "#1e293b",
        accentColor: branding.accentColor || "#10b981",
        address: branding.address || "",
        city: branding.city || "",
        state: branding.state || "",
        postcode: branding.postcode || "",
        country: branding.country || "Australia",
        phone: branding.phone || "",
        email: branding.email || "",
        website: branding.website || "",
        abn: branding.abn || "",
        acn: branding.acn || "",
        bankName: branding.bankName || "",
        bankBsb: branding.bankBsb || "",
        bankAccount: branding.bankAccount || "",
        paymentTerms: branding.paymentTerms || "Payment due within 14 days",
        invoiceNotes: branding.invoiceNotes || "",
        quoteNotes: branding.quoteNotes || "",
      });
      if (branding.logoUrl) {
        setLogoPreview(branding.logoUrl);
      }
    }
  }, [branding, form]);

  const updateMutation = useMutation({
    mutationFn: async (data: BrandingFormData) => {
      const res = await apiRequest("PUT", "/api/company-branding", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/company-branding'] });
      toast({
        title: "Branding saved",
        description: "Your company branding has been updated successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error saving branding",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleLogoUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      
      if (!res.ok) {
        throw new Error("Upload failed");
      }
      
      const data = await res.json();
      const logoUrl = data.url || data.path;
      form.setValue("logoUrl", logoUrl);
      setLogoPreview(logoUrl);
      toast({
        title: "Logo uploaded",
        description: "Your logo has been uploaded successfully.",
      });
    } catch (error) {
      toast({
        title: "Upload failed",
        description: "Failed to upload logo. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = (data: BrandingFormData) => {
    updateMutation.mutate(data);
  };

  const watchedColors = form.watch(["primaryColor", "secondaryColor", "accentColor"]);

  if (isLoading) {
    return <LoadingSkeleton />;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/settings">
          <Button variant="ghost" size="icon" data-testid="button-back-to-settings">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold">Company Branding</h1>
          <p className="text-sm text-muted-foreground">Customize your company's branding and document settings</p>
        </div>
      </div>
      
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <ImageIcon className="h-5 w-5 text-primary" />
                Company Logo
              </CardTitle>
              <CardDescription>Upload your company logo for documents</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-start gap-6 flex-wrap">
                <div className="w-32 h-32 rounded-md border-2 border-dashed border-muted-foreground/25 flex items-center justify-center bg-muted/50 overflow-hidden">
                  {logoPreview ? (
                    <img 
                      src={logoPreview} 
                      alt="Company logo" 
                      className="w-full h-full object-contain"
                      data-testid="img-logo-preview"
                    />
                  ) : (
                    <ImageIcon className="h-12 w-12 text-muted-foreground/50" />
                  )}
                </div>
                <div className="flex-1 space-y-3">
                  <FormField
                    control={form.control}
                    name="logoUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Logo URL</FormLabel>
                        <FormControl>
                          <Input 
                            {...field} 
                            placeholder="https://example.com/logo.png"
                            data-testid="input-logo-url"
                          />
                        </FormControl>
                      </FormItem>
                    )}
                  />
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => document.getElementById('logo-upload')?.click()}
                      disabled={uploading}
                      data-testid="button-upload-logo"
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      {uploading ? "Uploading..." : "Upload Logo"}
                    </Button>
                    <input
                      id="logo-upload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handleLogoUpload}
                      data-testid="input-logo-file"
                    />
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Building2 className="h-5 w-5 text-primary" />
                Company Information
              </CardTitle>
              <CardDescription>Your business details for documents and invoices</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="companyName"
                  rules={{ required: "Company name is required" }}
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Company Name *</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="Enter company name"
                          data-testid="input-company-name"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="tradingName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Trading Name</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="Trading as (optional)"
                          data-testid="input-trading-name"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="abn"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ABN</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="XX XXX XXX XXX"
                          data-testid="input-abn"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="acn"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>ACN</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="XXX XXX XXX"
                          data-testid="input-acn"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Address</FormLabel>
                    <FormControl>
                      <Input 
                        {...field} 
                        placeholder="Street address"
                        data-testid="input-address"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <FormField
                  control={form.control}
                  name="city"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>City</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="City"
                          data-testid="input-city"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="state"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>State</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="State"
                          data-testid="input-state"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="postcode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Postcode</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="Postcode"
                          data-testid="input-postcode"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="country"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Country</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="Country"
                          data-testid="input-country"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          type="tel"
                          placeholder="Phone number"
                          data-testid="input-phone"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          type="email"
                          placeholder="Email address"
                          data-testid="input-email"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="website"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Website</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="https://example.com"
                          data-testid="input-website"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <Palette className="h-5 w-5 text-primary" />
                Brand Colors
              </CardTitle>
              <CardDescription>Customize colors for your documents</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="primaryColor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Primary Color</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={field.value}
                            onChange={field.onChange}
                            className="w-10 h-10 rounded-md border cursor-pointer"
                            data-testid="input-primary-color"
                          />
                          <Input 
                            {...field} 
                            placeholder="#0ea5e9"
                            className="flex-1 font-mono"
                            data-testid="input-primary-color-text"
                          />
                        </div>
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="secondaryColor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Secondary Color</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={field.value}
                            onChange={field.onChange}
                            className="w-10 h-10 rounded-md border cursor-pointer"
                            data-testid="input-secondary-color"
                          />
                          <Input 
                            {...field} 
                            placeholder="#1e293b"
                            className="flex-1 font-mono"
                            data-testid="input-secondary-color-text"
                          />
                        </div>
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="accentColor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Accent Color</FormLabel>
                      <FormControl>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={field.value}
                            onChange={field.onChange}
                            className="w-10 h-10 rounded-md border cursor-pointer"
                            data-testid="input-accent-color"
                          />
                          <Input 
                            {...field} 
                            placeholder="#10b981"
                            className="flex-1 font-mono"
                            data-testid="input-accent-color-text"
                          />
                        </div>
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
              <ColorPreview 
                primaryColor={watchedColors[0]} 
                secondaryColor={watchedColors[1]} 
                accentColor={watchedColors[2]} 
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-primary" />
                Bank Details
              </CardTitle>
              <CardDescription>Payment information for invoices</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="bankName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bank Name</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="Bank name"
                          data-testid="input-bank-name"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="bankBsb"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>BSB</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="XXX-XXX"
                          data-testid="input-bank-bsb"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="bankAccount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Account Number</FormLabel>
                      <FormControl>
                        <Input 
                          {...field} 
                          placeholder="Account number"
                          data-testid="input-bank-account"
                        />
                      </FormControl>
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                Document Settings
              </CardTitle>
              <CardDescription>Default text for invoices and quotes</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="paymentTerms"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Payment Terms</FormLabel>
                    <FormControl>
                      <Input 
                        {...field} 
                        placeholder="Payment due within 14 days"
                        data-testid="input-payment-terms"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="invoiceNotes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Invoice Notes</FormLabel>
                    <FormControl>
                      <Textarea 
                        {...field} 
                        placeholder="Default notes to appear on invoices..."
                        className="min-h-[80px]"
                        data-testid="textarea-invoice-notes"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="quoteNotes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Quote Notes</FormLabel>
                    <FormControl>
                      <Textarea 
                        {...field} 
                        placeholder="Default notes to appear on quotes..."
                        className="min-h-[80px]"
                        data-testid="textarea-quote-notes"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button 
              type="submit" 
              disabled={updateMutation.isPending}
              data-testid="button-save-branding"
            >
              {updateMutation.isPending ? "Saving..." : "Save Branding"}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
