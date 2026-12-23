"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";

/**
 * Keeps list filters and the page number in the URL so Back keeps them.
 * Any filter change goes back to page 1.
 */
export function useUrlFilters<K extends string>(keys: readonly K[]) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();

  const values = useMemo(() => {
    const out = {} as Record<K, string>;
    keys.forEach((k) => {
      out[k] = searchParams.get(k) ?? "";
    });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, keys.join(",")]);

  const page = Math.max(1, Number(searchParams.get("page")) || 1);

  const push = useCallback(
    (params: URLSearchParams) => {
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [pathname, router]
  );

  const setFilters = useCallback(
    (patch: Partial<Record<K, string | number | null | undefined>>) => {
      const params = new URLSearchParams(searchParams.toString());
      Object.entries(patch).forEach(([k, v]) => {
        if (v === undefined || v === null || v === "") params.delete(k);
        else params.set(k, String(v));
      });
      params.delete("page");
      push(params);
    },
    [push, searchParams]
  );

  const setFilter = useCallback(
    (key: K, value: string | number | null | undefined) =>
      setFilters({ [key]: value } as Partial<
        Record<K, string | number | null | undefined>
      >),
    [setFilters]
  );

  const setPage = useCallback(
    (n: number) => {
      const params = new URLSearchParams(searchParams.toString());
      if (n <= 1) params.delete("page");
      else params.set("page", String(n));
      push(params);
    },
    [push, searchParams]
  );

  const clear = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString());
    keys.forEach((k) => params.delete(k));
    params.delete("page");
    push(params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [push, searchParams, keys.join(",")]);

  const hasFilters = keys.some((k) => values[k] !== "");

  return { values, page, setFilter, setFilters, setPage, clear, hasFilters };
}

/** "" -> undefined, "12" -> 12 */
export const numOrUndef = (v: string): number | undefined =>
  v === "" || Number.isNaN(Number(v)) ? undefined : Number(v);

/** "" -> undefined, "true"/"false" -> boolean */
export const boolOrUndef = (v: string): boolean | undefined =>
  v === "true" ? true : v === "false" ? false : undefined;
