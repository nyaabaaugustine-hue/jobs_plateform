'use client';

import JobEditor from '@/components/shared/job-editor';

export default function EditAdminJobPage({ params }: { params: { id: string } }) {
  return <JobEditor mode="admin" jobId={params.id} />;
}
