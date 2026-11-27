'use client';

import Image from 'next/image';
import Link from 'next/link';
import { MapPin, Clock, Zap } from 'lucide-react';
import type { Job } from '@/lib/types';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardFooter, CardTitle, CardDescription } from '@/components/ui/card';
import ClientSideDate from '@/components/shared/client-side-date';

type JobCardProps = {
  job: Job;
};

function companyInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

export default function JobCard({ job }: JobCardProps) {
  const companyLogo = PlaceHolderImages.find((img) => img.id === job.company.logo);
  // Only surface a match score when the backend actually supplies one. The
  // previous `|| 85` fallback stamped a fabricated score on every card.
  const matchScore = typeof job.aiPriorityScore === 'number' ? job.aiPriorityScore : null;
  const postedAt = new Date(job.postedDate).getTime();
  const isNew = Number.isFinite(postedAt) && Date.now() - postedAt <= 48 * 60 * 60 * 1000;

  return (
    <Card className="bg-card text-card-foreground rounded-2xl p-6 border border-border hover:border-primary/40 transition-colors duration-300 flex h-full flex-col overflow-hidden group shadow-elev-1 hover:shadow-elev-3 relative">
      <CardHeader className="flex flex-row items-start justify-between p-0 mb-4">
        <div className="flex items-start gap-4">
          {companyLogo ? (
            <div className="relative h-12 w-12 shrink-0 rounded-xl overflow-hidden bg-white p-1.5 shadow-md border border-border">
              <Image
                src={companyLogo.imageUrl}
                alt={`${job.company.name} logo`}
                fill
                sizes="3rem"
                className="object-contain"
              />
            </div>
          ) : (
            // No matching placeholder image: fall back to an initials avatar so
            // the card never renders a broken or empty logo slot.
            <div
              className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-primary/10 text-sm font-bold text-primary"
              aria-hidden="true"
            >
              {companyInitials(job.company.name)}
            </div>
          )}
          <div>
            <CardTitle className="text-lg font-bold text-foreground mb-0.5 leading-tight">
              <Link
                href={`/jobs/${job.id}`}
                className="hover:text-primary transition-colors after:absolute after:inset-0 after:content-['']"
                onClick={() => {
                  try {
                    window.sessionStorage.setItem('chapel-hill-jobs-return-url', window.location.href);
                  } catch {
                    // Storage may be disabled; the detail page falls back to /jobs.
                  }
                }}
              >
                {job.title}
              </Link>
            </CardTitle>
            <CardDescription className="flex flex-col gap-0.5 text-xs font-medium">
              <span className="text-foreground/80">{job.company.name}</span>
              <span className="flex items-center gap-1 text-muted-foreground">
                <MapPin className="h-3 w-3" /> {job.location}
              </span>
            </CardDescription>
          </div>
        </div>
        {job.isUrgent && (
          <Badge variant="destructive" className="bg-destructive text-destructive-foreground border-none px-2 py-0.5 text-[10px] uppercase font-black tracking-wider">
            <Zap className="h-3 w-3 mr-1 fill-current" /> Urgent
          </Badge>
        )}
      </CardHeader>
      
      <CardContent className="flex-grow p-0 space-y-4">
        <div className="flex flex-wrap gap-2">
          {isNew && (
            <Badge variant="secondary" className="bg-primary/10 text-primary border-none font-bold px-2 py-0.5">
              New
            </Badge>
          )}
          {matchScore !== null && (
            <Badge variant="secondary" className="bg-gold-ink/10 text-gold-ink border-none font-bold px-2 py-0.5">
              {matchScore}% Match
            </Badge>
          )}
          <Badge variant="outline" className="border-border text-muted-foreground font-bold px-2 py-0.5 bg-secondary">
            {job.type}
          </Badge>
          <Badge variant="outline" className="border-border text-muted-foreground font-bold px-2 py-0.5 bg-secondary">
            {job.experienceLevel}
          </Badge>
        </div>

        <p className="text-muted-foreground leading-relaxed line-clamp-2 text-[13px]">
          {job.description}
        </p>
        
        {job.skills && job.skills.length > 0 && (
          <div className="space-y-2 pt-2">
            <h4 className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Top Skills</h4>
            <div className="flex flex-wrap gap-1.5">
              {job.skills.map(skill => (
                <Badge key={skill} variant="secondary" className="bg-secondary border border-border text-secondary-foreground text-[11px] font-bold px-3 py-1 rounded-md">
                  {skill}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </CardContent>

      <CardFooter className="p-0 pt-6 mt-6 border-t border-border flex items-center justify-between">
        <div className="flex flex-col">
          <div className="flex items-baseline gap-1">
            {/* Render the salary string verbatim: it may be a range, a single
                figure, or already carry its cadence, so splitting it was lossy. */}
            <span className="text-[15px] font-black text-foreground">{job.salaryRange}</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground mt-1">
            <Clock className="h-3.5 w-3.5" />
            <ClientSideDate dateString={job.postedDate} />
          </div>
        </div>
        {/* Kept above the stretched title link so "Apply Now" stays a distinct target. */}
        <Button asChild variant="default" size="sm" className="relative z-10 bg-primary text-primary-foreground hover:bg-primary/90 transition-all font-bold rounded-xl px-5 h-10">
          <Link href={`/jobs/${job.id}`}>
            Apply Now
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
