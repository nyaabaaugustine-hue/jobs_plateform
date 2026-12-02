'use client';

import { use } from 'react';
import JobEditor from '@/components/shared/job-editor';

// Next 15 passes `params` as a Promise; React 19 `use()` unwraps it.
export default function EditEmployerJobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <JobEditor mode="employer" jobId={id} />;
}
