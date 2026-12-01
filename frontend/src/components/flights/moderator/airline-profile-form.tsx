'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardHeader,
  Field,
  FieldRow,
  ImageUploader,
  Input,
  Select,
  Textarea,
  useConfirm,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import { useSubmit } from '@/lib/hooks/use-submit';
import type { Airline, Country } from '../types';

/** FLT-01: the assigned airline's name, code, country, description and logo. */
export function AirlineProfileForm({ airline }: { airline: Airline }) {
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();
  const { data: countries } = useApiQuery<Country[]>('/reference/countries');
  const [form, setForm] = useState({
    name: airline.name,
    code: airline.code,
    countryCode: airline.countryCode,
    description: airline.description ?? '',
  });
  const [logoError, setLogoError] = useState<string | null>(null);

  const { submit, pending, fieldErrors, formError } = useSubmit(async () => {
    await api.patch<Airline>(`/airlines/${airline.id}`, {
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      countryCode: form.countryCode,
      description: form.description.trim(),
    });
    toast.success('Airline profile saved');
    router.refresh();
  });

  async function uploadLogo(files: File[]) {
    setLogoError(null);
    try {
      await api.upload(`/airlines/${airline.id}/logo`, files, 'image');
      toast.success('Logo uploaded');
      router.refresh();
    } catch (error) {
      setLogoError(errorMessage(error));
    }
  }

  async function removeLogo() {
    if (
      !(await confirm({
        title: 'Remove the logo?',
        description: 'Travellers will see your airline without a logo until you upload a new one.',
        confirmLabel: 'Remove logo',
        tone: 'danger',
      }))
    )
      return;
    setLogoError(null);
    try {
      await api.delete(`/airlines/${airline.id}/logo`);
      toast.success('Logo removed');
      router.refresh();
    } catch (error) {
      setLogoError(errorMessage(error));
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <Card>
        <CardHeader title="Profile" description="Shown to travellers on your flights." />
        <CardBody>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
            className="flex flex-col gap-5"
          >
            {formError && <Alert tone="danger">{formError}</Alert>}
            <FieldRow>
              <Field label="Airline name" error={fieldErrors.name} required>
                <Input
                  value={form.name}
                  maxLength={100}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </Field>
              <Field
                label="Airline code"
                hint="2 or 3 letters or digits, e.g. NP. Flight numbers start with it."
                error={fieldErrors.code}
                required
              >
                <Input
                  value={form.code}
                  maxLength={3}
                  className="uppercase"
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                />
              </Field>
            </FieldRow>
            <Field label="Country" error={fieldErrors.countryCode} required>
              <Select
                value={form.countryCode}
                onChange={(e) => setForm((f) => ({ ...f, countryCode: e.target.value }))}
              >
                {(countries ?? [{ id: form.countryCode, code: form.countryCode, name: form.countryCode }]).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Description" hint="Optional, up to 2000 characters." error={fieldErrors.description}>
              <Textarea
                value={form.description}
                maxLength={2000}
                rows={5}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              />
            </Field>
            <div>
              <Button type="submit" loading={pending}>
                Save profile
              </Button>
            </div>
          </form>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Logo" description="One logo. Remove the current one before uploading a new one." />
        <CardBody className="flex flex-col gap-3">
          <ImageUploader
            label="Airline logo"
            max={1}
            existing={airline.logo ? [airline.logo] : []}
            onAdd={uploadLogo}
            onRemove={removeLogo}
          />
          {logoError && <Alert tone="danger">{logoError}</Alert>}
        </CardBody>
      </Card>
    </div>
  );
}
