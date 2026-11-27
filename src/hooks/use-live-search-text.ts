import { useEffect, useState } from "react";
import { useDebouncedValue } from "./use-debounced-value";

export function useLiveSearchText(appliedQuery: string, onApply: (query: string) => void, enabled = true) {
  const [text, setText] = useState(appliedQuery);
  const [previousQuery, setPreviousQuery] = useState(appliedQuery);
  const [submittedQuery, setSubmittedQuery] = useState<string | null>(null);
  const query = text.trim();

  if (previousQuery !== appliedQuery) {
    setPreviousQuery(appliedQuery);
    setSubmittedQuery(null);
    if (query !== appliedQuery && submittedQuery !== appliedQuery) setText(appliedQuery);
  }

  const settledQuery = useDebouncedValue(query);
  const pending = query !== appliedQuery;

  useEffect(() => {
    if (enabled && pending && (!query || settledQuery === query) && submittedQuery !== query) {
      setSubmittedQuery(query);
      onApply(query);
    }
  }, [enabled, pending, query, settledQuery, submittedQuery, onApply]);

  const reset = () => {
    setSubmittedQuery("");
    setText("");
  };

  return { text, setText, query, pending, reset };
}
