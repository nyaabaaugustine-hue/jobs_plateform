'use client';

import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Upload, Trash2, Save, X, UserCircle, Briefcase, GraduationCap, ListChecks, FileText, Loader2, Download, PlusCircle } from "lucide-react"
import { useToast } from '@/hooks/use-toast';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';


type Experience = { id: string | number; title: string; company: string; period: string; description: string };
type Education = { id: string | number; institution: string; degree: string; period: string };

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function parseSkills(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((skill): skill is string => typeof skill === 'string' && skill.trim().length > 0)
    : [];
}

function parseExperiences(value: unknown): Experience[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    const record = asRecord(item);
    if (typeof record.title !== 'string' || !record.title.trim()) return [];
    return [{
      id: typeof record.id === 'string' || typeof record.id === 'number' ? record.id : `experience-${index}`,
      title: record.title,
      company: typeof record.company === 'string' ? record.company : '',
      period: typeof record.period === 'string' ? record.period : '',
      description: typeof record.description === 'string' ? record.description : '',
    }];
  });
}

function parseEducation(value: unknown): Education[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    const record = asRecord(item);
    if (typeof record.institution !== 'string' || !record.institution.trim()) return [];
    return [{
      id: typeof record.id === 'string' || typeof record.id === 'number' ? record.id : `education-${index}`,
      institution: record.institution,
      degree: typeof record.degree === 'string' ? record.degree : '',
      period: typeof record.period === 'string' ? record.period : '',
    }];
  });
}

