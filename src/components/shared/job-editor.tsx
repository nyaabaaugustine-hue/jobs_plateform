'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Loader2, Save } from 'lucide-react';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

type ManagedJob = {
  id: string;
  title: string;
  description: string;
  requirements?: string;
  companyId: string;
  location: string;
  type: string;
  experienceLevel: string;
  salaryRange: string;
  skills: string[];
  isUrgent: boolean;
  status: string;
  category: string;
  expiresAt: string | null;
};

type CompanyOption = { id: string; name: string };
type EditorMode = 'admin' | 'employer';

const EMPTY_JOB: Omit<ManagedJob, 'id'> = {
  title: '',
  description: '',
  requirements: '',
  companyId: '',
  location: '',
  type: 'Full-time',
  experienceLevel: 'Mid-level',
  salaryRange: '',
  skills: [],
  isUrgent: false,
  status: 'active',
  category: '',
  expiresAt: null,
};

export default function JobEditor({
  mode,
  jobId,
}: {
  mode: EditorMode;
  jobId?: string;
}) {
  const router = useRouter();
  const isAdmin = mode === 'admin';
  const backHref = isAdmin ? '/admin/jobs' : '/employer/jobs';
  const [job, setJob] = useState<Omit<ManagedJob, 'id'>>(EMPTY_JOB);
  const [skillsText, setSkillsText] = useState('');
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [isLoading, setIsLoading] = useState(Boolean(jobId) || isAdmin);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
        const token = await resolveNeonJwt(client);
        if (!token) throw new Error('Your session could not be verified. Sign in again.');

        if (isAdmin) {
          const response = await fetch('/api/admin/jobs?limit=1', {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
          });
          const result = await response.json().catch(() => null) as {
            error?: string;
            companies?: CompanyOption[];
          } | null;
          if (!response.ok) throw new Error(result?.error ?? 'Could not load companies.');
          if (!cancelled) setCompanies(result?.companies ?? []);
        }

        if (jobId) {
          const endpoint = isAdmin
            ? `/api/admin/jobs/${encodeURIComponent(jobId)}`
            : `/api/jobs/${encodeURIComponent(jobId)}?manage=true`;
          const response = await fetch(endpoint, {
            headers: { Authorization: `Bearer ${token}` },
            cache: 'no-store',
          });
          const result = await response.json().catch(() => null) as {
            error?: string;
            item?: ManagedJob;
          } | null;
          if (!response.ok || !result?.item) {
            throw new Error(result?.error ?? 'Could not load this job listing.');
          }
          if (!cancelled) {
            const { id: _id, ...values } = result.item;
            setJob(values);
            setSkillsText(values.skills.join(', '));
          }
        }
      } catch (error) {
        if (!cancelled) setFormError(error instanceof Error ? error.message : 'Could not load the job editor.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [isAdmin, jobId]);

  const update = <K extends keyof Omit<ManagedJob, 'id'>>(
    field: K,
    value: Omit<ManagedJob, 'id'>[K],
  ) => setJob((current) => ({ ...current, [field]: value }));

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError('');
    setIsSaving(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your session could not be verified. Sign in again.');

      const payload = {
        ...job,
        companyId: isAdmin ? job.companyId : undefined,
        skills: Array.from(new Set(skillsText.split(',').map((skill) => skill.trim()).filter(Boolean))),
        expiresAt: job.expiresAt ? new Date(job.expiresAt).toISOString() : null,
      };
      const endpoint = jobId
        ? isAdmin
          ? `/api/admin/jobs/${encodeURIComponent(jobId)}`
          : `/api/jobs/${encodeURIComponent(jobId)}`
        : isAdmin
          ? '/api/admin/jobs'
          : '/api/jobs';
      const response = await fetch(endpoint, {
        method: jobId ? 'PATCH' : 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? 'Could not save this job listing.');
      router.push(backHref);
      router.refresh();
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Could not save this job listing.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <div className="h-8 w-64 animate-pulse rounded bg-muted" />
        <div className="h-72 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <Button asChild size="icon" variant="outline" aria-label="Back to job listings" className="shrink-0">
          <Link href={backHref}><ArrowLeft aria-hidden="true" /></Link>
        </Button>
        <div className="min-w-0 space-y-1">
          <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">
            {jobId ? 'Edit job listing' : 'Create job listing'}
          </h1>
          <p className="text-sm text-muted-foreground">
            Save a draft or publish an accurate, complete job listing.
          </p>
        </div>
      </div>

      {formError && (
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          {formError}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle>Job details</CardTitle>
              <CardDescription>Required fields are marked in their labels.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {isAdmin && (
                <div className="space-y-2">
                  <Label htmlFor="job-company">Company *</Label>
                  <Select value={job.companyId} onValueChange={(value) => update('companyId', value)}>
                    <SelectTrigger id="job-company"><SelectValue placeholder="Choose a company" /></SelectTrigger>
                    <SelectContent>
                      {companies.map((company) => (
                        <SelectItem key={company.id} value={company.id}>{company.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="job-title">Job title *</Label>
                <Input id="job-title" required minLength={3} maxLength={160} value={job.title} onChange={(event) => update('title', event.target.value)} />
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="job-location">Location *</Label>
                  <Input id="job-location" required value={job.location} onChange={(event) => update('location', event.target.value)} placeholder="Accra, Ghana or Remote" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="job-type">Employment type *</Label>
                  <Select value={job.type} onValueChange={(value) => update('type', value)}>
                    <SelectTrigger id="job-type"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['Full-time', 'Part-time', 'Contract', 'Internship', 'Volunteer'].map((type) => (
                        <SelectItem key={type} value={type}>{type}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="job-experience">Experience level *</Label>
                  <Select value={job.experienceLevel} onValueChange={(value) => update('experienceLevel', value)}>
                    <SelectTrigger id="job-experience"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Entry">Entry level</SelectItem>
                      <SelectItem value="Mid-level">Mid level</SelectItem>
                      <SelectItem value="Senior">Senior</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="job-salary">Salary range</Label>
                  <Input id="job-salary" maxLength={100} value={job.salaryRange} onChange={(event) => update('salaryRange', event.target.value)} placeholder="e.g. GH₵12k–GH₵18k / month" />
                </div>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="job-category">Category</Label>
                  <Input id="job-category" maxLength={80} value={job.category} onChange={(event) => update('category', event.target.value)} placeholder="Technology" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="job-expires">Closing date</Label>
                  <Input
                    id="job-expires"
                    type="date"
                    value={job.expiresAt?.slice(0, 10) ?? ''}
                    onChange={(event) => update('expiresAt', event.target.value ? `${event.target.value}T23:59:59.000Z` : null)}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Description and skills</CardTitle>
              <CardDescription>Clear requirements help candidates decide whether to apply.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="job-description">Description *</Label>
                <Textarea id="job-description" required minLength={20} maxLength={20000} rows={10} value={job.description} onChange={(event) => update('description', event.target.value)} />
                <p className="text-right text-xs text-muted-foreground">{job.description.length}/20000</p>
              </div>
              <div className="space-y-2">
                <Label htmlFor="job-requirements">Requirements</Label>
                <Textarea id="job-requirements" maxLength={10000} rows={5} value={job.requirements ?? ''} onChange={(event) => update('requirements', event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="job-skills">Skills</Label>
                <Input id="job-skills" value={skillsText} onChange={(event) => setSkillsText(event.target.value)} placeholder="React, TypeScript, PostgreSQL" />
                <p className="text-xs text-muted-foreground">Separate skills with commas; up to 30 skills.</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Publishing</CardTitle>
              <CardDescription>Choose whether candidates can find this listing.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="job-status">Listing status</Label>
                <Select value={job.status} onValueChange={(value) => update('status', value)}>
                  <SelectTrigger id="job-status"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Published</SelectItem>
                    <SelectItem value="draft">Draft</SelectItem>
                    <SelectItem value="closed">Closed</SelectItem>
                    {isAdmin && <SelectItem value="archived">Archived</SelectItem>}
                  </SelectContent>
                </Select>
              </div>
              <label className="flex min-h-11 items-center gap-3 rounded-md border px-3 text-sm">
                <input
                  type="checkbox"
                  checked={job.isUrgent}
                  onChange={(event) => update('isUrgent', event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Mark as urgent
              </label>
              <Button type="submit" className="w-full" disabled={isSaving || (isAdmin && companies.length === 0)}>
                {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="mr-2 h-4 w-4" aria-hidden="true" />}
                {isSaving ? 'Saving…' : jobId ? 'Save changes' : 'Save listing'}
              </Button>
              <Button asChild type="button" variant="outline" className="w-full">
                <Link href={backHref}>Cancel</Link>
              </Button>
              {isAdmin && companies.length === 0 && (
                <p role="status" className="text-sm text-muted-foreground">Add a company before creating a job listing.</p>
              )}
            </CardContent>
          </Card>
        </aside>
      </div>
    </form>
  );
}
