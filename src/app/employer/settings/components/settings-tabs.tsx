'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Users, CreditCard, Bell, UserPlus, Download, PlusCircle, Save, FileText, Clock, MessageSquare, Wallet as WalletIcon, MoreHorizontal } from 'lucide-react';
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from '@/components/ui/badge';
import React, { useEffect, useState } from 'react';
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatDistanceToNow } from 'date-fns';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';

type TeamRole = 'employer' | 'recruiter' | 'hiringManager';

type TeamMember = {
  id: string;
  name: string;
  email: string;
  avatar: string;
  role: TeamRole;
  professionalTitle: string | null;
  createdAt: string;
};

const TEAM_ROLE_LABELS: Record<TeamRole, string> = {
  hiringManager: 'Hiring Manager',
  recruiter: 'Recruiter',
  employer: 'Viewer',
};

const displayRole = (role: string): TeamRole =>
  role === 'hiringManager' || role === 'recruiter' ? role : 'employer';

const pendingInvitesData = [
    { email: 'new.hire@example.com', role: 'Hiring Manager', invitedAt: '2 days ago' },
    { email: 'recruiter@external.com', role: 'Recruiter', invitedAt: '5 days ago' },
    { email: 'ux.lead@example.com', role: 'Viewer', invitedAt: '1 day ago' },
    { email: 'dev.intern@example.com', role: 'Recruiter', invitedAt: '1 week ago' },
    { email: 'another.dev@example.com', role: 'Viewer', invitedAt: '3 days ago' },
    { email: 'design.lead@company.com', role: 'Hiring Manager', invitedAt: '4 days ago' },
    { email: 'frontend.guru@web.dev', role: 'Recruiter', invitedAt: '6 days ago' },
    { email: 'backend.wiz@server.net', role: 'Viewer', invitedAt: '2 weeks ago' },
];

const transactions = [
    { id: 'inv_1', amount: 'GH₵500', date: 'May 15, 2024', status: 'Paid', description: 'Pro Plan Subscription' },
    { id: 'inv_2', amount: 'GH₵500', date: 'April 15, 2024', status: 'Paid', description: 'Pro Plan Subscription' },
    { id: 'inv_3', amount: 'GH₵150', date: 'April 10, 2024', status: 'Due', description: 'Featured Job Post' },
    { id: 'inv_4', amount: 'GH₵500', date: 'March 15, 2024', status: 'Paid', description: 'Pro Plan Subscription' },
    { id: 'inv_5', amount: 'GH₵50', date: 'March 12, 2024', status: 'Refunded', description: 'Job Boost Credit' },
];

const notificationSettings = [
  { id: 'new-applicant', icon: FileText, title: 'New Applicant Alert', description: 'Receive an email for every new application.', defaultChecked: true, color: 'primary' },
  { id: 'weekly-summary', icon: Bell, title: 'Weekly Applicant Summary', description: 'Get a weekly digest of all new applicants.', defaultChecked: false, color: 'purple' },
  { id: 'message-alert', icon: MessageSquare, title: 'New Message Alert', description: 'Get notified when a candidate sends you a message.', defaultChecked: true, color: 'green' },
  { id: 'expiration-warning', icon: Clock, title: 'Job Expiration Warning', description: 'Get a warning 3 days before a job post expires.', defaultChecked: true, color: 'yellow' },
  { id: 'billing-reminder', icon: WalletIcon, title: 'Billing Reminders', description: 'Receive reminders for upcoming subscription payments.', defaultChecked: false, color: 'orange' },
];

const recentNotifications = [
    { id: '1', icon: FileText, text: "New application for 'Senior React Developer'", time: '15 minutes ago', color: 'primary' },
    { id: '2', icon: MessageSquare, text: "New message from candidate Ama Serwaa", time: '1 hour ago', color: 'green' },
    { id: '3', icon: Clock, text: "Your job 'UI/UX Designer' will expire in 3 days.", time: '4 hours ago', color: 'yellow' },
    { id: '4', icon: FileText, text: "New application for 'Full-stack Engineer'", time: '8 hours ago', color: 'primary' },
    { id: '5', icon: WalletIcon, text: "Your Pro Plan subscription has been renewed.", time: '1 day ago', color: 'orange' },
];

const colorClasses = {
    primary: { bg: 'bg-primary/10', text: 'text-primary' },
    purple: { bg: 'bg-purple-500/10', text: 'text-purple-800' },
    green: { bg: 'bg-green-500/10', text: 'text-green-800' },
    yellow: { bg: 'bg-yellow-500/10', text: 'text-amber-700' },
    orange: { bg: 'bg-orange-500/10', text: 'text-orange-500' },
};