export default function ProfilePage() {
  const { toast } = useToast();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [headline, setHeadline] = useState('');
  const [summary, setSummary] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [experiences, setExperiences] = useState<Experience[]>([]);
  const [educations, setEducations] = useState<Education[]>([]);
  const [showExperienceForm, setShowExperienceForm] = useState(false);
  const [showEducationForm, setShowEducationForm] = useState(false);
  const [experienceDraft, setExperienceDraft] = useState({ title: '', company: '', period: '', description: '' });
  const [educationDraft, setEducationDraft] = useState({ institution: '', degree: '', period: '' });
  const [profileData, setProfileData] = useState<Record<string, unknown>>({});
  const [resumeKey, setResumeKey] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [profileError, setProfileError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingResume, setIsUploadingResume] = useState(false);
  const resumeInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
        const token = await resolveNeonJwt(client);
        if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');

        const response = await fetch('/api/users/me', {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
        });
        const result = await response.json().catch(() => null) as {
          error?: string;
          user?: {
            name?: string | null;
            email?: string | null;
            professionalTitle?: string | null;
            profileData?: unknown;
          };
        } | null;
        if (!response.ok || !result?.user) {
          throw new Error(result?.error ?? 'Could not load your profile. Please try again.');
        }

        if (cancelled) return;
        const data = asRecord(result.user.profileData);
        setFullName(result.user.name ?? '');
        setEmail(result.user.email ?? '');
        setHeadline(result.user.professionalTitle ?? '');
        setSummary(typeof data.bio === 'string' ? data.bio : '');
        setSkills(parseSkills(data.skills));
        setExperiences(parseExperiences(data.experience));
        setEducations(parseEducation(data.education));
        setResumeKey(typeof data.resumeKey === 'string' ? data.resumeKey : '');
        setProfileData(data);
      } catch (error) {
        if (!cancelled) setLoadError(error instanceof Error ? error.message : 'Could not load your profile.');
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const handleAddSkill = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && skillInput.trim() !== '') {
      e.preventDefault();
      if (skills.some((skill) => skill.toLowerCase() === skillInput.trim().toLowerCase())) return;
      setSkills((current) => [...current, skillInput.trim()]);
      setSkillInput('');
    }
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills(skills.filter(skill => skill !== skillToRemove));
  };
  
  const persistProfile = async (token: string, nextResumeKey = resumeKey) => {
    const nameParts = fullName.trim().split(/\s+/);
    if (!nameParts[0]) throw new Error('Enter your name before saving your profile.');

    const nextProfileData: Record<string, unknown> = {
      ...profileData,
      skills,
      experience: experiences,
      education: educations,
      bio: summary.trim(),
    };
    if (nextResumeKey) nextProfileData.resumeKey = nextResumeKey;
    else delete nextProfileData.resumeKey;

    const response = await fetch('/api/users/sync', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: fullName.trim(),
        firstName: nameParts[0],
        lastName: nameParts.slice(1).join(' '),
        professionalTitle: headline.trim(),
        profileData: nextProfileData,
      }),
    });
    const result = await response.json().catch(() => null) as {
      error?: string;
      user?: { profileData?: unknown };
    } | null;
    if (!response.ok) throw new Error(result?.error ?? 'Could not save your profile. Please try again.');

    setProfileData(asRecord(result?.user?.profileData ?? nextProfileData));
    setResumeKey(nextResumeKey);
  };

  const handleSaveProfile = async () => {
    setProfileError('');
    setIsSaving(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');
      await persistProfile(token);
      toast({
        title: 'Profile saved',
        description: 'Your profile changes are now saved.',
        variant: 'vibrant',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save your profile.';
      setProfileError(message);
      toast({ title: 'Profile not saved', description: message, variant: 'destructive' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleResumeUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/\.(pdf|docx?)$/i.test(file.name)) {
      setProfileError('Choose a PDF, DOC, or DOCX resume.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setProfileError('Resume files must be 10 MB or smaller.');
      return;
    }

    setProfileError('');
    setIsUploadingResume(true);
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');

      const formData = new FormData();
      formData.append('file', file);
      const uploadResponse = await fetch('/api/neon/storage', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });
      const uploadResult = await uploadResponse.json().catch(() => null) as {
        key?: string;
        error?: string;
      } | null;
      if (!uploadResponse.ok || !uploadResult?.key) {
        throw new Error(uploadResult?.error ?? 'Could not upload your resume. Please try again.');
      }

      await persistProfile(token, uploadResult.key);
      toast({
        title: 'Resume saved',
        description: `${file.name} is now linked to your profile.`,
        variant: 'vibrant',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not upload your resume.';
      setProfileError(message);
      toast({ title: 'Resume not saved', description: message, variant: 'destructive' });
    } finally {
      setIsUploadingResume(false);
    }
  };

  const handleOpenResume = async () => {
    if (!resumeKey) return;
    setProfileError('');
    try {
      const client = (await getAuthClient()) as { getSession: (...args: unknown[]) => Promise<unknown> };
      const token = await resolveNeonJwt(client);
      if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');
      const response = await fetch(`/api/neon/storage?key=${encodeURIComponent(resumeKey)}`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const result = await response.json().catch(() => null) as { url?: string; error?: string } | null;
      if (!response.ok || !result?.url) throw new Error(result?.error ?? 'Could not open your resume.');
      window.location.assign(result.url);
    } catch (error) {
      setProfileError(error instanceof Error ? error.message : 'Could not open your resume.');
    }
  };

  const handleRemoveItem = (id: string | number, type: 'experience' | 'education') => {
    if (type === 'experience') {
        setExperiences(prev => prev.filter(item => item.id !== id));
    } else {
        setEducations(prev => prev.filter(item => item.id !== id));
    }
    setProfileError('');
  };

  const handleAddExperience = () => {
    if (!experienceDraft.title.trim() || !experienceDraft.company.trim()) {
      setProfileError('Enter a job title and company to add work experience.');
      return;
    }
    setExperiences((current) => [...current, { ...experienceDraft, id: Date.now() }]);
    setExperienceDraft({ title: '', company: '', period: '', description: '' });
    setShowExperienceForm(false);
    setProfileError('');
  };

  const handleAddEducation = () => {
    if (!educationDraft.institution.trim() || !educationDraft.degree.trim()) {
      setProfileError('Enter an institution and qualification to add education.');
      return;
    }
    setEducations((current) => [...current, { ...educationDraft, id: Date.now() }]);
    setEducationDraft({ institution: '', degree: '', period: '' });
    setShowEducationForm(false);
    setProfileError('');
  };

  if (isLoading) {
    return (
      <div className="space-y-4" aria-busy="true">
        <h1 className="font-headline text-3xl font-bold">My Profile</h1>
        <p className="text-sm text-muted-foreground">Loading your saved profile…</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-4">
        <h1 className="font-headline text-3xl font-bold">My Profile</h1>
        <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-5">
          <p>{loadError}</p>
          <Button className="mt-4" variant="outline" onClick={() => window.location.reload()}>
            Reload profile
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-headline text-3xl font-bold">My Profile</h1>
        <p className="text-muted-foreground">Changes are saved when you select Save Profile.</p>
        {profileError && <p role="alert" className="mt-2 text-sm text-destructive">{profileError}</p>}
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-8">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><UserCircle /> Personal Information</CardTitle>
              <CardDescription>This information will be visible to employers.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="fullName">Full Name</Label>
                  <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email Address</Label>
                  <Input id="email" type="email" value={email} readOnly disabled />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="headline">Headline</Label>
                <Input id="headline" placeholder="e.g., Senior React Developer at Innovate Inc." value={headline} onChange={(e) => setHeadline(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="summary">Professional Summary</Label>
                <Textarea id="summary" placeholder="Write a brief summary about yourself..." rows={5} maxLength={2000} value={summary} onChange={(e) => setSummary(e.target.value)} />
                <p className="text-right text-xs text-muted-foreground">{summary.length}/2000 characters</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2"><Briefcase /> Work Experience</CardTitle>
                <CardDescription>Detail your professional journey.</CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setShowExperienceForm((open) => !open)}>
                <PlusCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                {showExperienceForm ? 'Cancel' : 'Add experience'}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {showExperienceForm && (
                <div className="space-y-3 rounded-md border p-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="experience-title">Job title</Label>
                      <Input id="experience-title" value={experienceDraft.title} onChange={(event) => setExperienceDraft({ ...experienceDraft, title: event.target.value })} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="experience-company">Company</Label>
                      <Input id="experience-company" value={experienceDraft.company} onChange={(event) => setExperienceDraft({ ...experienceDraft, company: event.target.value })} />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="experience-period">Dates</Label>
                    <Input id="experience-period" placeholder="e.g. Jan 2022 – Present" value={experienceDraft.period} onChange={(event) => setExperienceDraft({ ...experienceDraft, period: event.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="experience-description">Description</Label>
                    <Textarea id="experience-description" rows={3} value={experienceDraft.description} onChange={(event) => setExperienceDraft({ ...experienceDraft, description: event.target.value })} />
                  </div>
                  <Button type="button" onClick={handleAddExperience}>Add to profile</Button>
                </div>
              )}
              {experiences.map(exp => (
                <div key={exp.id} className="flex gap-4 rounded-md border p-4 relative group">
                    <div className="flex-1 space-y-1">
                        <h4 className="font-semibold">{exp.title}</h4>
                        <p className="text-sm">{exp.company}</p>
                        <p className="text-xs text-muted-foreground">{exp.period}</p>
                        <p className="text-sm text-muted-foreground mt-2">{exp.description}</p>
                    </div>
                     <Button variant="ghost" size="icon" aria-label={`Remove experience at ${exp.company}`} className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity" onClick={() => handleRemoveItem(exp.id, 'experience')}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              ))}
              {experiences.length === 0 && (
                <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                  No work experience has been added to your profile yet.
                </p>
              )}
            </CardContent>
          </Card>

           <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2"><GraduationCap /> Education</CardTitle>
                <CardDescription>Your educational background.</CardDescription>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setShowEducationForm((open) => !open)}>
                <PlusCircle className="mr-2 h-4 w-4" aria-hidden="true" />
                {showEducationForm ? 'Cancel' : 'Add education'}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {showEducationForm && (
                <div className="space-y-3 rounded-md border p-4">
                  <div className="space-y-2">
                    <Label htmlFor="education-institution">Institution</Label>
                    <Input id="education-institution" value={educationDraft.institution} onChange={(event) => setEducationDraft({ ...educationDraft, institution: event.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="education-degree">Qualification</Label>
                    <Input id="education-degree" value={educationDraft.degree} onChange={(event) => setEducationDraft({ ...educationDraft, degree: event.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="education-period">Dates</Label>
                    <Input id="education-period" placeholder="e.g. 2018 – 2022" value={educationDraft.period} onChange={(event) => setEducationDraft({ ...educationDraft, period: event.target.value })} />
                  </div>
                  <Button type="button" onClick={handleAddEducation}>Add to profile</Button>
                </div>
              )}
              {educations.map(edu => (
                <div key={edu.id} className="flex gap-4 rounded-md border p-4 relative group">
                    <div className="flex-1 space-y-1">
                        <h4 className="font-semibold">{edu.institution}</h4>
                        <p className="text-sm">{edu.degree}</p>
                        <p className="text-xs text-muted-foreground">{edu.period}</p>
                    </div>
                    <Button variant="ghost" size="icon" aria-label={`Remove education at ${edu.institution}`} className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity" onClick={() => handleRemoveItem(edu.id, 'education')}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </div>
              ))}
              {educations.length === 0 && (
                <p className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
                  No education has been added to your profile yet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ListChecks /> Skills</CardTitle>
              <CardDescription>Highlight your key skills to stand out.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <Label htmlFor="skill-input">Add a skill</Label>
                <Input
                  id="skill-input"
                  placeholder="Add a skill (e.g., TypeScript) and press Enter" 
                  value={skillInput}
                  onChange={(e) => setSkillInput(e.target.value)}
                  onKeyDown={handleAddSkill}
                />
                <div className="flex flex-wrap gap-2">
                    {skills.map(skill => (
                      <Badge key={skill} variant="secondary" className="group relative pr-7">
                        {skill} 
                        <button
                          type="button"
                          aria-label={`Remove ${skill}`}
                          onClick={() => handleRemoveSkill(skill)}
                          className="absolute right-1 top-1/2 -translate-y-1/2 rounded-[6%] p-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 bg-muted-foreground/20 hover:bg-muted-foreground/40"
                        >
                          <X className="h-3 w-3 text-muted-foreground"/>
                        </button>
                      </Badge>
                    ))}
                </div>
            </CardContent>
          </Card>

        </div>
        <div className="space-y-8 lg:sticky lg:top-24 self-start">
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><FileText /> Resume</CardTitle>
                    <CardDescription>PDF, DOC, or DOCX, up to 10 MB.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <input
                    ref={resumeInputRef}
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    className="sr-only"
                    aria-label="Choose a resume file"
                    onChange={handleResumeUpload}
                  />
                  <div className="flex flex-col items-center justify-center w-full gap-3 p-6 border-2 border-dashed rounded-lg">
                    {isUploadingResume ? (
                      <Loader2 className="w-8 h-8 text-muted-foreground animate-spin" aria-hidden="true" />
                    ): (
                      <Upload className="w-8 h-8 text-muted-foreground" aria-hidden="true" />
                    )}
                    <p className="text-sm text-muted-foreground">
                      {resumeKey ? 'A resume is saved to your profile.' : 'No resume uploaded yet.'}
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => resumeInputRef.current?.click()}
                      disabled={isUploadingResume}
                    >
                      {isUploadingResume ? 'Uploading…' : resumeKey ? 'Replace resume' : 'Upload resume'}
                    </Button>
                  </div>
                  {resumeKey && (
                    <Button type="button" variant="ghost" className="w-full" onClick={handleOpenResume}>
                      <Download className="mr-2 h-4 w-4" aria-hidden="true" /> Open saved resume
                    </Button>
                  )}
                </CardContent>
            </Card>
             <div className="lg:col-span-3">
                <Button size="lg" className="w-full bg-primary" onClick={handleSaveProfile} disabled={isSaving || isUploadingResume}>
                  {isSaving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="mr-2 h-4 w-4" aria-hidden="true" />}
                  {isSaving ? 'Saving…' : 'Save Profile'}
                </Button>
            </div>
        </div>
      </div>
    </div>
  )
}
