'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { findLegacyDemoJob } from '@/lib/legacy-demo-jobs';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, Briefcase, CheckCircle2, Clock, Wallet, MapPin, Zap, Send, ExternalLink, Building2, FileText, ChevronLeft, ChevronRight, Loader2, Star, Upload } from 'lucide-react';
import { GmailIcon, WhatsAppIcon } from '@/components/brand-icons';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import type { Job } from '@/lib/types';
import { calculateJobMatch, type JobMatchResult } from '@/lib/job-match';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import SocialShareButtons from '@/components/shared/social-share-buttons';
import ClientSideDate from '@/components/shared/client-side-date';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { useNeonAuth } from '@/components/neon-auth-provider';
import { homePathForRole, isEmployerRole } from '@/lib/role-home';
import { useFloatingBottomSurface } from '@/lib/floating-bottom';
import { FormError } from '@/components/shared/form-error';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { cn } from '@/lib/utils';

interface JobDetailPageProps {
  params: { id: string };
}

async function authToken(): Promise<string | null> {
  try {
    const client = await getAuthClient();
    return await resolveNeonJwt(client as { getSession: (...args: unknown[]) => Promise<unknown> });
  } catch {
    return null;
  }
}

type CandidateResume = {
  id: string;
  name: string;
  contentType: string;
  size: number;
  isDefault: boolean;
  uploadedAt: string;
};

type ApplyProfile = {
  name: string;
  email: string;
  headline: string;
  bio: string;
  location: string;
  skills: string[];
};

type ExistingApplication = {
  id: string;
  status: string;
  resumeName?: string | null;
};

