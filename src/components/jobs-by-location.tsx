
import { Card, CardContent } from '@/components/ui/card';
import Image from 'next/image';
import Link from 'next/link';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { Briefcase, Building, Globe2 } from 'lucide-react';

type Location = {
    name: string;
    jobs: number;
    companies: number;
    imageId: string;
    /** Summary tile shown when there are fewer than six real locations. */
    isSummary?: boolean;
};

export default function JobsByLocation({ locations }: { locations: Location[] }) {
  return (
    <section className="relative py-20 bg-background overflow-hidden">
      <div className="relative z-10 container mx-auto max-w-7xl px-6 lg:px-12">
        <div className="mb-12 text-center">
          <h2 className="font-headline text-[48px] font-black text-foreground leading-tight">Jobs by Location</h2>
        </div>
        {locations.length === 0 ? (
          <p className="rounded-xl border border-border bg-card/80 p-6 text-center text-muted-foreground">
            There are no active job listings by location right now.
          </p>
        ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {locations.map((location, index) => {
            const locationImage = PlaceHolderImages.find((img) => img.id === location.imageId);
            return (
              <Link
                key={location.name}
                href={location.isSummary ? '/jobs' : `/jobs?location=${encodeURIComponent(location.name)}`}
                className="block group animate-in fade-in slide-in-from-bottom-4 duration-700"
                style={{ animationDelay: `${index * 75}ms` }}
              >
                {location.isSummary ? (
                  <Card className="overflow-hidden rounded-2xl border-none bg-gradient-to-br from-primary via-[#0b6b5b] to-[#06343a] text-primary-foreground shadow-xl transition-all duration-300 group-hover:-translate-y-1">
                    <div className="relative aspect-[3/2] overflow-hidden">
                      <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_25%,rgba(255,255,255,0.25),transparent_55%)]" />
                      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(circle at 1px 1px, white 1px, transparent 0)', backgroundSize: '24px 24px' }} />
                      <div className="relative flex h-full items-center justify-center gap-3">
                        <Globe2 className="h-9 w-9 transition-transform duration-500 group-hover:rotate-12" aria-hidden="true" />
                        <span className="text-lg font-black uppercase tracking-widest">Explore everywhere</span>
                      </div>
                    </div>
                    <CardContent className="p-5">
                      <h3 className="font-bold text-xl text-primary-foreground group-hover:underline">{location.name}</h3>
                      <div className="mt-3 flex items-center gap-6 text-sm text-primary-foreground/80">
                        <span className="flex items-center gap-2">
                          <Briefcase className="h-4 w-4" /> {location.jobs} Jobs
                        </span>
                        <span className="flex items-center gap-2">
                          <Building className="h-4 w-4" /> {location.companies} Companies
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                <Card className="overflow-hidden transition-all duration-300 border-none bg-card rounded-2xl shadow-xl group-hover:-translate-y-1">
                  {locationImage && (
                    <div className="relative aspect-[3/2] overflow-hidden">
                        <Image
                        src={locationImage.imageUrl}
                        alt={location.name}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover transition-transform duration-500 group-hover:scale-110"
                        data-ai-hint={locationImage.imageHint}
                        />
                    </div>
                  )}
                  <CardContent className="p-5">
                    <h3 className="font-bold text-xl text-foreground group-hover:text-primary transition-colors">{location.name}</h3>
                    <div className="flex items-center gap-6 text-sm text-muted-foreground mt-3">
                       <span className="flex items-center gap-2">
                          <Briefcase className="h-4 w-4 text-primary" /> {location.jobs} Jobs
                       </span>
                        <span className="flex items-center gap-2">
                            <Building className="h-4 w-4 text-primary" /> {location.companies} Companies
                        </span>
                    </div>
                  </CardContent>
                </Card>
                )}
              </Link>
            );
          })}
        </div>
        )}
      </div>
    </section>
  );
}
