import Link from 'next/link';
import { ArrowRight, BriefcaseBusiness, Building2, ClipboardCheck } from 'lucide-react';
import SectionHeader from './shared/section-header';
import { Card, CardContent } from './ui/card';

const steps = [
  {
    number: '01',
    title: 'Browse current openings',
    description: 'Search active roles by keyword, location, employment type, and experience.',
    href: '/jobs',
    action: 'Explore jobs',
    Icon: BriefcaseBusiness,
  },
  {
    number: '02',
    title: 'Learn about employers',
    description: 'Compare company profiles and review the positions each employer has listed.',
    href: '/companies',
    action: 'Browse companies',
    Icon: Building2,
  },
  {
    number: '03',
    title: 'Apply and keep track',
    description: 'Submit an application and follow its status from your candidate dashboard.',
    href: '/dashboard/applications',
    action: 'View applications',
    Icon: ClipboardCheck,
  },
];

export default function JobSeekerSteps() {
  return (
    <section className="bg-secondary/30 py-20">
      <div className="container mx-auto max-w-7xl px-6 lg:px-12">
        <SectionHeader
          title="A clearer path to your next role"
          subtitle="Find an opening, learn about the employer, and manage your applications in one place."
        />
        <div className="grid gap-5 md:grid-cols-3">
          {steps.map(({ number, title, description, href, action, Icon }) => (
            <Card key={number} className="h-full rounded-2xl border-border bg-card">
              <CardContent className="flex h-full flex-col p-6 sm:p-8">
                <div className="flex items-center justify-between">
                  <span className="font-headline text-sm font-bold tracking-widest text-primary">
                    {number}
                  </span>
                  <Icon className="h-6 w-6 text-primary" aria-hidden="true" />
                </div>
                <h3 className="mt-6 font-headline text-xl font-bold text-foreground">
                  {title}
                </h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
                <Link
                  href={href}
                  className="mt-6 inline-flex min-h-11 items-center gap-2 self-start font-semibold text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  {action}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
