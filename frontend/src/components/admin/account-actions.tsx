'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button, Dialog, Field, Input, useConfirm, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { ApiError, errorMessage } from '@/lib/api/errors';
import type { AccountStatus, Role } from '@/lib/api/types';

interface AccountRow {
  id: string;
  name: string;
  role: Role;
  status: AccountStatus;
}

/** Same rule as the backend (PASSWORD_REGEX): 8–128 characters with at least one letter and one digit. */
const PASSWORD_RULE = /^(?=.*[A-Za-z])(?=.*\d).{8,128}$/;

/**
 * Person 6B — the buttons in each Accounts row.
 *  - ACC-15/16: suspend or reactivate a traveller or moderator (always confirmed first, GEN-03)
 *  - ACC-07a: set a temporary password; the account must change it at next login
 * Administrators and self-deactivated accounts get no actions (the backend refuses them anyway).
 */
export function AccountActions({ account }: { account: AccountRow }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const [pending, setPending] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  if (account.role === 'admin' || account.status === 'deactivated') {
    return <span className="text-xs text-ink-faint">—</span>;
  }

  async function changeStatus(action: 'suspend' | 'reactivate') {
    const suspending = action === 'suspend';
    const ok = await confirm(
      suspending
        ? {
            title: `Suspend ${account.name}?`,
            description: 'They will be logged out and cannot log in until you reactivate the account.',
            confirmLabel: 'Suspend account',
            tone: 'danger',
          }
        : {
            title: `Reactivate ${account.name}?`,
            description: 'They will be able to log in again.',
            confirmLabel: 'Reactivate account',
            tone: 'primary',
          },
    );
    if (!ok) return;

    setPending(true);
    try {
      await api.patch(`/admin/accounts/${account.id}/${action}`, {});
      toast.success(suspending ? `${account.name} suspended` : `${account.name} reactivated`);
      router.refresh(); // re-runs the server page so the status badge updates
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex items-center justify-end gap-2 whitespace-nowrap">
      {account.status === 'active' ? (
        <Button size="sm" variant="danger" disabled={pending} onClick={() => changeStatus('suspend')}>
          Suspend
        </Button>
      ) : (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => changeStatus('reactivate')}>
          Reactivate
        </Button>
      )}
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => setResetOpen(true)}>
        Reset password
      </Button>
      <ResetPasswordDialog account={account} open={resetOpen} onClose={() => setResetOpen(false)} />
    </div>
  );
}

function ResetPasswordDialog({ account, open, onClose }: { account: AccountRow; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | undefined>();
  const [pending, setPending] = useState(false);

  function close() {
    setPassword('');
    setError(undefined);
    onClose();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    // Frontend check is only for a quick message; the backend validates again.
    if (!PASSWORD_RULE.test(password)) {
      setError('At least 8 characters, with at least one letter and one number.');
      return;
    }
    setPending(true);
    try {
      await api.post(`/admin/users/${account.id}/reset-password`, { temporaryPassword: password });
      toast.success(`Temporary password set for ${account.name}`);
      close();
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError && err.fieldErrors.temporaryPassword) setError(err.fieldErrors.temporaryPassword);
      else toast.error(errorMessage(err));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={`Reset password for ${account.name}`}
      description="Give them this temporary password. They must choose a new one the next time they log in."
    >
      <form onSubmit={submit} className="flex flex-col gap-4 text-left">
        <Field label="Temporary password" error={error} required>
          <Input
            type="text"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(undefined);
            }}
            autoComplete="off"
            invalid={Boolean(error)}
          />
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            Set temporary password
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
