'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, useConfirm, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import type { ReportRow } from './types';

const NOUN: Record<ReportRow['contentType'], string> = {
  post: 'post',
  comment: 'comment',
  review: 'review',
  itinerary: 'itinerary',
};

/**
 * Person 6B — GEN-10 actions on one report.
 *  - Pending report: Dismiss (content stays), Hide (content hidden from everyone but its author
 *    and admins), Delete (content removed). Hide and Delete also settle other pending reports
 *    about the same item. Every action is confirmed first (GEN-03).
 *  - Reviewed report whose content is hidden: Unhide, to undo a hide.
 */
export function ReportActions({ report }: { report: ReportRow }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, setPending] = useState<string | null>(null);
  const noun = NOUN[report.contentType];

  async function run(
    key: string,
    options: Parameters<typeof confirm>[0],
    request: () => Promise<unknown>,
    done: string,
  ) {
    if (!(await confirm(options))) return;
    setPending(key);
    try {
      await request();
      toast.success(done);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(null);
    }
  }

  const resolve = (action: 'dismiss' | 'hide' | 'delete') => () => api.patch(`/admin/reports/${report.id}`, { action });

  if (report.status === 'pending') {
    return (
      <>
        <Button
          size="sm"
          variant="ghost"
          loading={pending === 'dismiss'}
          disabled={Boolean(pending)}
          onClick={() =>
            run(
              'dismiss',
              {
                title: 'Dismiss this report?',
                description: `The ${noun} stays visible. Use this when the report is not valid.`,
                confirmLabel: 'Dismiss report',
                tone: 'primary',
              },
              resolve('dismiss'),
              'Report dismissed',
            )
          }
        >
          Dismiss
        </Button>
        {report.content && (
          <>
            <Button
              size="sm"
              variant="secondary"
              loading={pending === 'hide'}
              disabled={Boolean(pending) || report.content.hidden}
              onClick={() =>
                run(
                  'hide',
                  {
                    title: `Hide this ${noun}?`,
                    description: `Only its author and administrators will see it. You can unhide it later.`,
                    confirmLabel: `Hide ${noun}`,
                    tone: 'danger',
                  },
                  resolve('hide'),
                  `${noun[0].toUpperCase() + noun.slice(1)} hidden`,
                )
              }
            >
              Hide
            </Button>
            <Button
              size="sm"
              variant="danger"
              loading={pending === 'delete'}
              disabled={Boolean(pending)}
              onClick={() =>
                run(
                  'delete',
                  {
                    title: `Delete this ${noun}?`,
                    description: 'This cannot be undone.',
                    confirmLabel: `Delete ${noun}`,
                    tone: 'danger',
                  },
                  resolve('delete'),
                  `${noun[0].toUpperCase() + noun.slice(1)} deleted`,
                )
              }
            >
              Delete
            </Button>
          </>
        )}
      </>
    );
  }

  // Already reviewed: the only thing left to do is undo a hide.
  if (report.content?.hidden) {
    return (
      <Button
        size="sm"
        variant="secondary"
        loading={pending === 'unhide'}
        onClick={() =>
          run(
            'unhide',
            {
              title: `Make this ${noun} visible again?`,
              confirmLabel: `Unhide ${noun}`,
              tone: 'primary',
            },
            () => api.patch(`/admin/content/${report.contentType}/${report.contentId}/unhide`, {}),
            `${noun[0].toUpperCase() + noun.slice(1)} visible again`,
          )
        }
      >
        Unhide
      </Button>
    );
  }
  return <span className="text-sm text-ink-faint">No actions</span>;
}
