import { describe, expect, it } from 'vitest';
import { canMessageRecipient } from '@/lib/message-policy';

describe('documented messaging role boundaries', () => {
  it('lets admins message any job seeker, but not other roles', () => {
    expect(
      canMessageRecipient({
        senderRole: 'admin',
        senderIsAdmin: true,
        recipientRole: 'jobSeeker',
        recipientHasApplied: false,
        hasConversation: false,
      }),
    ).toBe(true);
    expect(
      canMessageRecipient({
        senderRole: 'admin',
        senderIsAdmin: true,
        recipientRole: 'employer',
        recipientHasApplied: true,
        hasConversation: true,
      }),
    ).toBe(false);
  });

  it('lets employers message only job seekers who applied to their jobs', () => {
    const employerCanMessageApplicant = {
      senderRole: 'employer' as const,
      senderIsAdmin: false,
      recipientRole: 'jobSeeker' as const,
      recipientHasApplied: true,
      hasConversation: false,
    };
    expect(canMessageRecipient(employerCanMessageApplicant)).toBe(true);
    expect(
      canMessageRecipient({
        ...employerCanMessageApplicant,
        recipientHasApplied: false,
      }),
    ).toBe(false);
    expect(
      canMessageRecipient({
        ...employerCanMessageApplicant,
        recipientRole: 'employer',
      }),
    ).toBe(false);
  });

  it('lets job seekers message an employer or admin only in an existing conversation', () => {
    const conversation = {
      senderRole: 'jobSeeker' as const,
      senderIsAdmin: false,
      recipientRole: 'employer' as const,
      recipientHasApplied: false,
      hasConversation: true,
    };
    expect(canMessageRecipient(conversation)).toBe(true);
    expect(
      canMessageRecipient({ ...conversation, hasConversation: false }),
    ).toBe(false);
    expect(
      canMessageRecipient({ ...conversation, recipientRole: 'admin' }),
    ).toBe(true);
    expect(
      canMessageRecipient({ ...conversation, recipientRole: 'recruiter' }),
    ).toBe(false);
  });
});