function formatCvSize(size: number): string {
  if (!Number.isFinite(size) || size <= 0) return 'Size unknown';
  if (size < 1024 * 1024) return `${Math.max(1, Math.round(size / 1024))} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatCvDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

function friendlyStatus(status: string): string {
  return status
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function inferCvType(file: File): File {
  if (file.type) return file;
  const extension = file.name.split('.').pop()?.toLowerCase();
  const type =
    extension === 'pdf'
      ? 'application/pdf'
      : extension === 'doc'
        ? 'application/msword'
        : extension === 'docx'
          ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
          : '';
  return type ? new File([file], file.name, { type }) : file;
}

/**
 * Job detail.
 *
 * Source of truth is Neon Postgres (`GET /api/jobs/:id`, which resolves a UUID
 * or slug). The bundled demo catalogue is only used as a fallback for legacy
 * `/jobs/job-1` links; those listings cannot be applied to because they have no
 * database row.
 */
export default function JobDetailPage({ params }: JobDetailPageProps) {
  const { id } = params;
  const router = useRouter();
  const { toast } = useToast();
  const { user, role, isUserLoading } = useNeonAuth();
  const applyBarRef = useFloatingBottomSurface<HTMLDivElement>();

  const [job, setJob] = useState<Job | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDemoListing, setIsDemoListing] = useState(false);

  const [isApplied, setIsApplied] = useState(false);
  const [existingApplication, setExistingApplication] = useState<ExistingApplication | null>(null);
  const [coverLetter, setCoverLetter] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [applyStep, setApplyStep] = useState<1 | 2 | 3>(1);
  const [resumes, setResumes] = useState<CandidateResume[]>([]);
  const [resumesLoading, setResumesLoading] = useState(false);
  const [resumeError, setResumeError] = useState('');
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [isUploadingCv, setIsUploadingCv] = useState(false);
  const [applyProfile, setApplyProfile] = useState<ApplyProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [appliedResumeName, setAppliedResumeName] = useState('');
  const [contactBusy, setContactBusy] = useState<'email' | 'whatsapp' | ''>('');
  const [contactError, setContactError] = useState('');
  const [backHref, setBackHref] = useState('/jobs');
  const [relatedJobs, setRelatedJobs] = useState<Job[]>([]);
  const [candidateSkills, setCandidateSkills] = useState<string[]>([]);
  const cvInputRef = React.useRef<HTMLInputElement>(null);

  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem('chapel-hill-jobs-return-url');
      if (stored && stored.startsWith(window.location.origin)) setBackHref(stored);
    } catch {
      // Storage may be disabled; keep the /jobs fallback.
    }
  }, []);
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/jobs/${encodeURIComponent(id)}`, {
          cache: 'no-store',
        });
        if (response.ok) {
          const data = (await response.json()) as { item?: Job };
          if (!cancelled && data.item) {
            setJob(data.item);
            setIsDemoListing(false);
            return;
          }
        }

        // Legacy demo link: fall back to the static catalogue, not to local storage.
        const fallback = findLegacyDemoJob(id);
        if (!cancelled) {
          setJob(fallback ?? null);
          setIsDemoListing(Boolean(fallback));
        }
      } catch {
        if (!cancelled) {
          const fallback = findLegacyDemoJob(id);
          setJob(fallback ?? null);
          setIsDemoListing(Boolean(fallback));
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const refreshApplicationState = useCallback(async () => {
    if (!job) return;
    const token = await authToken();
    if (!token) return;

    try {
      const response = await fetch('/api/applications', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (!response.ok) return;
      const data = (await response.json()) as {
        items?: Array<{
          id: string;
          jobId: string;
          status: string;
          resumeName?: string | null;
        }>;
      };
      const application = data.items?.find((item) => item.jobId === job.id) ?? null;
      setIsApplied(Boolean(application));
      setExistingApplication(application);
      if (application?.resumeName) setAppliedResumeName(application.resumeName);
    } catch {
      // Leave the previous state in place; the POST path re-checks server-side.
    }
  }, [job]);

  useEffect(() => {
    void refreshApplicationState();
  }, [refreshApplicationState]);

  useEffect(() => {
    let cancelled = false;
    async function loadCandidateSkills() {
      const token = await authToken();
      if (!token) {
        if (!cancelled) setCandidateSkills([]);
        return;
      }
      try {
        const response = await fetch('/api/users/me', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        if (!response.ok) {
          if (!cancelled) setCandidateSkills([]);
          return;
        }
        const data = (await response.json().catch(() => null)) as {
          user?: { profileData?: unknown } | null;
        } | null;
        const profileData =
          data?.user?.profileData && typeof data.user.profileData === 'object'
            ? (data.user.profileData as Record<string, unknown>)
            : {};
        const skills = Array.isArray(profileData.skills)
          ? (profileData.skills as unknown[]).filter((skill): skill is string => typeof skill === 'string')
          : [];
        if (!cancelled) {
          setCandidateSkills(skills.map((skill) => skill.trim()).filter(Boolean));
        }
      } catch {
        if (!cancelled) setCandidateSkills([]);
      }
    }
    if (job && role === 'jobSeeker') void loadCandidateSkills();
    return () => {
      cancelled = true;
    };
  }, [job, user?.id, role]);

  const jobMatch: JobMatchResult | null = useMemo(
    () => (job ? calculateJobMatch(candidateSkills, job.skills ?? []) : null),
    [job, candidateSkills]
  );
  const showJobMatch = Boolean(job) && role === 'jobSeeker' && jobMatch !== null;

  const loadApplyData = useCallback(async () => {
    setResumesLoading(true);
    setProfileLoading(true);
    setResumeError('');
    setApplyError('');

    const token = await authToken();
    if (!token) {
      setResumesLoading(false);
      setProfileLoading(false);
      setApplyError('Your sign-in session could not be verified. Please sign in again.');
      return;
    }

    try {
      const [resumeResponse, profileResponse] = await Promise.all([
        fetch('/api/candidate/resumes', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        }),
        fetch('/api/users/me', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        }),
      ]);

      if (resumeResponse.ok) {
        const data = (await resumeResponse.json().catch(() => null)) as {
          resumes?: CandidateResume[];
        } | null;
        const list = data?.resumes ?? [];
        setResumes(list);
        setSelectedResumeId((current) => {
          if (current && list.some((resume) => resume.id === current)) return current;
          return (list.find((resume) => resume.isDefault) ?? list[0])?.id ?? '';
        });
      } else {
        setResumeError('Your CV library could not be loaded. Upload a CV to continue.');
      }

      if (profileResponse.ok) {
        const data = (await profileResponse.json().catch(() => null)) as {
          user?: {
            name?: string | null;
            email?: string | null;
            professionalTitle?: string | null;
            profileData?: unknown;
          };
        } | null;
        const user = data?.user;
        const profileData =
          user?.profileData !== null && typeof user?.profileData === 'object'
            ? (user.profileData as Record<string, unknown>)
            : {};
        setApplyProfile({
          name: user?.name ?? '',
          email: user?.email ?? '',
          headline: user?.professionalTitle ?? '',
          bio: typeof profileData.bio === 'string' ? profileData.bio : '',
          location: typeof profileData.location === 'string' ? profileData.location : '',
          skills: Array.isArray(profileData.skills)
            ? profileData.skills.filter((skill): skill is string => typeof skill === 'string').slice(0, 8)
            : [],
        });
      }
    } catch {
      setResumeError('Your application details could not be loaded. Please try again.');
    } finally {
      setResumesLoading(false);
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isDialogOpen) void loadApplyData();
  }, [isDialogOpen, loadApplyData]);

  const handleCvSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    if (!selected) return;

    const file = inferCvType(selected);
    if (!/\.(pdf|docx?)$/i.test(file.name)) {
      setResumeError('Choose a PDF, DOC, or DOCX file.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setResumeError('CV files must be 10 MB or smaller.');
      return;
    }

    setIsUploadingCv(true);
    setResumeError('');
    try {
      const token = await authToken();
      if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');

      const formData = new FormData();
      formData.append('file', file);
      const uploadResponse = await fetch('/api/neon/storage', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const uploadResult = (await uploadResponse.json().catch(() => null)) as
        | { key?: string; error?: string }
        | null;
      if (!uploadResponse.ok || !uploadResult?.key) {
        throw new Error(uploadResult?.error ?? 'Could not upload the CV.');
      }

      const response = await fetch('/api/candidate/resumes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          key: uploadResult.key,
          name: file.name,
          contentType: file.type,
          size: file.size,
          isDefault: resumes.length === 0,
        }),
      });
      const result = (await response.json().catch(() => null)) as {
        resume?: CandidateResume;
        error?: string;
      } | null;
      if (!response.ok || !result?.resume) {
        throw new Error(result?.error ?? 'Could not save the CV.');
      }

      setResumes((current) => [...current, result.resume as CandidateResume]);
      setSelectedResumeId(result.resume.id);
      toast({
        title: 'CV added',
        description: `${file.name} is ready to attach to this application.`,
        variant: 'vibrant',
      });
    } catch (error) {
      setResumeError(error instanceof Error ? error.message : 'Could not upload the CV.');
    } finally {
      setIsUploadingCv(false);
    }
  };

  const handleContact = async (channel: 'email' | 'whatsapp') => {
    if (!job || contactBusy) return;
    if (isUserLoading) return;
    if (!user) {
      toast({
        title: 'Sign in required',
        description: 'Sign in to contact this employer.',
        variant: 'destructive',
      });
      router.push(`/login?next=${encodeURIComponent(`/jobs/${id}`)}`);
      return;
    }
    if (isEmployerRole(role) || role === 'admin') {
      toast({
        title: 'Candidate account required',
        description: 'Employer and admin accounts cannot contact employers as candidates.',
      });
      return;
    }

    setContactBusy(channel);
    setContactError('');
    try {
      const token = await authToken();
      if (!token) throw new Error('Your session expired. Sign in again to continue.');

      const response = await fetch('/api/job-inquiries', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ jobId: job.id, channel }),
      });
      const data = (await response.json().catch(() => null)) as {
        deepLink?: string;
        error?: string;
      } | null;
      if (!response.ok || !data?.deepLink) {
        throw new Error(data?.error ?? 'Could not start this conversation.');
      }

      toast({
        title: channel === 'email' ? 'Opening your email app' : 'Opening WhatsApp',
        description: `Your inquiry was shared with ${job.company.name}.`,
      });
      window.location.assign(data.deepLink);
    } catch (error) {
      setContactError(error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setContactBusy('');
    }
  };

  // "More from this company" rail. Best-effort: a failure here must never
  // block the listing itself from rendering.
  useEffect(() => {
    if (!job || isDemoListing) {
      setRelatedJobs([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const response = await fetch(
          `/api/jobs?company=${encodeURIComponent(job.company.id)}&exclude=${encodeURIComponent(job.id)}&limit=3`,
          { cache: 'no-store' },
        );
        if (!response.ok) return;
        const data = (await response.json()) as { items?: Job[] };
        if (!cancelled) setRelatedJobs(data.items ?? []);
      } catch {
        // Non-critical rail; leave it empty on failure.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [job, isDemoListing]);

  const handleApplyClick = () => {
    // Industry-standard gate: authenticate first, then only job seekers apply.
    if (isUserLoading) return;
    if (!user) {
      toast({
        title: 'Sign in required',
        description: 'Create an account or sign in to apply for this role.',
        variant: 'destructive',
      });
      router.push(`/login?next=${encodeURIComponent(`/jobs/${id}`)}`);
      return;
    }
    if (isEmployerRole(role) || role === 'admin') {
      toast({
        title: 'Job seeker account required',
        description: 'Employer accounts cannot apply to jobs. Taking you to your dashboard.',
      });
      router.push(homePathForRole(role));
      return;
    }
    setApplyStep(1);
    setApplyError('');
    setResumeError('');
    setIsDialogOpen(true);
  };

  const handleApply = async () => {
    if (!job || isSubmitting) return;
    if (!selectedResumeId) {
      setApplyStep(2);
      setApplyError('Choose or upload a CV before applying.');
      return;
    }
    setApplyError('');
    setIsSubmitting(true);

    const token = await authToken();
    if (!token) {
      setIsSubmitting(false);
      setApplyError('Sign in to apply for this role.');
      toast({
        title: 'Sign in required',
        description: 'Create an account or sign in to apply for this role.',
        variant: 'destructive',
      });
      router.push(`/login?next=/jobs/${id}`);
      return;
    }

    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          jobId: job.id,
          resumeId: selectedResumeId,
          coverLetter,
        }),
      });

      const data = (await response.json().catch(() => null)) as {
        error?: string;
        code?: string;
        applicationId?: string;
        item?: { id: string; status: string };
        snapshot?: { resumeName?: string };
      } | null;

      if (response.status === 409) {
        setIsApplied(true);
        setIsDialogOpen(false);
        const applicationId = data?.applicationId ?? data?.item?.id;
        if (applicationId) {
          setExistingApplication({
            id: applicationId,
            status: data?.item?.status ?? 'APPLIED',
            resumeName: data?.snapshot?.resumeName ?? null,
          });
        }
        toast({
          title: 'Already applied',
          description: 'You already have an application for this role.',
        });
        return;
      }

      if (response.status === 401) {
        setApplyError('Your session expired. Sign in again to apply.');
        toast({
          title: 'Session expired',
          description: 'Please sign in again to apply.',
          variant: 'destructive',
        });
        router.push(`/login?next=/jobs/${id}`);
        return;
      }

      if (!response.ok) {
        if (data?.code === 'RESUME_REQUIRED') {
          setApplyStep(2);
          setResumeError(data.error ?? 'Add a CV before applying.');
          return;
        }
        throw new Error(data?.error ?? 'Could not submit your application.');
      }

      const resumeName =
        data?.snapshot?.resumeName ??
        resumes.find((resume) => resume.id === selectedResumeId)?.name ??
        '';
      setAppliedResumeName(resumeName);
      setExistingApplication(
        data?.item
          ? { id: data.item.id, status: data.item.status, resumeName }
          : null,
      );
      setIsApplied(true);
      setIsDialogOpen(false);
      setCoverLetter('');
      toast({
        title: 'Application Submitted!',
        description: `You have successfully applied for the ${job.title} position.`,
        variant: 'vibrant',
      });
    } catch (error) {
      setApplyError(error instanceof Error ? error.message : 'Please try again.');
      toast({
        title: 'Application Failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <main id="main-content" className="flex-1 py-12 md:py-16">
        <div className="container mx-auto px-4 md:px-6">
          <Breadcrumbs labels={{ [id]: 'Job' }} />
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              <Skeleton className="h-64 w-full rounded-xl" />
              <Skeleton className="h-40 w-full rounded-xl" />
            </div>
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        </div>
      </main>
    );
  }

  if (!job) {
    return (
      <main id="main-content" className="flex-1 py-24">
        <div className="container mx-auto max-w-xl px-4 text-center">
          <div className="mb-6 text-left"><Breadcrumbs labels={{ [id]: 'Job' }} /></div>
          <h1 className="text-2xl font-bold font-headline">This job is no longer available</h1>
          <p className="mt-2 text-muted-foreground">
            The listing may have been closed or removed. Browse the current openings instead.
          </p>
          <Button asChild className="mt-6">
            <Link href="/jobs">Browse jobs</Link>
          </Button>
        </div>
      </main>
    );
  }

  const logoValue = job.company.logo ?? '';
  const companyLogo = logoValue.startsWith('http')
    ? undefined
    : PlaceHolderImages.find((img) => img.id === logoValue);

  return (
    <main id="main-content" className="flex-1 pt-12 pb-28 md:pt-16 lg:pb-16">
      <div className="container mx-auto px-4 md:px-6">
        <Breadcrumbs labels={{ [id]: job.title }} />
        <Button asChild variant="ghost" size="sm" className="mb-4 -ml-2 min-h-11">
          <Link href={backHref}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back to results
          </Link>
        </Button>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <div className="flex items-start gap-4">
                  {(companyLogo || logoValue.startsWith('http')) && (
                    <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-white p-2 border shadow-sm">
                      <Image
                        src={companyLogo ? companyLogo.imageUrl : logoValue}
                        alt={`${job.company.name} logo`}
                        width={64}
                        height={64}
                        className="h-full w-full object-contain"
                      />
                    </div>
                  )}
                  <div className="flex-1">
                    <div className="flex items-center justify-between">
                      <h1 className="font-headline text-3xl font-bold">{job.title}</h1>
                      {job.isUrgent && (
                        <Badge variant="destructive" className="flex shrink-0 items-center gap-1">
                          <Zap size={14} /> Urgent
                        </Badge>
                      )}
                    </div>
                    <Link
                      href={`/companies/${job.company.id}`}
                      className="text-lg font-semibold text-muted-foreground hover:text-primary"
                    >
                      {job.company.name}
                    </Link>
                    <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4" />
                        <span>{job.location}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4" />
                        <ClientSideDate dateString={job.postedDate} />
                      </div>
                    </div>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Separator className="my-6" />
                <h2 className="font-headline text-xl font-bold mb-4">Job Description</h2>
                <div className="prose prose-sm dark:prose-invert max-w-none text-foreground/85 space-y-4">
                  <p className="whitespace-pre-line">{job.description}</p>
                  {job.requirements && (
                    <>
                      <h3 className="font-semibold text-foreground">Requirements:</h3>
                      <p className="whitespace-pre-line">{job.requirements}</p>
                    </>
                  )}
                </div>
                <Separator className="my-6" />
                <h2 className="font-headline text-xl font-bold mb-4">Required Skills</h2>
                <div className="flex flex-wrap gap-2">
                  {(job.skills ?? []).map((skill) => (
                    <Badge key={skill} variant="secondary">
                      {skill}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6 lg:sticky lg:top-24 self-start">
            {showJobMatch && jobMatch && (
              <Card>
                <CardHeader>
                  <CardTitle>Your Profile Match</CardTitle>
                  <CardDescription>Based on skill overlap with this role&apos;s requirements.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-3xl font-bold text-primary">{jobMatch.score}%</span>
                    <span className="text-xs font-medium text-muted-foreground">skill overlap</span>
                  </div>
                  <Progress value={jobMatch.score} className="h-2" />
                  <div className="space-y-1 text-sm">
                    {jobMatch.matchedSkills.length > 0 && (
                      <p className="text-muted-foreground">
                        <span className="font-semibold text-foreground">Matched skills:</span>{' '}
                        {jobMatch.matchedSkills.join(', ')}
                      </p>
                    )}
                    {jobMatch.missingSkills.length > 0 && (
                      <p className="text-muted-foreground">
                        <span className="font-semibold text-foreground">Skill gaps:</span>{' '}
                        {jobMatch.missingSkills.join(', ')}
                      </p>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Estimated from the skills listed in this role. It is not a guarantee of suitability.
                  </p>
                </CardContent>
              </Card>
            )}
            <Card>
              <CardHeader>
                <CardTitle>Job Overview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Briefcase /> Job Type
                  </span>
                  <span className="font-semibold">{job.type}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Briefcase /> Experience
                  </span>
                  <span className="font-semibold">{job.experienceLevel}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Wallet /> Salary
                  </span>
                  <span className="font-semibold text-foreground">{job.salaryRange}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground flex items-center gap-2">
                    <Clock /> Apply Before
                  </span>
                  <span className="font-semibold">
                    {job.expiresAt
                      ? <ClientSideDate dateString={job.expiresAt} formatType="deadline" />
                      : 'Not specified'}
                  </span>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Apply Now</CardTitle>
              </CardHeader>
              <CardContent>
                {isDemoListing ? (
                  <p className="text-sm text-muted-foreground">
                    This is a sample listing from the demo catalogue. Applications are only
                    accepted for live database listings.
                  </p>
                ) : isApplied ? (
                  // Post-submit confirmation: tell the applicant exactly what happens next.
                  <div className="space-y-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-foreground">
                      <CheckCircle2 className="h-5 w-5 text-primary" aria-hidden="true" />
                      Application submitted
                      <Badge variant="info">{friendlyStatus(existingApplication?.status ?? 'APPLIED')}</Badge>
                    </div>
                    <p className="text-muted-foreground">
                      Thanks for applying to {job.title} at {job.company.name}.
                    </p>
                    {appliedResumeName && (
                      <p className="flex items-start gap-2 rounded-lg bg-secondary/60 p-3 text-muted-foreground">
                        <FileText className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          CV submitted: <span className="font-medium text-foreground">{appliedResumeName}</span>
                        </span>
                      </p>
                    )}
                    <p className="text-muted-foreground">
                      Your profile and CV were saved with this application, so later edits will not
                      change what the employer received.
                    </p>
                    <Button asChild variant="outline" className="w-full">
                      <Link href="/dashboard/applications">View my applications</Link>
                    </Button>
                  </div>
                ) : (
                  <>
                    <Dialog
                      open={isDialogOpen}
                      onOpenChange={(open) => {
                        setIsDialogOpen(open);
                        if (!open) {
                          setApplyError('');
                          setResumeError('');
                        }
                      }}
                    >
                      <Button
                        disabled={isApplied || isUserLoading}
                        variant="secondary"
                        className="w-full border-2 border-primary"
                        size="lg"
                        onClick={handleApplyClick}
                      >
                        {isApplied ? 'Applied' : 'Apply Now'}
                      </Button>
                      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-xl">
                        <DialogHeader>
                          <DialogTitle>Apply to {job.title}</DialogTitle>
                          <DialogDescription>
                            Review your profile, choose a CV, then add an optional cover letter.
                          </DialogDescription>
                        </DialogHeader>

                        <ol className="flex items-center gap-2 pt-2 text-xs" aria-label="Application steps">
                          {(['Profile', 'CV', 'Cover letter'] as const).map((label, index) => {
                            const number = (index + 1) as 1 | 2 | 3;
                            const isActive = applyStep === number;
                            const isDone = applyStep > number;
                            return (
                              <li key={label} className="flex flex-1 items-center gap-2">
                                <span
                                  className={cn(
                                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-[6%] border text-xs font-semibold',
                                    isActive && 'border-primary bg-primary text-primary-foreground',
                                    isDone && 'border-primary/40 bg-primary/10 text-primary',
                                    !isActive && !isDone && 'border-border text-muted-foreground',
                                  )}
                                  aria-current={isActive ? 'step' : undefined}
                                >
                                  {isDone ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : number}
                                </span>
                                <span
                                  className={cn(
                                    'hidden truncate sm:inline',
                                    isActive ? 'font-semibold text-foreground' : 'text-muted-foreground',
                                  )}
                                >
                                  {label}
                                </span>
                                {index < 2 && <span className="h-px flex-1 bg-border" aria-hidden="true" />}
                              </li>
                            );
                          })}
                        </ol>

                        <div className="grid gap-4 py-4">
                          {applyStep === 1 && (
                            <div className="space-y-3">
                              {profileLoading ? (
                                <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                  Loading your profile…
                                </div>
                              ) : applyProfile ? (
                                <div className="rounded-lg border bg-secondary/40 p-4">
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                      <p className="font-semibold text-foreground">{applyProfile.name || 'Your profile'}</p>
                                      {applyProfile.headline && (
                                        <p className="text-sm text-muted-foreground">{applyProfile.headline}</p>
                                      )}
                                    </div>
                                    <Button asChild variant="ghost" size="sm">
                                      <Link href="/dashboard/profile">Edit profile</Link>
                                    </Button>
                                  </div>
                                  <div className="mt-3 space-y-1 text-sm text-muted-foreground">
                                    {applyProfile.email && <p>{applyProfile.email}</p>}
                                    {applyProfile.location && <p>{applyProfile.location}</p>}
                                  </div>
                                  {applyProfile.bio && (
                                    <p className="mt-3 line-clamp-3 text-sm text-muted-foreground">{applyProfile.bio}</p>
                                  )}
                                  {applyProfile.skills.length > 0 && (
                                    <div className="mt-3 flex flex-wrap gap-1.5">
                                      {applyProfile.skills.map((skill) => (
                                        <Badge key={skill} variant="secondary" className="text-[11px]">
                                          {skill}
                                        </Badge>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                                  Your profile could not be loaded. You can still apply, but please{' '}
                                  <Link href="/dashboard/profile" className="font-medium text-primary underline-offset-4 hover:underline">
                                    review your profile
                                  </Link>{' '}
                                  first.
                                </div>
                              )}
                              <p className="text-xs text-muted-foreground">
                                The employer receives a snapshot of this profile with your application.
                              </p>
                            </div>
                          )}

                          {applyStep === 2 && (
                            <div className="space-y-3">
                              <input
                                ref={cvInputRef}
                                type="file"
                                accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                                className="sr-only"
                                aria-label="Upload a CV"
                                onChange={(event) => void handleCvSelected(event)}
                              />
                              {resumesLoading ? (
                                <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                  Loading your CVs…
                                </div>
                              ) : resumes.length > 0 ? (
                                <div className="space-y-2">
                                  {resumes.map((resume) => {
                                    const selected = selectedResumeId === resume.id;
                                    return (
                                      <label
                                        key={resume.id}
                                        className={cn(
                                          'flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors',
                                          selected ? 'border-primary bg-primary/5' : 'hover:bg-secondary/50',
                                        )}
                                      >
                                        <input
                                          type="radio"
                                          name="application-cv"
                                          className="mt-1 h-4 w-4 accent-primary"
                                          checked={selected}
                                          onChange={() => setSelectedResumeId(resume.id)}
                                        />
                                        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                                        <span className="min-w-0 flex-1">
                                          <span className="flex flex-wrap items-center gap-2">
                                            <span className="truncate text-sm font-medium">{resume.name}</span>
                                            {resume.isDefault && (
                                              <Badge variant="info" className="gap-1 text-[10px]">
                                                <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" /> Default
                                              </Badge>
                                            )}
                                          </span>
                                          <span className="mt-0.5 block text-xs text-muted-foreground">
                                            {formatCvSize(resume.size)}
                                            {formatCvDate(resume.uploadedAt) ? ` · ${formatCvDate(resume.uploadedAt)}` : ''}
                                          </span>
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              ) : (
                                <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                                  You need a CV before applying. Upload one below, or manage your CV library
                                  from your{' '}
                                  <Link href="/dashboard/profile" className="font-medium text-primary underline-offset-4 hover:underline">
                                    profile
                                  </Link>
                                  .
                                </div>
                              )}

                              <Button
                                type="button"
                                variant="outline"
                                className="w-full"
                                onClick={() => cvInputRef.current?.click()}
                                disabled={isUploadingCv}
                              >
                                {isUploadingCv ? (
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
                                )}
                                {isUploadingCv ? 'Uploading…' : 'Upload a new CV'}
                              </Button>
                              {resumeError && (
                                <p role="alert" className="text-sm text-destructive">{resumeError}</p>
                              )}
                            </div>
                          )}

                          {applyStep === 3 && (
                            <div className="space-y-4">
                              <div className="flex items-start gap-2 rounded-lg bg-secondary/60 p-3 text-sm">
                                <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                                <div>
                                  <p className="font-medium text-foreground">
                                    You&apos;ll apply with:{' '}
                                    {resumes.find((resume) => resume.id === selectedResumeId)?.name ?? 'your selected CV'}
                                  </p>
                                  <p className="mt-1 text-xs text-muted-foreground">
                                    Your profile and this CV are saved as a snapshot with the application.
                                  </p>
                                </div>
                              </div>
                              <div className="grid w-full gap-2">
                                <Label htmlFor="cover-letter">Cover Letter (Optional)</Label>
                                <Textarea
                                  id="cover-letter"
                                  placeholder="Briefly explain why you're a great fit for this role..."
                                  rows={7}
                                  maxLength={8000}
                                  value={coverLetter}
                                  aria-invalid={Boolean(applyError)}
                                  aria-describedby={applyError ? 'apply-error' : undefined}
                                  onChange={(e) => { setCoverLetter(e.target.value); setApplyError(''); }}
                                />
                                <p className="text-right text-xs text-muted-foreground" aria-live="polite">
                                  {coverLetter.length}/8000 characters
                                </p>
                              </div>
                            </div>
                          )}

                          <FormError id="apply-error">{applyError}</FormError>
                        </div>

                        <DialogFooter className="flex-col gap-2 sm:flex-row">
                          <DialogClose asChild>
                            <Button type="button" variant="outline">
                              Cancel
                            </Button>
                          </DialogClose>
                          {applyStep > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              onClick={() => setApplyStep((step) => (step === 3 ? 2 : 1))}
                              disabled={isSubmitting}
                            >
                              <ChevronLeft className="mr-1 h-4 w-4" aria-hidden="true" /> Back
                            </Button>
                          )}
                          {applyStep < 3 ? (
                            <Button
                              type="button"
                              onClick={() => setApplyStep((step) => (step === 1 ? 2 : 3))}
                              disabled={applyStep === 2 && !selectedResumeId}
                            >
                              Continue <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              onClick={handleApply}
                              disabled={isSubmitting || !selectedResumeId}
                            >
                              <Send className="mr-2 h-4 w-4" aria-hidden="true" />
                              {isSubmitting ? 'Submitting…' : 'Submit Application'}
                            </Button>
                          )}
                        </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    <p className="mt-2 text-center text-xs text-muted-foreground">
                      Your profile and chosen CV will be shared with {job.company.name}.
                    </p>
                  </>
                )}
              </CardContent>
            </Card>

            {!isDemoListing && !isEmployerRole(role) && role !== 'admin' && (
              <Card>
                <CardHeader>
                  <CardTitle>Contact {job.company.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  <Button
                    type="button"
                    className="h-11 w-full rounded-[6%]"
                    onClick={() => void handleContact('email')}
                    disabled={!job.company.contactEmail || contactBusy === 'email'}
                  >
                    {contactBusy === 'email' ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <GmailIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                    )}
                    Email us
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 w-full rounded-[6%] border-whatsapp/40 bg-whatsapp/5 text-whatsapp hover:bg-whatsapp/10"
                    onClick={() => void handleContact('whatsapp')}
                    disabled={!job.company.whatsappNumber || contactBusy === 'whatsapp'}
                  >
                    {contactBusy === 'whatsapp' ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <WhatsAppIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                    )}
                    Send WhatsApp message
                  </Button>
                  <Button asChild variant="ghost" className="h-11 w-full rounded-[6%]">
                    <Link href={`/companies/${job.company.id}`}>
                      <Building2 className="mr-2 h-4 w-4" aria-hidden="true" />
                      See openings
                      <ExternalLink className="ml-2 h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </Button>
                  <p className="text-[11px] leading-relaxed text-muted-foreground">
                    Email and WhatsApp clicks are logged for {job.company.name} and Chapel Hill admin
                    before your app opens.
                  </p>
                  {!job.company.contactEmail && !job.company.whatsappNumber && (
                    <p className="text-xs text-muted-foreground">
                      This employer has not added contact details yet.
                    </p>
                  )}
                  <FormError id="contact-error">{contactError}</FormError>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardContent className="p-6">
                <SocialShareButtons
                  type="job"
                  title={job.title}
                  companyName={job.company.name}
                  description={job.description}
                  location={job.location}
                  salary={job.salaryRange}
                  deadline={job.expiresAt ?? ''}
                />
              </CardContent>
            </Card>

            <p className="px-1 text-center text-xs text-muted-foreground">
              Something wrong with this listing?{' '}
              <Link
                href="/contacts"
                className="font-medium text-primary underline-offset-4 hover:underline"
              >
                Report it
              </Link>
            </p>
          </div>
        </div>

        {relatedJobs.length > 0 && (
          <section aria-labelledby="more-from-company" className="mt-12">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 id="more-from-company" className="font-headline text-xl font-bold">
                More from {job.company.name}
              </h2>
              <Button asChild variant="ghost" size="sm">
                <Link href={`/companies/${job.company.id}`}>View company</Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {relatedJobs.map((related) => {
                const initials = related.company.name
                  .split(/\s+/)
                  .map((word) => word[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase();
                return (
                  <Link key={related.id} href={`/jobs/${related.id}`} className="group block">
                    <Card className="h-full transition-colors hover:border-primary/40">
                      <CardContent className="flex h-full flex-col gap-3 p-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-secondary text-sm font-semibold text-secondary-foreground"
                            aria-hidden="true"
                          >
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold group-hover:text-primary">
                              {related.title}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {related.company.name}
                            </p>
                          </div>
                        </div>
                        <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5" />
                            {related.location}
                          </span>
                          <Badge variant="secondary" className="text-[10px]">
                            {related.type}
                          </Badge>
                        </div>
                        {related.salaryRange && (
                          <p className="text-sm font-semibold text-foreground">
                            {related.salaryRange}
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* Mobile-only sticky apply bar. Sits above the mobile bottom nav so it
          never overlaps it, and only shows for appliable live listings. */}
      {!isDemoListing && !isApplied && (
        <div ref={applyBarRef} className="fixed inset-x-0 bottom-16 z-40 border-t border-border bg-background/95 px-4 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/85 lg:hidden">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">{job.title}</p>
              <p className="truncate text-xs text-muted-foreground">{job.salaryRange}</p>
            </div>
            <Button onClick={handleApplyClick} className="shrink-0">
              Apply Now
            </Button>
          </div>
        </div>
      )}
    </main>
  );
}
