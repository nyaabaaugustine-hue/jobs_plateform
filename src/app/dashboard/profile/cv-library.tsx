'use client';

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ConfirmDialog } from '@/components/shared/confirm-dialog';
import { useToast } from '@/hooks/use-toast';
import { getAuthClient, resolveNeonJwt } from '@/lib/auth-client';
import { cn } from '@/lib/utils';

export type CandidateResume = {
  id: string;
  name: string;
  key: string;
  contentType: string;
  size: number;
  isDefault: boolean;
  uploadedAt: string;
  url?: string;
};

const ACCEPT =
  '.pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const MAX_BYTES = 10 * 1024 * 1024;

async function authToken(): Promise<string | null> {
  try {
    const client = (await getAuthClient()) as {
      getSession: (...args: unknown[]) => Promise<unknown>;
    };
    return await resolveNeonJwt(client);
  } catch {
    return null;
  }
}

function formatBytes(size: number): string {
  if (!Number.isFinite(size) || size <= 0) return 'Size unknown';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Uploaded recently';
  return `Uploaded ${date.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })}`;
}

function withInferredType(file: File): File {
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

function isAllowedCv(file: File): boolean {
  return /\.(pdf|docx?)$/i.test(file.name) && file.size <= MAX_BYTES;
}

export function CvLibrary({ legacyResumeKey }: { legacyResumeKey?: string }) {
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [resumes, setResumes] = useState<CandidateResume[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [editingId, setEditingId] = useState('');
  const [renameValue, setRenameValue] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CandidateResume | null>(null);
  const [pendingReplaceId, setPendingReplaceId] = useState('');
  const [isImporting, setIsImporting] = useState(false);

  const loadResumes = useCallback(async () => {
    setLoadError('');
    try {
      const token = await authToken();
      if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');
      const response = await fetch('/api/candidate/resumes', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const result = (await response.json().catch(() => null)) as
        | { resumes?: CandidateResume[]; error?: string }
        | null;
      if (!response.ok) throw new Error(result?.error ?? 'Could not load your CV library.');
      setResumes(result?.resumes ?? []);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load your CV library.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadResumes();
  }, [loadResumes]);

  const handleChooseFile = (replaceId = '') => {
    setPendingReplaceId(replaceId);
    inputRef.current?.click();
  };

  const handleFileSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0];
    event.target.value = '';
    const replaceId = pendingReplaceId;
    setPendingReplaceId('');
    if (!selected) return;

    const file = withInferredType(selected);
    if (!/\.(pdf|docx?)$/i.test(file.name)) {
      toast({
        title: 'Unsupported file',
        description: 'Choose a PDF, DOC, or DOCX file.',
        variant: 'destructive',
      });
      return;
    }
    if (!isAllowedCv(file)) {
      toast({
        title: 'File too large',
        description: 'CV files must be 10 MB or smaller.',
        variant: 'destructive',
      });
      return;
    }

    setIsUploading(true);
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
        throw new Error(uploadResult?.error ?? 'Could not upload the CV. Please try again.');
      }

      const response = await fetch('/api/candidate/resumes', {
        method: replaceId ? 'PATCH' : 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...(replaceId ? { id: replaceId } : {}),
          key: uploadResult.key,
          name: file.name,
          contentType: file.type,
          size: file.size,
          ...(replaceId ? {} : { isDefault: resumes.length === 0 }),
        }),
      });
      const result = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? 'Could not save the CV.');

      await loadResumes();
      toast({
        title: replaceId ? 'CV replaced' : 'CV added',
        description: `${file.name} is now in your CV library.`,
        variant: 'vibrant',
      });
    } catch (error) {
      toast({
        title: replaceId ? 'CV not replaced' : 'CV not uploaded',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsUploading(false);
    }
  };

  const patchResume = async (id: string, body: Record<string, unknown>) => {
    const token = await authToken();
    if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');
    const response = await fetch('/api/candidate/resumes', {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ id, ...body }),
    });
    const result = (await response.json().catch(() => null)) as { error?: string } | null;
    if (!response.ok) throw new Error(result?.error ?? 'Could not update the CV.');
    return result;
  };

  const handleSetDefault = async (resume: CandidateResume) => {
    if (resume.isDefault || busyId) return;
    setBusyId(resume.id);
    try {
      await patchResume(resume.id, { isDefault: true });
      await loadResumes();
      toast({ title: 'Default CV updated', description: `${resume.name} will be preselected when you apply.` });
    } catch (error) {
      toast({
        title: 'Could not set the default CV',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const startRename = (resume: CandidateResume) => {
    setEditingId(resume.id);
    setRenameValue(resume.name);
  };

  const saveRename = async (resume: CandidateResume) => {
    const name = renameValue.trim();
    if (!name) {
      toast({ title: 'Enter a CV name', variant: 'destructive' });
      return;
    }
    if (name === resume.name) {
      setEditingId('');
      return;
    }
    setBusyId(resume.id);
    try {
      await patchResume(resume.id, { name });
      await loadResumes();
      setEditingId('');
      toast({ title: 'CV renamed', description: `Now shown as “${name}”.` });
    } catch (error) {
      toast({
        title: 'Could not rename the CV',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const handleDownload = async (resume: CandidateResume) => {
    setBusyId(resume.id);
    try {
      const token = await authToken();
      if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');
      const response = await fetch(`/api/candidate/resumes/${resume.id}/download`, {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      const result = (await response.json().catch(() => null)) as
        | { url?: string; error?: string }
        | null;
      if (!response.ok || !result?.url) {
        throw new Error(result?.error ?? 'Could not open this CV.');
      }
      const link = document.createElement('a');
      link.href = result.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    } catch (error) {
      toast({
        title: 'Could not open the CV',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setBusyId(target.id);
    try {
      const token = await authToken();
      if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');
      const response = await fetch('/api/candidate/resumes', {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: target.id }),
      });
      const result = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? 'Could not delete this CV.');
      setDeleteTarget(null);
      await loadResumes();
      toast({ title: 'CV deleted', description: `${target.name} was removed from your library.` });
    } catch (error) {
      toast({
        title: 'CV not deleted',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setBusyId('');
    }
  };

  const handleImportLegacy = async () => {
    if (!legacyResumeKey || isImporting) return;
    setIsImporting(true);
    try {
      const token = await authToken();
      if (!token) throw new Error('Your sign-in session could not be verified. Please sign in again.');
      const extension = legacyResumeKey.split('.').pop()?.toLowerCase();
      const contentType =
        extension === 'pdf'
          ? 'application/pdf'
          : extension === 'doc'
            ? 'application/msword'
            : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      const response = await fetch('/api/candidate/resumes', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          key: legacyResumeKey,
          name: 'Imported CV',
          contentType,
          isDefault: true,
        }),
      });
      const result = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) throw new Error(result?.error ?? 'Could not import your current CV.');
      await loadResumes();
      toast({ title: 'CV imported', description: 'Your previous CV is now in the library.' });
    } catch (error) {
      toast({
        title: 'Could not import the CV',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive',
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2">
            <FileText aria-hidden="true" /> CV library
          </CardTitle>
          <CardDescription>
            Keep several versions of your CV. The default is preselected when you apply.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="outline"
          onClick={() => handleChooseFile()}
          disabled={isUploading}
          className="shrink-0"
        >
          {isUploading ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
          )}
          {isUploading ? 'Uploading…' : 'Add CV'}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          aria-label="Choose a CV file"
          onChange={handleFileSelected}
        />

        {isLoading ? (
          <div className="flex items-center gap-2 rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading your CV library…
          </div>
        ) : loadError ? (
          <div role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
            <p>{loadError}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => {
                setIsLoading(true);
                void loadResumes();
              }}
            >
              <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" /> Try again
            </Button>
          </div>
        ) : resumes.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed p-6 text-center">
            <Upload className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <div>
              <p className="font-medium">No CVs yet</p>
              <p className="text-sm text-muted-foreground">
                Upload a PDF, DOC, or DOCX file up to 10 MB to apply with.
              </p>
            </div>
            <Button type="button" onClick={() => handleChooseFile()} disabled={isUploading}>
              <Upload className="mr-2 h-4 w-4" aria-hidden="true" /> Upload your first CV
            </Button>
            {legacyResumeKey && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => void handleImportLegacy()}
                disabled={isImporting}
              >
                {isImporting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" />
                )}
                Import current CV
              </Button>
            )}
          </div>
        ) : (
          <ul className="space-y-3">
            {resumes.map((resume) => {
              const isBusy = busyId === resume.id;
              return (
                <li
                  key={resume.id}
                  className={cn(
                    'rounded-lg border p-3 transition-colors',
                    resume.isDefault ? 'border-primary/40 bg-primary/5' : 'bg-card',
                  )}
                >
                  <div className="flex flex-wrap items-start gap-3">
                    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-[6%] bg-secondary text-primary">
                      <FileText className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      {editingId === resume.id ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            value={renameValue}
                            onChange={(event) => setRenameValue(event.target.value)}
                            aria-label="CV name"
                            className="h-9 min-w-0 flex-1 sm:max-w-sm"
                            maxLength={180}
                            autoFocus
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                event.preventDefault();
                                void saveRename(resume);
                              }
                              if (event.key === 'Escape') setEditingId('');
                            }}
                          />
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => void saveRename(resume)}
                            disabled={isBusy}
                          >
                            {isBusy ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span className="sr-only">Save name</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingId('')}
                            disabled={isBusy}
                          >
                            <X className="h-4 w-4" aria-hidden="true" />
                            <span className="sr-only">Cancel rename</span>
                          </Button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate font-medium">{resume.name}</p>
                          {resume.isDefault && (
                            <Badge variant="info" className="gap-1">
                              <Star className="h-3 w-3 fill-current" aria-hidden="true" /> Default
                            </Badge>
                          )}
                        </div>
                      )}
                      <p className="mt-1 text-xs text-muted-foreground">
                        {formatBytes(resume.size)} · {formatDate(resume.uploadedAt)}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {!resume.isDefault && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void handleSetDefault(resume)}
                          disabled={isBusy || Boolean(busyId)}
                          aria-label={`Set ${resume.name} as default`}
                        >
                          <Star className="h-4 w-4" aria-hidden="true" />
                          <span className="ml-1 hidden sm:inline">Default</span>
                        </Button>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => void handleDownload(resume)}
                        disabled={isBusy}
                        aria-label={`Download ${resume.name}`}
                      >
                        <Download className="h-4 w-4" aria-hidden="true" />
                        <span className="ml-1 hidden sm:inline">Open</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => startRename(resume)}
                        disabled={isBusy}
                        aria-label={`Rename ${resume.name}`}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                        <span className="ml-1 hidden sm:inline">Rename</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => handleChooseFile(resume.id)}
                        disabled={isBusy || isUploading}
                        aria-label={`Replace ${resume.name}`}
                      >
                        <RefreshCw className="h-4 w-4" aria-hidden="true" />
                        <span className="ml-1 hidden sm:inline">Replace</span>
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                        onClick={() => setDeleteTarget(resume)}
                        disabled={isBusy}
                        aria-label={`Delete ${resume.name}`}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        <span className="ml-1 hidden sm:inline">Delete</span>
                      </Button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <p className="text-xs text-muted-foreground">
          Files stay private. Employers only see the CV you choose for a specific application.
        </p>
      </CardContent>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this CV?"
        description={
          deleteTarget
            ? `${deleteTarget.name} will be removed from your library. CVs attached to an application cannot be deleted.`
            : ''
        }
        confirmLabel="Delete CV"
        onConfirm={() => void confirmDelete()}
      />
    </Card>
  );
}
