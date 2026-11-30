import Image from 'next/image';
import Link from 'next/link';
import { Building, MapPin, Briefcase } from 'lucide-react';
import type { Company } from '@/lib/types';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import StarRating from './shared/star-rating';
import { Badge } from './ui/badge';

type CompanyCardProps = {
  company: Company;
};

function companyInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
}

export default function CompanyCard({ company }: CompanyCardProps) {
  const companyLogo = PlaceHolderImages.find((img) => img.id === company.logo);

  return (
    <Card className="group flex h-full flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1.5 shadow-sm hover:shadow-lg">
        <CardHeader className="flex-row items-center gap-4 p-6">
            {companyLogo ? (
                <div className="relative h-16 w-16 shrink-0 rounded-lg border p-1 bg-white">
                    <Image
                        src={companyLogo.imageUrl}
                        alt={`${company.name} logo`}
                        fill
                        className="object-contain"
                        sizes="4rem"
                    />
                </div>
            ) : (
                <div
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border bg-primary/10 text-lg font-bold text-primary"
                    aria-hidden="true"
                >
                    {companyInitials(company.name)}
                </div>
            )}
            <div className="flex-1">
                <CardTitle className="text-lg group-hover:text-primary transition-colors mb-1">
                    <Link href={`/companies/${company.id}`}>
                        {company.name}
                    </Link>
                </CardTitle>
                 <div className="flex items-center gap-1.5 text-sm text-foreground/80 dark:text-muted-foreground">
                    <Building className="h-4 w-4 text-primary/80" aria-hidden="true" /> <span className="font-medium">{company.industry}</span>
                </div>
            </div>
        </CardHeader>
        <CardContent className="flex-grow space-y-3 px-6 pb-4">
             <div className="flex items-center gap-1.5 text-sm text-foreground/80 dark:text-muted-foreground">
                <MapPin className="h-4 w-4 text-primary/80" aria-hidden="true" /> <span className="font-medium">{company.location}</span>
            </div>
            <div className="flex justify-start">
                {company.rating != null ? (
                  <StarRating rating={company.rating} />
                ) : (
                  <span className="text-xs text-muted-foreground">No rating yet</span>
                )}
            </div>
        </CardContent>
      <CardFooter className="flex-col items-start gap-4 border-t bg-secondary/50 p-4">
        <Badge variant="secondary" className="bg-primary/10 text-primary border-none font-semibold w-full justify-center">
           <Briefcase className="mr-2 h-4 w-4 text-primary" /> {company.activeJobs ?? 0} Open Positions
        </Badge>
        <Button asChild variant="outline" className="w-full">
          <Link href={`/companies/${company.id}`}>
            View Profile
          </Link>
        </Button>
      </CardFooter>
    </Card>
  );
}
