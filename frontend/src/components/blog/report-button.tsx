'use client';

import { useState } from 'react';
import { Alert, Button, Dialog, Field, Textarea, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { useRequireLogin } from '@/lib/auth/auth-context';

export type ReportableType = 'post' | 'comment' | 'review' | 'itinerary';

/** Reusable GEN-09 report control for posts, comments, reviews, and itineraries. */
export function ReportButton({ type, id }: { type: ReportableType; id: string }) {
  const requireLogin = useRequireLogin();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit() {
    if (!requireLogin()) return;
    setPending(true);
    setError(null);
    try {
      await api.post('/reports', { contentType: type, contentId: id, reason: reason.trim() });
      toast.success('Report submitted');
      setOpen(false);
      setReason('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        Report
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="Report this content"
        description="Tell our moderation team why this content should be reviewed."
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
            <Button onClick={submit} loading={pending} disabled={reason.trim().length < 5}>
              Submit report
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <Field label="Reason" hint="Please provide at least 5 characters.">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} rows={4} />
          </Field>
          {error && <Alert tone="danger">{error}</Alert>}
        </div>
      </Dialog>
    </>
  );
}
