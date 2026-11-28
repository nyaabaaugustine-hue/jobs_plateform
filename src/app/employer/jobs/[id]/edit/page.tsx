'use client';

import JobEditor from '@/components/shared/job-editor';

export default function EditEmployerJobPage({ params }: { params: { id: string } }) {
  return <JobEditor mode="employer" jobId={params.id} />;
}
