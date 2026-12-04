import type { UserRole } from '@/lib/types';

export type MessagePolicyInput = {
  senderRole: UserRole;
  senderIsAdmin: boolean;
  recipientRole: UserRole;
  recipientHasApplied: boolean;
  hasConversation: boolean;
};

/** Role and relationship rules documented in MESSAGING_PLAN.md. */
export function canMessageRecipient({
  senderRole,
  senderIsAdmin,
  recipientRole,
  recipientHasApplied,
  hasConversation,
}: MessagePolicyInput): boolean {
  if (senderIsAdmin) return recipientRole === 'jobSeeker';

  if (senderRole === 'employer') {
    return recipientRole === 'jobSeeker' && recipientHasApplied;
  }

  if (senderRole === 'jobSeeker') {
    return (
      (recipientRole === 'employer' || recipientRole === 'admin') &&
      hasConversation
    );
  }

  return false;
}
