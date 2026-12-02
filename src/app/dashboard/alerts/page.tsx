'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Bell, Play, Trash2 } from 'lucide-react';

type SavedSearch = {
  id: string;
  name: string;
  keyword: string;
  location: string;
  type: string;
  createdAt: string;
};

const ALERTS_KEY = 'chapel-hill-job-alerts';

function loadAlerts(): SavedSearch[] {
  try {
    const raw = window.localStorage.getItem(ALERTS_KEY);
    return raw ? (JSON.parse(raw) as SavedSearch[]) : [];
  } catch {
    return [];
  }
}

function saveAlerts(alerts: SavedSearch[]) {
  try {
    window.localStorage.setItem(ALERTS_KEY, JSON.stringify(alerts));
  } catch {
    // Storage may be disabled.
  }
}

export default function JobAlertsPage() {
  const [alerts, setAlerts] = useState<SavedSearch[]>([]);
  const [name, setName] = useState('');
  const [keyword, setKeyword] = useState('');
  const [location, setLocation] = useState('');
  const [type, setType] = useState('all');

  useEffect(() => {
    setAlerts(loadAlerts());
  }, []);

  const createAlert = () => {
    const trimmed = name.trim() || keyword.trim() || 'Untitled alert';
    const alert: SavedSearch = {
      id: `${Date.now()}`,
      name: trimmed,
      keyword: keyword.trim(),
      location: location.trim(),
      type,
      createdAt: new Date().toISOString(),
    };
    const next = [alert, ...alerts];
    setAlerts(next);
    saveAlerts(next);
    setName('');
    setKeyword('');
    setLocation('');
    setType('all');
  };

  const deleteAlert = (id: string) => {
    const next = alerts.filter((alert) => alert.id !== id);
    setAlerts(next);
    saveAlerts(next);
  };

  const runAlert = (alert: SavedSearch) => {
    const params = new URLSearchParams();
    if (alert.keyword) params.set('keyword', alert.keyword);
    if (alert.location) params.set('location', alert.location);
    if (alert.type && alert.type !== 'all') params.set('type', alert.type);
    window.location.href = `/jobs?${params.toString()}`;
  };

  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Job alerts"
        description="Saved searches that you can re-run anytime."
        actions={
          <Button asChild>
            <Link href="/jobs">Browse jobs</Link>
          </Button>
        }
      />

      <Card>
        <CardContent className="space-y-3 p-4">
          <p className="text-sm font-medium">Create a new alert</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Alert name" aria-label="Alert name" />
            <Input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Keyword" aria-label="Keyword" />
            <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Location" aria-label="Location" />
            <Select value={type} onValueChange={setType}>
              <SelectTrigger aria-label="Job type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="Full-time">Full-time</SelectItem>
                <SelectItem value="Part-time">Part-time</SelectItem>
                <SelectItem value="Contract">Contract</SelectItem>
                <SelectItem value="Internship">Internship</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="button" onClick={createAlert}>Save alert</Button>
        </CardContent>
      </Card>

      {alerts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-12 text-center">
            <Bell className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium">No job alerts yet</p>
            <p className="max-w-md text-sm text-muted-foreground">
              Create an alert above to save a search and re-run it anytime.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => (
            <Card key={alert.id}>
              <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="font-semibold">{alert.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {[alert.keyword, alert.location, alert.type !== 'all' ? alert.type : ''].filter(Boolean).join(' · ') || 'All jobs'}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Created {new Date(alert.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" onClick={() => runAlert(alert)}>
                    <Play className="mr-1.5 h-4 w-4" aria-hidden="true" /> Run search
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-muted-foreground hover:text-destructive"
                    onClick={() => deleteAlert(alert.id)}
                    aria-label="Delete alert"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
