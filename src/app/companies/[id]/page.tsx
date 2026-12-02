
import type { Metadata } from 'next';
import { and, count, eq, inArray } from 'drizzle-orm';
import { applications, companies, db, ensureDb, jobs } from '@/db';
import type { Company, Job } from '@/lib/types';
import Image from 'next/image';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Building, Globe, MapPin, BadgeCheck } from 'lucide-react';
import { GmailIcon, WhatsAppIcon } from '@/components/brand-icons';
import { notFound } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import CompanyJobsList from './company-jobs-list';
import CompanyHires from './company-hires';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';
import { isUuid } from '@/lib/ids';
import { displayWebsite, whatsappDeepLink } from '@/lib/company-contact';

interface CompanyDetailPageProps {
  // Next 15: `params` is a Promise.
  params: Promise<{ id: string }>;
}

/** Company pages are shareable, so the tab and card name the company. */
export async function generateMetadata({ params }: CompanyDetailPageProps): Promise<Metadata> {
  try {
    const { id } = await params;
    if (!isUuid(id)) return { title: 'Company' };

    await ensureDb();
    const [companyRow] = await db
      .select({ name: companies.name, description: companies.description })
      .from(companies)
      .where(eq(companies.id, id))
      .limit(1);

    if (!companyRow) return { title: 'Company' };

    return {
      title: companyRow.name,
      description: companyRow.description ?? `Open roles at ${companyRow.name} on Chapel Hill.`,
    };
  } catch {
    return { title: 'Company' };
  }
}

