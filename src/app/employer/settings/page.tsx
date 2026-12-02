
import { Suspense } from 'react';
import SettingsLoader from './components/settings-loader';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent, CardHeader } from '@/components/ui/card';

const SettingsPageSkeleton = () => (
  <div className="flex flex-col gap-4">
      <Skeleton className="h-10 w-full rounded-md" />
      <Card>
          <CardHeader>
              <Skeleton className="h-8 w-1/4" />
              <Skeleton className="h-4 w-1/2" />
          </CardHeader>
          <CardContent className="space-y-4">
              <Skeleton className="h-24 w-full" />
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
          </CardContent>
      </Card>
  </div>
);

export default function EmployerSettingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="font-headline text-2xl font-semibold tracking-tight sm:text-3xl">Settings</h1>
        <p className="text-muted-foreground">Manage your employer account and notification preferences.</p>
      </div>
      <Suspense fallback={<SettingsPageSkeleton />}>
        <SettingsLoader />
      </Suspense>
    </div>
  );
}
