'use client';

import { use } from 'react';
import JobEditor from '@/components/shared/job-editor';

// Next 15 passes `params` as a Promise; React 19 `use()` unwraps it.
export default function EditAdminJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <JobEditor mode="admin" jobId={id} />;
}
