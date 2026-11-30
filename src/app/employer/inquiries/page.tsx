import { InquiryInbox } from '@/components/shared/inquiry-inbox';

export const metadata = { title: 'Candidate inquiries' };

export default function EmployerInquiriesPage() {
  return <InquiryInbox mode="employer" />;
}
