"use client"

import Link from 'next/link';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Card } from '@/components/ui/card';
import { MapPin } from 'lucide-react';
import type { Company } from '@/lib/types';
import SectionHeader from './shared/section-header';
import StarRating from './shared/star-rating';
import { Badge } from './ui/badge';

function companyInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

export default function TopCompanies({ companies }: { companies: Company[] }) {
  return (
    <section className="relative py-20 bg-transparent overflow-hidden">
      <div className="relative z-10 container mx-auto max-w-7xl px-6 lg:px-12">
        <SectionHeader 
          title="Top Companies Hiring" 
          subtitle="Companies with active opportunities on Chapel Hill."
        />
        {companies.length === 0 ? (
          <p className="rounded-xl border border-border bg-card/80 p-6 text-center text-muted-foreground">
            No companies have active job listings right now.
          </p>
        ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {companies.map((company) => {
            const companyLogo = PlaceHolderImages.find((img) => img.id === company.logo);
            return (
              <Link key={company.id} href={`/companies/${company.id}`} className="block group">
                <Card className="h-full p-6 text-center border border-border/50 bg-card/80 backdrop-blur-sm hover:bg-secondary/50 transition-all rounded-2xl flex flex-col items-center justify-center shadow-sm hover:shadow-lg">
                  {companyLogo ? (
                    <div className="relative mb-4 h-16 w-16">
                        <Image
                          src={companyLogo.imageUrl}
                          alt={`${company.name} logo`}
                          fill
                          sizes="4rem"
                          className="object-contain"
                        />
                    </div>
                  ) : (
                    <div
                      className="mb-4 flex h-16 w-16 items-center justify-center rounded-lg border border-border bg-primary/10 text-lg font-bold text-primary"
                      aria-hidden="true"
                    >
                      {companyInitials(company.name)}
                    </div>
                  )}
                  <h3 className="font-bold text-sm text-foreground mb-1 group-hover:text-primary transition-colors">{company.name}</h3>
                  {company.rating != null ? (
                    <div className="mb-2">
                      <StarRating rating={company.rating} />
                    </div>
                  ) : (
                    <span className="mb-2 text-xs text-muted-foreground">New employer</span>
                  )}
                  <div className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>{company.location}</span>
                  </div>
                  <div className="mt-4">
                    <Badge variant="secondary" className="bg-gold-ink/10 text-gold-ink border-gold-ink/20 text-[10px] font-black uppercase tracking-wider">
                      {company.activeJobs || 0} Openings
                    </Badge>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
        )}
      </div>
    </section>
  );
}