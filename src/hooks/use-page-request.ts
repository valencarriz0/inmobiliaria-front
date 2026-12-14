import { useCallback, useEffect, useState } from "react";
import type { Pagination } from "../types/pagination";

type PageLoader<T> = (signal: AbortSignal) => Promise<T>;

export function usePageRequest<T extends { pagination: Pagination }>(
  load: PageLoader<T>,
  { page, onPageChange, enabled = true, errorMessage, version }: {
    page: number;
    onPageChange: (page: number, replace?: boolean) => void;
    enabled?: boolean;
    version?: number | string;
    errorMessage: string | ((error: unknown) => string);
  },
) {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ load: PageLoader<T>; revision: number; version?: number | string; data?: T; previousData?: T; error?: string }>();
  const refresh = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const { signal } = controller;
    void Promise.resolve().then(async () => {
      if (signal.aborted) return;
      try {
        const data = await load(signal);
        if (!signal.aborted) setResult({ load, revision, version, data });
      } catch (reason) {
        if (!signal.aborted) {
          const error = typeof errorMessage === "function" ? errorMessage(reason) : errorMessage;
          setResult((previous) => ({ load, revision, version, error, previousData: previous?.data ?? previous?.previousData }));
        }
      }
    });
    return () => controller.abort();
  }, [load, enabled, revision, errorMessage, version]);

  const current = enabled && result?.load === load ? result : undefined;
  const settled = current?.revision === revision && current?.version === version;
  const lastPage = current?.data ? Math.max(1, current.data.pagination.totalPages) : page;
  const outsideRange = page > lastPage;

  useEffect(() => {
    if (settled && outsideRange) onPageChange(lastPage, true);
  }, [settled, outsideRange, lastPage, onPageChange]);

  return {
    data: outsideRange ? undefined : current?.data,
    previousData: result?.data ?? result?.previousData,
    error: settled ? current?.error : undefined,
    loading: enabled && (outsideRange || (!settled && !current?.data)),
    refresh,
  };
}
