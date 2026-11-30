import { InquiryInbox } from '@/components/shared/inquiry-inbox';

export const metadata = { title: 'Employer inquiries' };

export default function AdminInquiriesPage() {
  return <InquiryInbox mode="admin" />;
}
