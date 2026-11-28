'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Button } from './ui/button';
import { PlaceHolderImages } from '@/lib/placeholder-images';
import { CheckCircle } from 'lucide-react';
import { motion } from 'framer-motion';

export default function HiringSection() {
  const hiringImage = PlaceHolderImages.find((p) => p.id === 'hiring-main');
  
  const benefits = [
    'Explore company profiles and current job listings.',
    'Compare employer plans before you get started.',
    'Review applications from the employer workspace.',
  ];

  return (
    <section className="relative py-20 overflow-hidden bg-background">
      <div className="relative z-20 container mx-auto max-w-7xl px-6 lg:px-12">
        <div className="grid grid-cols-1 items-center gap-16 lg:grid-cols-2">
            <motion.div 
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7 }}
              className="flex flex-col space-y-8"
            >
                <h2 className="text-4xl font-extrabold tracking-tight !leading-tight text-foreground sm:text-5xl lg:text-6xl">
                  Build your team with confidence
                </h2>
                <p className="text-lg font-medium text-muted-foreground max-w-xl">
                  Explore employer tools, company profiles, and current opportunities in one place.
                </p>
                <ul className="space-y-4">
                    {benefits.map((benefit, index) => (
                        <motion.li 
                          key={index} 
                          initial={{ opacity: 0, y: 10 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true }}
                          transition={{ delay: 0.1 * index }}
                          className="flex items-center gap-4 group"
                        >
                            <CheckCircle className="h-6 w-6 text-accent shrink-0 transition-transform group-hover:scale-110" />
                            <span className="font-bold text-foreground/90">{benefit}</span>
                        </motion.li>
                    ))}
                </ul>
                <div className="pt-6 flex flex-wrap items-center gap-4">
                    <Button 
                      asChild 
                      size="lg" 
                      className="bg-primary text-primary-foreground font-black hover:brightness-110 transition-all active:scale-95 rounded-xl px-8"
                    >
                      <Link href="/companies">Browse Companies</Link>
                    </Button>
                    <Button 
                      asChild 
                      size="lg" 
                      variant="outline" 
                      className="bg-transparent text-foreground border-border hover:bg-secondary transition-all active:scale-95 rounded-xl px-8"
                    >
                      <Link href="/pricing">View Pricing</Link>
                    </Button>
                </div>
            </motion.div>
            
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1 }}
              className="relative flex items-center justify-center"
            >
                {hiringImage && (
                  <div className="relative w-full max-w-[550px]">
                    <div className="relative z-10 rounded-[2.5rem] overflow-hidden shadow-2xl border border-border/10 bg-muted">
                      <Image
                          src={hiringImage.imageUrl}
                          alt={hiringImage.description}
                          width={600}
                          height={750}
                          className="object-cover w-full aspect-[4/5] hover:scale-105 transition-transform duration-1000"
                          data-ai-hint={hiringImage.imageHint}
                      />
                    </div>
                    <div className="absolute -inset-10 bg-primary/10 blur-[100px] -z-10 rounded-full opacity-40" />
                  </div>
                )}
            </motion.div>
        </div>
      </div>
    </section>
  );
}
