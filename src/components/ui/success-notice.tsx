import type { ReactNode } from "react";
import { CircleCheck } from "lucide-react";

export function SuccessNotice({ children }: { children: ReactNode }) {
  if (!children) return null;

  return (
    <p role="status" className="flex items-start gap-2 rounded-md border border-border bg-accent/25 px-3 py-2 text-sm wrap-anywhere">
      <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
