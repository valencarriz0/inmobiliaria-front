import { useEffect, useState } from "react";

export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [settledValue, setSettledValue] = useState(value);

  useEffect(() => {
    if (Object.is(value, settledValue)) return;
    const timeout = window.setTimeout(() => setSettledValue(value), delay);
    return () => window.clearTimeout(timeout);
  }, [value, settledValue, delay]);

  return settledValue;
}
