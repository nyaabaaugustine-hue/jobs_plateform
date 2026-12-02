'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Globe, Briefcase, Users, Shield, KeyRound, Bell, Save, MessageCircle, Mail, Loader2, Slack } from 'lucide-react';
import { Separator } from "@/components/ui/separator";
import Image from "next/image";
import { PlaceHolderImages } from "@/lib/placeholder-images";
import { useToast } from "@/hooks/use-toast";
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { SALARY_CONTACT_KEY } from '@/lib/site-contact-config';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';

export default function AdminSettingsPage() {
  const { toast } = useToast();
  const artImage = PlaceHolderImages.find((img) => img.id === 'find-job-1');

  const [salaryEmail, setSalaryEmail] = useState('');
  const [salaryWhatsapp, setSalaryWhatsapp] = useState('');
  const [contactsLoading, setContactsLoading] = useState(true);
  const [contactsSaving, setContactsSaving] = useState(false);

  const loadContacts = useCallback(async () => {
    setContactsLoading(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch(`/api/admin/site-contacts/${SALARY_CONTACT_KEY}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        item?: { email?: string; whatsappNumber?: string };
      } | null;
      if (!response.ok) throw new Error(payload?.error ?? 'Could not load contact details.');

      setSalaryEmail(payload?.item?.email ?? '');
      setSalaryWhatsapp(payload?.item?.whatsappNumber ?? '');
    } catch (error) {
      toast({
        title: 'Contact settings unavailable',
        description: error instanceof Error ? error.message : 'Could not load contact details.',
        variant: 'destructive',
      });
    } finally {
      setContactsLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void loadContacts();
  }, [loadContacts]);

  const handleSaveContacts = async () => {
    setContactsSaving(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified.');

      const response = await fetch(`/api/admin/site-contacts/${SALARY_CONTACT_KEY}`, {
        method: 'PATCH',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: salaryEmail.trim(),
          whatsappNumber: salaryWhatsapp.trim(),
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        item?: { email?: string; whatsappNumber?: string };
      } | null;
      if (!response.ok || !payload?.item) throw new Error(payload?.error ?? 'Could not save contact details.');

      setSalaryEmail(payload.item.email ?? '');
      setSalaryWhatsapp(payload.item.whatsappNumber ?? '');
      toast({
        title: 'Contact buttons updated',
        description: 'The salary transparency buttons now use these details.',
        variant: 'vibrant',
      });
    } catch (error) {
      toast({
        title: 'Could not save contacts',
        description: error instanceof Error ? error.message : 'Could not save contact details.',
        variant: 'destructive',
      });
    } finally {
      setContactsSaving(false);
    }
  };

  const handleSave = () => {
    toast({
      title: "Settings Saved",
      description: "Your platform settings have been updated.",
      variant: "vibrant"
    });
  }

  const handleSwitchChange = (feature: string, enabled: boolean) => {
    toast({
      title: `${feature} Setting Updated`,
      description: `${feature} has been ${enabled ? 'enabled' : 'disabled'}.`,
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Platform Settings"
        description="Manage global settings for the Chapel Hill platform."
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
            <Tabs defaultValue="general" className="flex flex-col gap-4">
              <TabsList className="grid w-full grid-cols-2 md:grid-cols-4 lg:grid-cols-7 h-auto">
                  <TabsTrigger value="general"><Globe className="mr-2"/> General</TabsTrigger>
                  <TabsTrigger value="jobs"><Briefcase className="mr-2"/> Jobs</TabsTrigger>
                  <TabsTrigger value="users"><Users className="mr-2"/> Users</TabsTrigger>
                  <TabsTrigger value="security"><Shield className="mr-2"/> Security</TabsTrigger>
                  <TabsTrigger value="integrations"><KeyRound className="mr-2"/> Integrations</TabsTrigger>
                  <TabsTrigger value="notifications"><Bell className="mr-2"/> Notifications</TabsTrigger>
                  <TabsTrigger value="sms"><MessageCircle className="mr-2"/> SMS</TabsTrigger>
              </TabsList>
              
              <TabsContent value="general">
                  <Card>
                      <CardHeader>
                          <CardTitle>General Settings</CardTitle>
                          <CardDescription>Manage basic platform information and branding.</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                          <div className="space-y-2">
                              <Label htmlFor="site-name">Platform Name</Label>
                              <Input id="site-name" defaultValue="Chapel Hill" />
                          </div>
                           <div className="space-y-2">
                              <Label htmlFor="tagline">Tagline</Label>
                              <Input id="tagline" defaultValue="Find Your Next Job, Faster." />
                           </div>
                           <Separator />
                           <div className="space-y-3 rounded-lg border p-4">
                               <div className="flex flex-wrap items-start justify-between gap-2">
                                 <div>
                                   <Label>Salary transparency contact buttons</Label>
                                   <p className="text-xs text-muted-foreground">
                                     These details power the Email and WhatsApp buttons on the homepage salary slide. Leave a field empty to hide that button.
                                   </p>
                                 </div>
                                 {contactsLoading && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
                               </div>
                               <div className="grid gap-3 sm:grid-cols-2">
                                 <div className="space-y-2">
                                   <Label htmlFor="salary-contact-email">Email address</Label>
                                   <Input
                                     id="salary-contact-email"
                                     type="email"
                                     placeholder="careers@chapelhill.com.gh"
                                     value={salaryEmail}
                                     onChange={(event) => setSalaryEmail(event.target.value)}
                                     disabled={contactsLoading}
                                   />
                                 </div>
                                 <div className="space-y-2">
                                   <Label htmlFor="salary-contact-whatsapp">WhatsApp number</Label>
                                   <Input
                                     id="salary-contact-whatsapp"
                                     placeholder="+233 24 000 0000"
                                     value={salaryWhatsapp}
                                     onChange={(event) => setSalaryWhatsapp(event.target.value)}
                                     disabled={contactsLoading}
                                   />
                                 </div>
                               </div>
                               <Button onClick={() => void handleSaveContacts()} disabled={contactsLoading || contactsSaving}>
                                 {contactsSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                                 {contactsSaving ? 'Saving...' : 'Save contact buttons'}
                               </Button>
                             </div>
                          <Separator />
                          <div className="flex items-center justify-between rounded-lg border p-4">
                              <div>
                                  <Label htmlFor="maintenance-mode">Maintenance Mode</Label>
                                  <p className="text-xs text-muted-foreground">Temporarily take the site offline for visitors.</p>
                              </div>
                              <Switch id="maintenance-mode" onCheckedChange={(checked) => handleSwitchChange('Maintenance Mode', checked)} />
                          </div>
                      </CardContent>
                  </Card>
              </TabsContent>
              
              <TabsContent value="jobs">
                  <Card>
                      <CardHeader>
                          <CardTitle>Job Settings</CardTitle>
                          <CardDescription>Configure how job listings are managed on the platform.</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                          <div className="space-y-2">
                              <Label htmlFor="job-expiration">Default Job Expiration (Days)</Label>
                              <Input id="job-expiration" type="number" defaultValue="30" />
                          </div>
                          <Separator />
                          <div className="flex items-center justify-between rounded-lg border p-4">
                              <div>
                                  <Label htmlFor="require-approval">Require Admin Approval</Label>
                                  <p className="text-xs text-muted-foreground">All new job posts must be approved before going live.</p>
                              </div>
                              <Switch id="require-approval" defaultChecked onCheckedChange={(checked) => handleSwitchChange('Require Admin Approval', checked)}/>
                          </div>
                           <div className="flex items-center justify-between rounded-lg border p-4">
                              <div>
                                  <Label htmlFor="enable-auto-flagging">Enable automated flagging</Label>
                                  <p className="text-xs text-muted-foreground">Automatically flag suspicious jobs for manual review.</p>
                              </div>
                              <Switch id="enable-auto-flagging" defaultChecked onCheckedChange={(checked) => handleSwitchChange('Enable automated flagging', checked)}/>
                          </div>
                      </CardContent>
                  </Card>
              </TabsContent>

              <TabsContent value="users">
                  <Card>
                      <CardHeader>
                          <CardTitle>User Settings</CardTitle>
                          <CardDescription>Manage user registration and roles.</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                          <div className="flex items-center justify-between rounded-lg border p-4">
                              <div>
                                  <Label htmlFor="allow-registration">Allow Public Registration</Label>
                                  <p className="text-xs text-muted-foreground">Enable or disable new user sign-ups.</p>
                              </div>
                              <Switch id="allow-registration" defaultChecked onCheckedChange={(checked) => handleSwitchChange('Allow Public Registration', checked)} />
                          </div>
                          <div className="flex items-center justify-between rounded-lg border p-4">
                              <div>
                                  <Label htmlFor="verify-employers">Require Employer Verification</Label>
                                  <p className="text-xs text-muted-foreground">New employer accounts must be verified before they can post jobs.</p>
                              </div>
                              <Switch id="verify-employers" defaultChecked onCheckedChange={(checked) => handleSwitchChange('Require Employer Verification', checked)} />
                          </div>
                      </CardContent>
                  </Card>
              </TabsContent>

              <TabsContent value="security">
                  <Card>
                      <CardHeader>
                          <CardTitle>Security Settings</CardTitle>
                          <CardDescription>Configure security policies for the platform.</CardDescription>
                      </CardHeader>
                       <CardContent className="space-y-6">
                          <div className="flex items-center justify-between rounded-lg border p-4">
                              <div>
                                  <Label htmlFor="enforce-2fa">Enforce Two-Factor Authentication</Label>
                                  <p className="text-xs text-muted-foreground">Require all admin and employer accounts to use 2FA.</p>
                              </div>
                              <Switch id="enforce-2fa" onCheckedChange={(checked) => handleSwitchChange('Two-Factor Authentication', checked)} />
                          </div>
                           <div className="space-y-2">
                              <Label htmlFor="session-timeout">Session Timeout (Minutes)</Label>
                              <Input id="session-timeout" type="number" defaultValue="60" />
                          </div>
                       </CardContent>
                  </Card>
              </TabsContent>
              
              <TabsContent value="integrations">
                  <Card>
                      <CardHeader>
                          <CardTitle>API & Integrations</CardTitle>
                          <CardDescription>Manage third-party service API keys.</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                          <div className="space-y-2">
                              <Label htmlFor="google-maps-key">Google Maps API Key</Label>
                              <Input id="google-maps-key" type="password" placeholder="••••••••••••••••••••" />
                              <p className="text-xs text-muted-foreground">Used for location-based job searches and maps.</p>
                          </div>
                          <div className="space-y-2">
                              <Label htmlFor="stripe-key">Stripe API Key</Label>
                              <Input id="stripe-key" type="password" placeholder="••••••••••••••••••••" />
                              <p className="text-xs text-muted-foreground">Used for processing payments for job postings and subscriptions.</p>
                           <Separator />
                           <div className="rounded-lg border p-4">
                               <Label className="flex items-center gap-2"><Slack className="h-4 w-4" /> Slack Integration</Label>
                               <p className="text-xs text-muted-foreground mt-1">Send real-time alerts to Slack. Configure SLACK_WEBHOOK_URL in .env.local first.</p>
                               <Button type="button" size="sm" variant="outline" className="mt-3" onClick={async () => { try { const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> }; const token = await resolveNeonJwt(client); if (!token) throw new Error('Your sign-in session could not be verified.'); const response = await fetch('/api/admin/slack-test', { method: 'POST', headers: { Authorization: `Bearer ${token}` } }); const data = (await response.json().catch(() => null)) as { error?: string; message?: string } | null; if (!response.ok) throw new Error(data?.error ?? 'Could not send test alert.'); toast({ title: 'Test alert sent', description: 'Check your Slack channel for the message.', variant: 'vibrant' }); } catch (error) { toast({ title: 'Test alert failed', description: error instanceof Error ? error.message : 'Could not send test alert.', variant: 'destructive' }); } }}><Slack className="mr-2 h-4 w-4" /> Send test alert</Button>
                           </div>
                          </div>
                      </CardContent>
                  </Card>
              </TabsContent>

              <TabsContent value="notifications">
                  <Card>
                      <CardHeader>
                          <CardTitle>Admin Notifications</CardTitle>
                          <CardDescription>Configure where system notifications are sent.</CardDescription>
                      </CardHeader>
                       <CardContent className="space-y-6">
                          <div className="space-y-2">
                              <Label htmlFor="admin-email">Primary Admin Email</Label>
                              <Input id="admin-email" type="email" defaultValue="admin@demo.com" />
                              <p className="text-xs text-muted-foreground">This address receives alerts for new user registrations, support tickets, and system errors.</p>
                          </div>
                       </CardContent>
                  </Card>
              </TabsContent>
              <TabsContent value="sms">
                  <Card>
                      <CardHeader>
                          <CardTitle>SMS Gateway</CardTitle>
                          <CardDescription>Configure your SMS provider for sending notifications.</CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-6">
                          <div className="space-y-2">
                              <Label htmlFor="sms-provider">SMS Provider</Label>
                              <Input id="sms-provider" defaultValue="Twilio" disabled />
                          </div>
                          <div className="space-y-2">
                              <Label htmlFor="twilio-sid">Twilio Account SID</Label>
                              <Input id="twilio-sid" type="password" placeholder="ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" />
                          </div>
                          <div className="space-y-2">
                              <Label htmlFor="twilio-token">Twilio Auth Token</Label>
                              <Input id="twilio-token" type="password" placeholder="••••••••••••••••••••" />
                          </div>
                          <div className="space-y-2">
                              <Label htmlFor="twilio-phone">Twilio Phone Number</Label>
                              <Input id="twilio-phone" placeholder="+15017122661" />
                          </div>
                      </CardContent>
                  </Card>
              </TabsContent>
            </Tabs>
            <div className="flex justify-end mt-8">
              <Button size="lg" onClick={handleSave}><Save className="mr-2" /> Save All Settings</Button>
            </div>
        </div>
        <div className="hidden lg:block">
           {artImage && (
            <div className="sticky top-24">
              <Image
                src={artImage.imageUrl}
                alt={artImage.description}
                width={500}
                height={600}
                className="rounded-2xl shadow-lg w-full h-full object-cover aspect-[4/5]"
                data-ai-hint={artImage.imageHint}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
