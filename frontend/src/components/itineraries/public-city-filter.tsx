'use client';

import { useEffect, useId, useState } from 'react';
import { Input } from '@/components/ui';
import { api } from '@/lib/api/client';
import type { Page } from '@/lib/api/types';
import type { City } from './types';

export function PublicCityFilter({ initialValue }: { initialValue: string }) {
  const listId = useId();
  const [value, setValue] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<City[]>([]);
  const query = value.trim();

  useEffect(() => {
    if (query.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api
        .get<Page<City>>('/reference/cities', {
          query: { q: query, limit: 10 },
          signal: controller.signal,
        })
        .then((page) => {
          if (!controller.signal.aborted) setSuggestions(page.items);
        })
        .catch(() => {
          if (!controller.signal.aborted) setSuggestions([]);
        });
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <>
      <Input
        name="city"
        list={listId}
        autoComplete="off"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Type a city, then select it"
        maxLength={100}
      />
      <datalist id={listId}>
        {query.length >= 2 &&
          suggestions.map((city) => (
            <option key={city.id} value={city.code ?? city.id}>
              {city.name}, {city.countryCode}
            </option>
          ))}
      </datalist>
    </>
  );
}
