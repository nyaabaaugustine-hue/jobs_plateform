import type { Metadata } from 'next';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Breadcrumbs } from '@/components/shared/breadcrumbs';

export const metadata: Metadata = {
  title: 'Terms of use',
  description: 'The terms that apply when you use Chapel Hill.',
};

export default function TermsPage() {
  return (
    <main id="main-content" className="bg-background py-12">
      <div className="container max-w-4xl space-y-6 px-6 lg:px-8">
        <Breadcrumbs labels={{ terms: 'Terms of use' }} />
        <Card>
          <CardHeader>
            <h1 className="text-3xl font-semibold leading-none tracking-tight">Terms of use</h1>
            <CardDescription>Plain-language terms for using the Chapel Hill platform.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm leading-relaxed text-muted-foreground">
            <p>
              Chapel Hill provides job discovery, employer tools and career resources. By creating an
              account or posting content, you agree to use the platform lawfully and to keep your
              account information accurate.
            </p>
            <p>
              Job listings and candidate profiles are provided by their authors. We work to verify
              companies and flags, but we do not guarantee that every listing is suitable or current.
            </p>
            <p>
              You retain ownership of the content you submit. Do not upload material you do not have
              the right to share, and do not include confidential personal information in public posts.
            </p>
            <p>
              These terms may be updated as the service evolves. Questions can be sent through the{' '}
              <Link href="/contacts" className="font-medium text-primary underline underline-offset-4">contact page</Link>.
            </p>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