export default async function CompanyDetailPage({ params }: CompanyDetailPageProps) {
  const { id } = await params;
  // `companies.id` is a uuid column: a non-uuid segment would make Postgres
  // raise 22P02 and surface as a 500 error boundary instead of a 404.
  if (!isUuid(id)) {
    notFound();
  }
  await ensureDb();
  const [companyRow] = await db
    .select()
    .from(companies)
    .where(eq(companies.id, id))
    .limit(1);

  if (!companyRow) {
    notFound();
  }

  const jobRows = await db
    .select()
    .from(jobs)
    .where(and(eq(jobs.companyId, companyRow.id), eq(jobs.status, 'active')));

  const company: Company = {
    id: companyRow.id,
    name: companyRow.name,
    logo: companyRow.logo ?? '',
    industry: companyRow.industry,
    location: companyRow.location,
    description: companyRow.description ?? '',
    website: companyRow.website ?? '',
    contactEmail: companyRow.contactEmail ?? '',
    whatsappNumber: companyRow.whatsappNumber ?? '',
    employerId: companyRow.employerId ?? '',
    size: companyRow.size ?? undefined,
    subscriptionTier: companyRow.subscriptionTier ?? undefined,
    rating: companyRow.rating ?? undefined,
    activeJobs: jobRows.length,
  };

  const companyJobs: Job[] = jobRows.map((job) => ({
    id: job.id,
    title: job.title,
    description: job.description,
    requirements: job.requirements ?? undefined,
    company,
    location: job.location,
    type: job.type,
    experienceLevel: job.experienceLevel,
    salaryRange: job.salaryRange ?? '',
    skills: job.skills,
    isUrgent: job.isUrgent,
    postedDate: job.postedAt.toISOString(),
    employerId: job.employerId ?? undefined,
    category: job.category ?? undefined,
  }));
  const companyJobIds = companyJobs.map((job) => job.id);

  // Hire badges used to be computed from DUMMY_APPLICANTS (which reported 0 for
  // every role). Count real HIRED applications for this company's jobs.
  const hiredCounts: Record<string, number> = {};
  if (companyJobIds.length > 0) {
    const hiredRows = await db
      .select({ jobId: applications.jobId, total: count() })
      .from(applications)
      .where(
        and(
          eq(applications.status, 'HIRED'),
          inArray(applications.jobId, companyJobIds),
        ),
      )
      .groupBy(applications.jobId);
    for (const row of hiredRows) hiredCounts[row.jobId] = row.total;
  }
  const hiredTotal = Object.values(hiredCounts).reduce((sum, value) => sum + value, 0);

  const companyLogo = PlaceHolderImages.find((img) => img.id === company.logo);
  const companyBanner = PlaceHolderImages.find((img) => img.id === 'hiring-main');
  const contactEmail = company.contactEmail?.trim();
  const whatsappHref = whatsappDeepLink(
    company.whatsappNumber,
    `Hello ${company.name}, I found your profile on Chapel Hill and would like to learn more.`,
  );

  return (
      <main id="main-content" className="flex-1 bg-background bg-hero-glow py-16 md:py-24">
        <div className="container mx-auto px-4 md:px-6">
          <Breadcrumbs labels={{ [id]: company.name }} />
          <Card className="mb-8 overflow-hidden shadow-lg">
            <div className="relative h-48 bg-muted">
              {companyBanner && (
                  <Image
                      src={companyBanner.imageUrl}
                      alt="Company banner"
                      fill
                      className="object-cover"
                      data-ai-hint={companyBanner.imageHint}
                      priority
                  />
              )}
               <div className="absolute inset-0 bg-black/40" />
            </div>
            <div className="p-6 sm:p-8">
              <div className="relative -mt-24 flex items-end gap-6">
                {companyLogo && (
                  <div className="bg-white p-2 rounded-lg border-4 border-border shadow-md">
                    <Image
                      src={companyLogo.imageUrl}
                      alt={`${company.name} logo`}
                      width={112}
                      height={112}
                      className="rounded-md"
                    />
                  </div>
                )}
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-headline text-3xl font-bold text-foreground">{company.name}</h1>
                    {/* Verified badge reflects a paid/verified account tier — never shown for basic listings. */}
                    {(company.subscriptionTier === 'pro' || company.subscriptionTier === 'enterprise') && (
                      <Badge variant="secondary" className="gap-1 border-primary/20 bg-primary/10 text-foreground">
                        <BadgeCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        Verified employer
                      </Badge>
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-6 gap-y-2 text-foreground/80 dark:text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <Building className="h-4 w-4 text-primary/80" aria-hidden="true" />
                      <span className="font-medium">{company.industry}</span>
                    </div>
                     <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-primary/80" aria-hidden="true" />
                      <span className="font-medium">{company.location}</span>
                    </div>
                     <div className="flex items-center gap-2">
                      <Globe className="h-4 w-4 text-primary/80" aria-hidden="true" />
                      <span className="font-medium break-all">{displayWebsite(company.website, company.name)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Card>
          
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-8">
                <Card>
                    <CardHeader>
                        <h2 className="font-headline text-2xl font-bold">About {company.name}</h2>
                    </CardHeader>
                    <CardContent>
                        <div className="prose prose-sm dark:prose-invert max-w-none text-foreground/85 space-y-4">
                            {company.description ? (
                              <p>{company.description}</p>
                            ) : (
                              <p className="text-muted-foreground">
                                {company.name} has not added a company description yet.
                              </p>
                            )}
                        </div>
                    </CardContent>
                </Card>
                
                <Card>
                    <CardHeader>
                        <CardTitle className="font-headline text-2xl font-bold">Open Positions ({companyJobs.length})</CardTitle>
                    </CardHeader>
                    <CardContent>
                        {companyJobs.length > 0 ? (
                          <CompanyJobsList jobs={companyJobs} hiredCounts={hiredCounts} />
                        ) : (
                          <div className="py-8 text-center">
                            <p className="text-sm text-muted-foreground">
                              {company.name} has no open roles right now.
                            </p>
                            <p className="mt-1 text-sm text-muted-foreground">
                              Check back soon, or browse other openings.
                            </p>
                          </div>
                        )}
                    </CardContent>
                </Card>
            </div>
            <div className="space-y-6 lg:sticky lg:top-24 self-start">
                <Card className="border-border bg-card shadow-sm">
                    <CardHeader>
                        <h3 className="font-semibold text-foreground">Company Info</h3>
                    </CardHeader>
                    <CardContent className="space-y-4 text-sm text-foreground">
                         <div className="flex items-center justify-between gap-3">
                            <span className="text-foreground/70 dark:text-muted-foreground">Industry</span>
                            <span className="font-medium text-foreground">{company.industry}</span>
                         </div>
                         <Separator />
                         <div className="flex items-center justify-between gap-3">
                            <span className="text-foreground/70 dark:text-muted-foreground">Location</span>
                            <span className="font-medium text-foreground">{company.location}</span>
                         </div>
                         <Separator />
                         <div className="flex items-center justify-between gap-3">
                            <span className="text-foreground/70 dark:text-muted-foreground">Active Jobs</span>
                            <span className="font-medium text-foreground">{company.activeJobs}</span>
                         </div>
                         <Separator />
                         <div className="flex items-center justify-between gap-3">
                            <span className="text-foreground/70 dark:text-muted-foreground">Rating</span>
                            <span className="font-medium text-foreground">{company.rating ?? 0} / 5.0</span>
                         </div>
                         <Separator />
                         <CompanyHires hiredCount={hiredTotal} />
                          <Separator />
                          <div className="space-y-2">
                            <p className="text-xs font-semibold uppercase tracking-wider text-foreground/70 dark:text-muted-foreground">
                              Contact this employer
                            </p>
                            <div className="grid gap-2">
                              {contactEmail ? (
                                <Button asChild className="h-11 w-full rounded-[6%] bg-primary text-primary-foreground shadow-sm">
                                  <a href={`mailto:${contactEmail}`}>
                                    <GmailIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                                    Email us
                                  </a>
                                </Button>
                              ) : (
                                <Button type="button" disabled variant="outline" className="h-11 w-full rounded-[6%]">
                                  <GmailIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                                  Email us
                                </Button>
                              )}
                              {whatsappHref ? (
                                <Button asChild variant="outline" className="h-11 w-full rounded-[6%] border-whatsapp/40 bg-whatsapp/5 text-whatsapp hover:bg-whatsapp/10">
                                  <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                                    <WhatsAppIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                                    Send WhatsApp message
                                  </a>
                                </Button>
                              ) : (
                                <Button type="button" disabled variant="outline" className="h-11 w-full rounded-[6%]">
                                  <WhatsAppIcon className="mr-2 h-4 w-4" aria-hidden="true" />
                                  Send WhatsApp message
                                </Button>
                              )}
                              <p className="text-[11px] leading-relaxed text-muted-foreground">
                                Managed by Chapel Hill admin for this company profile.
                              </p>
                            </div>
                          </div>
                    </CardContent>
                </Card>
            </div>
          </div>

        </div>
      </main>
  );
}
