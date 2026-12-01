'use client';

import { useEffect, useId, useState } from 'react';
import { Input } from '@/components/ui';
import { api } from '@/lib/api/client';
import type { Page } from '@/lib/api/types';
import type { Airport } from './types';

/**
 * FLT-02: an airport picker backed by the official airport list (GET /airports). Typing a code,
 * airport or city name suggests matching airports; the value sent is the IATA code. The backend
 * rejects any code that is not on the list.
 */
export function AirportInput({
  value,
  onChange,
  name,
  placeholder,
  required,
}: {
  value: string;
  onChange: (code: string) => void;
  name?: string;
  placeholder?: string;
  required?: boolean;
}) {
  const listId = useId();
  const [suggestions, setSuggestions] = useState<Airport[]>([]);
  const term = value.trim();

  useEffect(() => {
    if (term.length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api
        .get<Page<Airport>>('/airports', { query: { q: term, limit: 10 }, signal: controller.signal })
        .then((page) => setSuggestions(page.items))
        .catch(() => setSuggestions([]));
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term]);

  return (
    <>
      <Input
        name={name}
        value={value}
        required={required}
        placeholder={placeholder}
        list={listId}
        autoComplete="off"
        spellCheck={false}
        className="uppercase placeholder:normal-case"
        onChange={(e) => {
          const raw = e.target.value;
          // Picking a suggestion fills in "CAI"; typing keeps what the user wrote.
          onChange(raw.toUpperCase());
        }}
      />
      <datalist id={listId}>
        {suggestions.map((a) => (
          <option key={a.id} value={a.iataCode}>
            {a.name}, {a.cityName} ({a.countryCode})
          </option>
        ))}
      </datalist>
    </>
  );
}
