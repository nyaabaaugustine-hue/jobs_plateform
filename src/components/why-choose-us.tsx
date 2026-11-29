"use client"

import Image from 'next/image';
import { Shield, Zap, ClipboardList } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import SectionHeader from './shared/section-header';
import { cn } from '@/lib/utils';

const WHY_BACKGROUND =
  'https://res.cloudinary.com/z43ds8bn/image/upload/v1795960292/celebration-education-graduation-student-success-learning-concept_53876-147438.jpg';

const features = [
  {
    icon: Zap,
    title: 'Search with focus',
    description: 'Narrow current openings by role, location, employment type, and experience level.',
    iconColor: 'text-accent',
    iconBg: 'bg-accent/10'
  },
  {
    icon: Shield,
    title: 'Explore company profiles',
    description: 'Review employer details and open roles before deciding where to apply.',
    iconColor: 'text-primary',
    iconBg: 'bg-primary/10'
  },
  {
    icon: ClipboardList,
    title: 'Keep applications organized',
    description: 'Save interesting roles and follow your submitted applications from your dashboard.',
    iconColor: 'text-emerald-700',
    iconBg: 'bg-emerald-600/10'
  }
];

export default function WhyChooseUs() {
  return (
    <section className="relative py-20 bg-background overflow-hidden">
      <Image
        src={WHY_BACKGROUND}
        alt=""
        fill
        sizes="100vw"
        className="object-cover object-center opacity-25 z-0"
      />
      <div className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-background/40 via-background/20 to-background/60" aria-hidden="true" />
      <div className="relative z-10 container mx-auto max-w-7xl px-6 lg:px-12">
        <SectionHeader title="Why Chapel Hill?" />
        <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
          {features.map((feature, index) => (
            <Card key={index} className="bg-card/80 backdrop-blur-sm border-none ring-2 ring-primary p-10 rounded-2xl shadow-lg text-center hover:scale-[1.02] transition-transform duration-300 relative overflow-hidden">
              <CardHeader className="items-center pb-6">
                <div className={cn("flex h-16 w-16 items-center justify-center rounded-2xl border border-border/50", feature.iconBg)}>
                  <feature.icon className={cn("h-8 w-8", feature.iconColor)} />
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <CardTitle className="mb-4 text-2xl font-bold text-foreground">{feature.title}</CardTitle>
                <p className="text-muted-foreground leading-relaxed font-medium">
                  {feature.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}