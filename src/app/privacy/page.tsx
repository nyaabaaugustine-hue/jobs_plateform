import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'How Chapel Hill handles the information you share.',
};

export default function PrivacyPage() {
  return (
    <main id="main-content" className="bg-background py-12">
      <div className="container max-w-4xl space-y-6 px-6 lg:px-8">
        <Breadcrumbs labels={{ privacy: 'Privacy' }} />
        <Card>
          <CardHeader>
            <h1 className="text-3xl font-semibold leading-none tracking-tight">Privacy</h1>
            <CardDescription>What we collect, why we collect it and the choices you have.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              We store the account details you provide — such as your name, email, role and profile —
              so you can sign in, apply for jobs and manage listings. Session tokens are used only to
              keep you signed in.
            </p>
            <p>
              Public listings and profiles show only the information you choose to publish. Private
              application details are visible to the employer you apply to and to authorised support
              staff.
            </p>
            <p>
              We do not sell personal data. Analytics are used in aggregate to improve the platform.
              You can request a copy of your data or ask for its removal through the{' '}
              <Link href="/contacts" className="font-medium text-primary underline underline-offset-4">contact page</Link>.
            </p>
            <p>
              This page is a product summary rather than legal advice; the deployed service should
              replace it with jurisdiction-specific terms before launch.
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
