'use client';

import { useEffect, useMemo, useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';
import {
  Briefcase,
  CheckCheck,
  CreditCard,
  Loader2,
  Mail,
  MessageCircleQuestion,
  Save,
  ShieldAlert,
  UserPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const notificationSettings = [
  { id: 'newUser', icon: UserPlus, title: 'New User Registration', description: 'When a new job seeker or employer signs up.', defaultChecked: true, color: 'primary' },
  { id: 'newSubscription', icon: CreditCard, title: 'New Employer Subscription', description: 'When an employer purchases or upgrades a plan.', defaultChecked: true, color: 'purple' },
  { id: 'newJobPost', icon: Briefcase, title: 'New Job Posting', description: 'When a new job is submitted by an employer.', defaultChecked: false, color: 'green' },
  { id: 'jobFlagged', icon: ShieldAlert, title: 'Job Flagged for Moderation', description: 'When a job is automatically flagged for review.', defaultChecked: true, color: 'yellow' },
  { id: 'newSupportTicket', icon: MessageCircleQuestion, title: 'New Support Ticket', description: 'When a user submits a new support request.', defaultChecked: true, color: 'orange' },
  { id: 'weeklySummary', icon: Mail, title: 'Weekly Summary Report', description: 'Send a weekly digest of platform activity.', defaultChecked: false, color: 'indigo' },
];

const notificationTypes = ['New User', 'Support', 'Subscription', 'Moderation', 'New Job'] as const;

const recentNotifications = [
    { id: '1', type: 'New User', text: 'New user registered: Ama Serwaa', minutesAgo: 5, icon: UserPlus, color: 'primary' },
    { id: '2', type: 'Support', text: 'New support ticket #1234 submitted.', minutesAgo: 30, icon: MessageCircleQuestion, color: 'orange' },
    { id: '3', type: 'Subscription', text: 'Innovate Inc. subscribed to Pro Plan.', minutesAgo: 60, icon: CreditCard, color: 'purple' },
    { id: '4', type: 'Moderation', text: 'Job "UI/UX Intern" flagged for review.', minutesAgo: 120, icon: ShieldAlert, color: 'yellow' },
    { id: '5', type: 'New User', text: 'New employer registered: DevWorks Ltd', minutesAgo: 240, icon: UserPlus, color: 'primary' },
    { id: '6', type: 'New Job', text: 'Synergy Corp posted a new job.', minutesAgo: 360, icon: Briefcase, color: 'green' },
];

const colorClasses = {
    primary: { bg: 'bg-primary/10', text: 'text-primary' },
    purple: { bg: 'bg-purple-500/10', text: 'text-purple-800' },
    green: { bg: 'bg-green-500/10', text: 'text-green-800' },
    yellow: { bg: 'bg-yellow-500/10', text: 'text-amber-700' },
    orange: { bg: 'bg-orange-500/10', text: 'text-orange-500' },
    indigo: { bg: 'bg-indigo-500/10', text: 'text-indigo-700' },
};

const STORAGE_KEY = 'chapel-hill-admin-notification-preferences';

const defaultPreferences = () =>
  Object.fromEntries(
    notificationSettings.map((setting) => [setting.id, setting.defaultChecked]),
  ) as Record<string, boolean>;

export default function AdminNotificationsPage() {
  const { toast } = useToast();
  const [preferences, setPreferences] = useState<Record<string, boolean>>(defaultPreferences);
  const [isSaving, setIsSaving] = useState(false);
  const [typeFilter, setTypeFilter] = useState('all');
  const [readIds, setReadIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Record<string, boolean>;
        setPreferences({ ...defaultPreferences(), ...parsed });
      }
    } catch {
      // Corrupt or unavailable storage simply falls back to defaults.
    }
  }, []);

  const filteredNotifications = useMemo(
    () =>
      recentNotifications.filter(
        (notification) => typeFilter === 'all' || notification.type === typeFilter,
      ),
    [typeFilter],
  );
  const unreadCount = filteredNotifications.filter(
    (notification) => !readIds.includes(notification.id),
  ).length;

  const handleSave = () => {
    setIsSaving(true);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
      toast({
        title: 'Preferences saved',
        description: 'Your admin notification preferences have been updated.',
        variant: 'vibrant',
      });
    } catch {
      toast({
        title: 'Could not save preferences',
        description: 'Browser storage is unavailable. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkAllRead = () => {
    setReadIds((current) => Array.from(new Set([...current, ...filteredNotifications.map((n) => n.id)])));
    toast({ title: 'All caught up', description: `${unreadCount} notification(s) marked as read.`, variant: 'vibrant' });
  };

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Notifications"
        description="Manage and monitor all platform-wide notifications."
      />

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
            <Card>
                <CardHeader>
                    <CardTitle>Notification Preferences</CardTitle>
                    <CardDescription>Select which email notifications admins should receive.</CardDescription>
                </CardHeader>
                <CardContent className="divide-y divide-border">
                   {notificationSettings.map((setting) => {
                       const colors = colorClasses[setting.color as keyof typeof colorClasses] || colorClasses.primary;
                       const Icon = setting.icon;
                       return (
                           <div key={setting.id} className="py-4 flex items-center gap-4">
                               <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-lg", colors.bg)}>
                                   <Icon className={cn("h-5 w-5", colors.text)} aria-hidden="true" />
                               </div>
                               <div className="flex-1">
                                   <Label htmlFor={setting.id} className="font-semibold">{setting.title}</Label>
                                   <p className="text-sm text-muted-foreground">{setting.description}</p>
                               </div>
                               <Switch
                                 id={setting.id}
                                 checked={preferences[setting.id] ?? false}
                                 onCheckedChange={(checked) =>
                                   setPreferences((current) => ({ ...current, [setting.id]: checked }))
                                 }
                               />
                           </div>
                       )
                   })}
                </CardContent>
                <CardFooter className="border-t pt-6 justify-end">
                    <Button onClick={handleSave} disabled={isSaving}>
                        {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="mr-2 h-4 w-4" />}
                        {isSaving ? 'Saving...' : 'Save Preferences'}
                    </Button>
                </CardFooter>
            </Card>
        </div>
        
        <div>
             <Card className="h-full flex flex-col">
                <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <CardTitle>Recent Notification Log</CardTitle>
                            <CardDescription>A stream of the latest system notifications.</CardDescription>
                        </div>
                        <span className="shrink-0 rounded-[6%] bg-primary/10 px-2 py-1 text-xs font-semibold text-primary" aria-live="polite">
                            {unreadCount} new
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-2">
                        <Select value={typeFilter} onValueChange={setTypeFilter}>
                          <SelectTrigger className="h-8 w-[160px]" aria-label="Filter notifications by type">
                            <SelectValue placeholder="Filter by type" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="all">All Types</SelectItem>
                            {notificationTypes.map((type) => (
                              <SelectItem key={type} value={type}>{type}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleMarkAllRead}
                          disabled={unreadCount === 0}
                        >
                          <CheckCheck className="mr-2 h-4 w-4" /> Mark all read
                        </Button>
                    </div>
                </CardHeader>
                <CardContent className="flex-1 p-0">
                    <ScrollArea className="h-[450px]">
                       <div className="p-6">
                            <div className="relative">
                                <div className="absolute left-4 top-1 h-full w-px bg-border -z-10"></div>
                                <div className="flex flex-col gap-4">
                                    {filteredNotifications.map((notification) => {
                                        const colors = colorClasses[notification.color as keyof typeof colorClasses] || colorClasses.primary;
                                        const Icon = notification.icon;
                                        const timestamp = new Date(Date.now() - notification.minutesAgo * 60_000);
                                        const isUnread = !readIds.includes(notification.id);
                                        return (
                                            <div key={notification.id} className="flex items-start gap-4 relative">
                                                <div className={cn("flex h-8 w-8 items-center justify-center rounded-[6%] z-10 ring-4 ring-background", colors.bg)}>
                                                    <Icon className={cn("h-4 w-4", colors.text)} aria-hidden="true" />
                                                </div>
                                                <div className="flex-1 pt-1">
                                                    <p className={cn("text-sm", isUnread ? "font-semibold text-foreground" : "text-muted-foreground")}>
                                                      {notification.text}
                                                      {isUnread && <span className="sr-only"> (unread)</span>}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                      <time dateTime={timestamp.toISOString()} title={timestamp.toLocaleString()}>
                                                        {formatDistanceToNow(timestamp, { addSuffix: true })}
                                                      </time>
                                                      {' · '}{notification.type}
                                                    </p>
                                                </div>
                                                {isUnread && (
                                                  <button
                                                    type="button"
                                                    onClick={() => setReadIds((current) => [...current, notification.id])}
                                                    className="rounded-[6%] p-1 text-primary hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                    aria-label={`Mark "${notification.text}" as read`}
                                                  >
                                                    <span className="block h-2.5 w-2.5 rounded-full bg-primary" aria-hidden="true" />
                                                  </button>
                                                )}
                                            </div>
                                        )
                                    })}
                                    {filteredNotifications.length === 0 && (
                                      <p className="py-12 text-center text-sm text-muted-foreground">
                                        No notifications of this type.
                                      </p>
                                    )}
                                </div>
                            </div>
                       </div>
                    </ScrollArea>
                </CardContent>
            </Card>
        </div>
      </div>
    </div>
  );
}
