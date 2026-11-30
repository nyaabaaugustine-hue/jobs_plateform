'use client';

import { MapPin, Navigation, Phone, Mail } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export function PremiumMapLocation() {
  return (
    <section className="py-12 md:py-16" aria-labelledby="map-location-heading">
      <div className="container mx-auto px-4 md:px-6">
        <div className="mb-8 text-center">
          <h2 id="map-location-heading" className="font-headline text-2xl font-bold md:text-3xl">
            Visit Chapel Hill
          </h2>
          <p className="mt-2 text-muted-foreground">
            Find us at our office in Accra, Ghana
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Map */}
          <Card className="lg:col-span-2 overflow-hidden">
            <CardContent className="p-0">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg">
                <iframe
                  src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3970.3358026532273!2d-0.021084025014061928!3d5.664485794316844!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0xfdf816a29cb20fb%3A0x359b1bc469c4f805!2schapel%20Hill%20Managers%20and%20Consulting!5e0!3m2!1sen!2sgh!4v1796036902239!5m2!1sen!2sgh"
                  width="100%"
                  height="100%"
                  style={{ border: 0 }}
                  allowFullScreen
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  title="Chapel Hill Managers and Consulting location"
                  className="absolute inset-0 h-full w-full"
                />
              </div>
            </CardContent>
          </Card>

          {/* Contact Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" aria-hidden="true" />
                Our Office
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <p className="text-sm font-medium">Chapel Hill Managers and Consulting</p>
                <p className="text-sm text-muted-foreground">
                  Accra, Ghana
                </p>
              </div>

              <div className="space-y-3 text-sm">
                <a
                  href="https://www.google.com/maps/search/?api=1&query=Chapel+Hill+Managers+and+Consulting+Accra+Ghana"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-primary hover:underline"
                >
                  <Navigation className="h-4 w-4" aria-hidden="true" />
                  Get Directions
                </a>
                <a
                  href="mailto:careers@chapelhill.com.gh"
                  className="flex items-center gap-2 text-primary hover:underline"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  careers@chapelhill.com.gh
                </a>
                <a
                  href="tel:+233240000000"
                  className="flex items-center gap-2 text-primary hover:underline"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  +233 24 000 0000
                </a>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </section>
  );
}