export default function SettingsTabs() {
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab') || 'team';
  const { toast } = useToast();

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('Recruiter');
  const [pendingInvites, setPendingInvites] = useState(pendingInvitesData);

  const [teamMembers, setTeamMembers] = React.useState<TeamMember[]>([]);

  const loadTeam = React.useCallback(async () => {
    try {
      const client = (await getAuthClient()) as {
        getSession: (...args: unknown[]) => Promise<unknown>;
      };
      const token = await resolveNeonJwt(client);
      if (!token) return;
      const response = await fetch('/api/employer/team', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) return;
      const data = await response.json();
      setTeamMembers(
        (data.items ?? []).map((member: Omit<TeamMember, 'role'> & { role: string }) => ({
          ...member,
          role: displayRole(member.role),
        })),
      );
    } catch {
      // Settings remain usable; the team tab simply shows its empty state.
    }
  }, []);

  React.useEffect(() => {
    void loadTeam();
  }, [loadTeam]);

  const LastActiveTimestamp = ({ date }: { date: string }) => {
    const [timestamp, setTimestamp] = useState('');
    useEffect(() => {
        setTimestamp(formatDistanceToNow(new Date(date), { addSuffix: true }));
    }, [date]);

    if (!timestamp) return <p className="text-muted-foreground">&nbsp;</p>;
    return <p className="text-muted-foreground">{timestamp}</p>;
  };

  const handleAction = (title: string, description?: string, variant: 'default' | 'destructive' | 'vibrant' = 'vibrant') => {
      toast({ title, description, variant });
  };
  
  const handleRoleChange = async (memberId: string, newRole: string) => {
    const role = displayRole(newRole);
    setTeamMembers(prevMembers =>
        prevMembers.map(member =>
            member.id === memberId ? { ...member, role } : member
        )
    );
    const memberName = teamMembers.find(m => m.id === memberId)?.name;

    try {
      const client = (await getAuthClient()) as {
        getSession: (...args: unknown[]) => Promise<unknown>;
      };
      const token = await resolveNeonJwt(client);
      const response = await fetch('/api/employer/team', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ userId: memberId, role }),
      });
      if (!response.ok) throw new Error('Update failed');
      handleAction(`Role updated for ${memberName}`, `Their new role is ${TEAM_ROLE_LABELS[role]}.`);
    } catch {
      void loadTeam();
      handleAction('Role not updated', 'Please try again.', 'destructive');
    }
  };

  const handleSwitchChange = (feature: string, enabled: boolean) => {
    handleAction(
        `${feature} ${enabled ? 'Enabled' : 'Disabled'}`,
        `You will ${enabled ? 'now' : 'no longer'} receive these notifications.`,
        'vibrant'
    );
  };
  
  const handleSendInvite = () => {
    if (!inviteEmail || !inviteEmail.includes('@')) {
        handleAction("Invalid Email", "Please enter a valid email address.", 'destructive');
        return;
    }
    const newInvite = { email: inviteEmail, role: inviteRole, invitedAt: 'Just now' };
    setPendingInvites(prev => [newInvite, ...prev]);
    setInviteEmail('');
    handleAction("Invite Sent!", `An invitation has been sent to ${inviteEmail}.`);
  };

  return (
    <Tabs value={tab} defaultValue={tab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="team"><Users className="mr-2"/> Team</TabsTrigger>
            <TabsTrigger value="billing"><CreditCard className="mr-2"/> Billing</TabsTrigger>
            <TabsTrigger value="notifications"><Bell className="mr-2"/> Notifications</TabsTrigger>
        </TabsList>
        
        <TabsContent value="team" className="mt-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
                <div className="lg:col-span-1 flex flex-col gap-4">
                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2"><UserPlus /> Invite New Team Member</CardTitle>
                            <CardDescription>Enter the email address of the person you want to add to your team.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex flex-col sm:flex-row gap-4">
                                <Input 
                                    type="email" 
                                    placeholder="new.member@example.com" 
                                    className="flex-1" 
                                    value={inviteEmail}
                                    onChange={e => setInviteEmail(e.target.value)}
                                />
                                <Select value={inviteRole} onValueChange={setInviteRole}>
                                    <SelectTrigger className="w-full sm:w-[200px]">
                                        <SelectValue placeholder="Select a role" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="Hiring Manager">Hiring Manager</SelectItem>
                                        <SelectItem value="Recruiter">Recruiter</SelectItem>
                                        <SelectItem value="Viewer">Viewer</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                             <Button onClick={handleSendInvite} className="w-full mt-4"><UserPlus className="mr-2" /> Send Invite</Button>
                        </CardContent>
                    </Card>
                     <Card>
                        <CardHeader>
                            <CardTitle>Pending Invitations</CardTitle>
                            <CardDescription>These people have been invited but have not yet joined.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-0">
                            <ScrollArea className="h-72">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Email</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {pendingInvites.map(invite => (
                                            <TableRow key={invite.email}>
                                                <TableCell>
                                                    <p className="font-medium truncate">{invite.email}</p>
                                                    <p className="text-xs text-muted-foreground">{invite.role} - {invite.invitedAt}</p>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <Button variant="ghost" className="h-8 w-8 p-0">
                                                                <span className="sr-only">Open menu</span>
                                                                <MoreHorizontal className="h-4 w-4" />
                                                            </Button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem onClick={() => handleAction("Resending Invite...")}>Resend Invite</DropdownMenuItem>
                                                            <DropdownMenuSeparator />
                                                            <DropdownMenuItem className="text-destructive" onClick={() => handleAction("Invitation Revoked", `The invitation for ${invite.email} has been revoked.`, 'destructive')}>Revoke Invite</DropdownMenuItem>
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </ScrollArea>
                        </CardContent>
                    </Card>
                </div>
                 <div className="lg:col-span-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Active Team Members</CardTitle>
                            <CardDescription>Manage who has access to this employer account.</CardDescription>
                        </CardHeader>
                        <CardContent className="p-0">
                            <ScrollArea className="h-[620px]">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[40%]">Member</TableHead>
                                            <TableHead>Joined</TableHead>
                                            <TableHead>Role</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {teamMembers.length === 0 && (
                                            <TableRow>
                                                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                                                    No team members have joined this company yet.
                                                </TableCell>
                                            </TableRow>
                                        )}
                                        {teamMembers.map(member => {
                                            const avatar = PlaceHolderImages.find((p) => p.id === member.avatar);
                                            return (
                                                <TableRow key={member.id} className="hover:bg-secondary/50">
                                                    <TableCell>
                                                        <div className="flex items-center gap-4">
                                                            <Avatar className="h-10 w-10">
                                                                {avatar && <AvatarImage src={avatar.imageUrl} alt={member.name} />}
                                                                <AvatarFallback>{member.name.split(' ').map(n => n[0]).join('')}</AvatarFallback>
                                                            </Avatar>
                                                            <div>
                                                                <p className="font-semibold">{member.name}</p>
                                                                <p className="text-sm text-muted-foreground">{member.email}</p>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <LastActiveTimestamp date={member.createdAt} />
                                                    </TableCell>
                                                    <TableCell>
                                                        <Select value={member.role} onValueChange={(newRole) => void handleRoleChange(member.id, newRole)}>
                                                            <SelectTrigger className="min-w-[140px]">
                                                                <SelectValue placeholder="Select role" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="hiringManager">Hiring Manager</SelectItem>
                                                                <SelectItem value="recruiter">Recruiter</SelectItem>
                                                                <SelectItem value="employer">Viewer</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button variant="ghost" className="h-8 w-8 p-0">
                                                                    <span className="sr-only">Open menu</span>
                                                                    <MoreHorizontal className="h-4 w-4" />
                                                                </Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent align="end">
                                                                <DropdownMenuItem onClick={() => handleAction("Removing Member...", `This will remove ${member.name} from the team.`, 'destructive')}>Remove from Team</DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            </ScrollArea>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </TabsContent>

        <TabsContent value="billing" className="mt-6">
            <Card>
                <CardHeader>
                    <CardTitle>Billing & Subscription</CardTitle>
                    <CardDescription>Manage your plan, payment methods, and view your billing history.</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                    {/* Current Plan Card */}
                    <Card className="bg-primary/10 border-primary/20">
                        <CardHeader className="flex flex-row items-start justify-between">
                            <div>
                                <CardTitle className="flex items-center gap-2 text-primary">
                                    <Badge variant="outline" className="text-primary border-primary bg-background">Pro Plan</Badge>
                                </CardTitle>
                                <CardDescription className="text-muted-foreground mt-1">Your current subscription</CardDescription>
                            </div>
                            <Button asChild variant="outline" className="bg-background">
                                <Link href="/pricing">Change Plan</Link>
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-baseline gap-2">
                                <p className="text-4xl font-bold">GH₵500</p>
                                <p className="text-muted-foreground">/ month</p>
                            </div>
                            <p className="text-sm text-muted-foreground mt-2">Your plan renews on June 15, 2024.</p>
                        </CardContent>
                    </Card>

                    {/* Payment Method & History */}
                    <div className="grid gap-4 lg:grid-cols-2">
                        {/* Payment Method */}
                        <div className="space-y-4">
                            <CardTitle className="flex items-center gap-2"><CreditCard /> Payment Method</CardTitle>
                            <Card>
                                <CardContent className="p-4 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <CreditCard className="h-8 w-8 text-muted-foreground" />
                                        <div>
                                            <p className="font-semibold">Visa ending in 4242</p>
                                            <p className="text-sm text-muted-foreground">Expires 12/2026</p>
                                        </div>
                                    </div>
                                    <Button variant="ghost" size="sm" onClick={() => handleAction("Update Payment Method")}>Update</Button>
                                </CardContent>
                            </Card>
                            <Button variant="outline" className="w-full" onClick={() => handleAction("Add Payment Method")}>
                                <PlusCircle className="mr-2"/> Add New Payment Method
                            </Button>
                        </div>
                        {/* Billing History */}
                        <div className="flex flex-col gap-4">
                            <CardTitle className="flex items-center gap-2"><WalletIcon /> Billing History</CardTitle>
                            <Card>
                                <CardContent className="p-0">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Description</TableHead>
                                                <TableHead>Amount</TableHead>
                                                <TableHead>Date</TableHead>
                                                <TableHead>Status</TableHead>
                                                <TableHead className="text-right"><span className="sr-only">Download</span></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {transactions.map(txn => (
                                                <TableRow key={txn.id}>
                                                    <TableCell className="font-medium">{txn.description}</TableCell>
                                                    <TableCell>{txn.amount}</TableCell>
                                                    <TableCell>{txn.date}</TableCell>
                                                    <TableCell>
                                                        <Badge variant={
                                                            txn.status === 'Paid' ? 'default' 
                                                            : txn.status === 'Due' ? 'secondary' 
                                                            : 'destructive'
                                                        } className={cn(
                                                            txn.status === 'Paid' && 'bg-emerald-500/10 text-emerald-700 border-emerald-500/20',
                                                            txn.status === 'Due' && 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                                                        )}>
                                                            {txn.status}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <Button variant="ghost" size="icon" aria-label={`Download invoice ${txn.id}`} onClick={() => handleAction("Downloading Invoice...", `Downloading invoice ${txn.id}.`)}>
                                                            <Download className="h-4 w-4" />
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </TabsContent>

        <TabsContent value="notifications" className="mt-6">
          <div className="grid gap-4 lg:grid-cols-3 items-start">
            <div className="lg:col-span-2">
              <Card>
                <CardHeader>
                  <CardTitle>Notification Preferences</CardTitle>
                  <CardDescription>Select which email notifications you should receive.</CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-border">
                  {notificationSettings.map((setting) => {
                    const colors = colorClasses[setting.color as keyof typeof colorClasses] || colorClasses.primary;
                    const Icon = setting.icon;
                    return (
                      <div key={setting.id} className="py-4 flex items-center gap-4">
                        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", colors.bg)}>
                          <Icon className={cn("h-5 w-5", colors.text)} />
                        </div>
                        <div className="flex-1">
                          <Label htmlFor={setting.id} className="font-semibold">{setting.title}</Label>
                          <p className="text-sm text-muted-foreground">{setting.description}</p>
                        </div>
                        <Switch 
                          id={setting.id} 
                          defaultChecked={setting.defaultChecked}
                          onCheckedChange={(checked) => handleSwitchChange(setting.title, checked)}
                        />
                      </div>
                    )
                  })}
                </CardContent>
                <CardFooter className="border-t pt-6 justify-end">
                  <Button onClick={() => handleAction("Preferences Saved", "Your notification settings have been updated.")}><Save className="mr-2 h-4 w-4" /> Save Preferences</Button>
                </CardFooter>
              </Card>
            </div>
            
            <div>
              <Card className="h-full flex flex-col">
                <CardHeader>
                  <CardTitle>Recent Notification Log</CardTitle>
                  <CardDescription>A stream of your latest notifications.</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 p-0">
                  <ScrollArea className="h-[450px]">
                    <div className="p-6">
                      <div className="relative">
                        <div className="absolute left-4 top-1 h-full w-px bg-border -z-10"></div>
                        <div className="flex flex-col gap-4">
                          {recentNotifications.map((notification) => {
                            const colors = colorClasses[notification.color as keyof typeof colorClasses] || colorClasses.primary;
                            const Icon = notification.icon;
                            return (
                              <div key={notification.id} className="flex items-start gap-4 relative">
                                <div className={cn("flex h-8 w-8 items-center justify-center rounded-[6%] z-10 ring-4 ring-background", colors.bg)}>
                                  <Icon className={cn("h-4 w-4", colors.text)} />
                                </div>
                                <div className="flex-1 pt-1">
                                  <p className="text-sm font-medium">{notification.text}</p>
                                  <p className="text-xs text-muted-foreground">{notification.time}</p>
                                </div>
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  </ScrollArea>
                </CardContent>
              </Card>
            </div>
          </div>
        </TabsContent>

      </Tabs>
  );
}
