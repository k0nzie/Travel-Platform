'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert, Button, Dialog, Field, Input, useConfirm, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { useSubmit } from '@/lib/hooks/use-submit';
import type { ProviderRow } from './types';

/** Same rule as the backend (PASSWORD_REGEX): 8–128 characters with at least one letter and one digit. */
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

/**
 * Person 6B — the buttons in each provider row.
 *  - ACC-15: deactivate / reactivate (confirmed first, GEN-03). Deactivated providers are hidden
 *    from search and cannot be booked; existing confirmed bookings stay valid.
 *  - ACC-13: add a moderator assigned to exactly this provider.
 */
export function ProviderActions({ provider }: { provider: ProviderRow }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, setPending] = useState(false);
  const [moderatorOpen, setModeratorOpen] = useState(false);
  const active = provider.status === 'active';

  async function toggle() {
    const ok = await confirm(
      active
        ? {
            title: `Deactivate ${provider.name}?`,
            description:
              'It will be hidden from search and cannot be booked. Existing confirmed bookings stay valid, and its moderators are notified.',
            confirmLabel: `Deactivate ${provider.type}`,
            tone: 'danger',
          }
        : {
            title: `Reactivate ${provider.name}?`,
            description: 'It will appear in search and can be booked again.',
            confirmLabel: `Reactivate ${provider.type}`,
            tone: 'primary',
          },
    );
    if (!ok) return;

    setPending(true);
    try {
      await api.patch(`/admin/providers/${provider.type}/${provider.id}/${active ? 'deactivate' : 'reactivate'}`, {});
      toast.success(`${provider.name} ${active ? 'deactivated' : 'reactivated'}`);
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex items-center justify-end gap-2 whitespace-nowrap">
      <Button size="sm" variant="ghost" onClick={() => setModeratorOpen(true)}>
        Add moderator
      </Button>
      <Button size="sm" variant={active ? 'danger' : 'secondary'} loading={pending} onClick={toggle}>
        {active ? 'Deactivate' : 'Reactivate'}
      </Button>
      <AddModeratorDialog provider={provider} open={moderatorOpen} onClose={() => setModeratorOpen(false)} />
    </div>
  );
}

const EMPTY = { name: '', email: '', temporaryPassword: '' };

/** ACC-13: the new moderator must change the temporary password at first login (ACC-07a). */
function AddModeratorDialog({
  provider,
  open,
  onClose,
}: {
  provider: ProviderRow;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [localErrors, setLocalErrors] = useState<Record<string, string>>({});
  const { submit, pending, fieldErrors, formError, reset } = useSubmit(async () => {
    await api.post('/admin/moderators', {
      name: form.name.trim(),
      email: form.email.trim(),
      temporaryPassword: form.temporaryPassword,
      providerType: provider.type,
      providerId: provider.id,
    });
    toast.success(`Moderator created for ${provider.name}`);
    close();
    router.refresh();
  });

  function close() {
    setForm(EMPTY);
    setLocalErrors({});
    reset();
    onClose();
  }

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    // Quick checks for a faster message; the backend validates again.
    const errors: Record<string, string> = {};
    if (form.name.trim().length < 2) errors.name = 'Enter at least 2 characters.';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errors.email = 'Enter a valid email address.';
    if (!PASSWORD_RULE.test(form.temporaryPassword))
      errors.temporaryPassword = 'At least 8 characters, with at least one letter and one number.';
    setLocalErrors(errors);
    if (Object.keys(errors).length) return;
    submit();
  }

  const err = (key: keyof typeof EMPTY) => localErrors[key] ?? fieldErrors[key];
  const set = (key: keyof typeof EMPTY, value: string) => setForm((f) => ({ ...f, [key]: value }));

  return (
    <Dialog
      open={open}
      onClose={close}
      title={`Add a moderator for ${provider.name}`}
      description={`They will manage only this ${provider.type} and must change the temporary password when they first log in.`}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-4 text-left whitespace-normal">
        {formError && <Alert tone="danger">{formError}</Alert>}
        <Field label="Full name" error={err('name')} required>
          <Input
            value={form.name}
            maxLength={100}
            onChange={(e) => set('name', e.target.value)}
            invalid={Boolean(err('name'))}
          />
        </Field>
        <Field label="Email" error={err('email')} required>
          <Input
            type="email"
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            invalid={Boolean(err('email'))}
          />
        </Field>
        <Field label="Temporary password" error={err('temporaryPassword')} required>
          <Input
            type="text"
            autoComplete="off"
            value={form.temporaryPassword}
            onChange={(e) => set('temporaryPassword', e.target.value)}
            invalid={Boolean(err('temporaryPassword'))}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={pending}>
            Create moderator
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
