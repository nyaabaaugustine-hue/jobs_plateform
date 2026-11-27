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

export default function JobCard({ job }: JobCardProps) {
  const companyLogo = PlaceHolderImages.find((img) => img.id === job.company.logo);
  const matchScore = job.aiPriorityScore || 85;

  return (
    <Card className="bg-card text-card-foreground rounded-2xl p-6 border border-border hover:border-primary/40 transition-all duration-300 flex h-full flex-col overflow-hidden group hover:-translate-y-1 shadow-elev-1 hover:shadow-elev-3 relative hover:ring-2 hover:ring-primary/30">
      <CardHeader className="flex flex-row items-start justify-between p-0 mb-4">
        <div className="flex items-start gap-4">
          {companyLogo && (
            <div className="relative h-12 w-12 shrink-0 rounded-xl overflow-hidden bg-white p-1.5 shadow-md border border-border">
              <Image
                src={companyLogo.imageUrl}
                alt={`${job.company.name} logo`}
                fill
                className="object-contain"
              />
            </div>
          )}
          <div>
            <CardTitle className="text-lg font-bold text-foreground mb-0.5 leading-tight">
              <Link
                href={`/jobs/${job.id}`}
                className="hover:text-primary transition-colors"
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
          <Badge variant="secondary" className="bg-gold-ink/10 text-gold-ink border-none font-bold px-2 py-0.5">
            {matchScore}% Match
          </Badge>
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
            <span className="text-[15px] font-black text-foreground">{job.salaryRange.split(' - ')[0]} - {job.salaryRange.split(' - ')[1]}</span>
            <span className="text-[11px] text-muted-foreground font-bold">/yearly</span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground mt-1">
            <Clock className="h-3.5 w-3.5" />
            <ClientSideDate dateString={job.postedDate} />
          </div>
        </div>
        <Button asChild variant="default" size="sm" className="bg-primary text-primary-foreground hover:bg-primary/90 transition-all font-bold rounded-xl px-5 h-10">
          <Link href={`/jobs/${job.id}`}>
            Apply Now
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
