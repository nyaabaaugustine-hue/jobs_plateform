'use client';

import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { usePathname } from 'next/navigation';
import { sendMessageNotificationEmail } from '@/lib/email';

export default function AdminMessagesPage() {
  const pathname = usePathname();
  const [recipient, setRecipient] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setSent(false);

    try {
      const response = await fetch('/api/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          recipientId: recipient,
          body,
        }),
      });

      const result = await response.json();

      if (response.ok) {
        if (result.emailSent !== false) {
          setSent(true);
        }
        const messagesUrl = '/admin/messages';
        const timeout = setTimeout(() => {
          clearTimeout(timeout);
          window.location.href = messagesUrl;
        }, 1500);
      } else {
        setLoading(false);
        window.alert(result.error || 'Failed to send message');
      }
    } catch (error) {
      console.error('Submit error:', error);
      setLoading(false);
      window.alert('Failed to send message');
    }
  };

  return (
    <Card>
      <CardHeader>
        <h2 className="text-lg font-medium">Send Message</h2>
      </CardHeader>

      <CardContent>
        {sent ? (
          <p className="text-green-600">Message sent successfully!</p>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <Input
              placeholder='Recipient UUID'
              value={recipient}
              onChange={(e) => setRecipient(e.target.value)}
              disabled={loading}
            />
            <div>
              <label className="block text-sm font-medium mb-2">
                Message body
              </label>
              <Input
                placeholder='Message body (max 5000 characters)'
                value={body}
                onChange={(e) => setBody(e.target.value)}
                disabled={loading}
              />
              <p className="text-xs text-gray-500">Maximum 5000 characters</p>
            </div>

            <Button type='submit' disabled={loading} className="mt-4">
              {loading ? 'Sending...' : 'Send Message'}
            </Button>

            {sent && <p className="text-green-600 mt-2">Email notification sent to recipient</p>}
          </form>
        )}
      </CardContent>
    </Card>
  );
}