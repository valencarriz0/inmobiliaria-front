import type { ComponentProps } from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "../../lib/utils";

type FieldErrorProps = ComponentProps<"p"> & { variant?: "inline" | "banner" };

function FieldError({ children, className, variant = "inline", ...props }: FieldErrorProps) {
  if (!children) return null;

  return (
    <p
      data-slot="field-error"
      role="alert"
      className={cn(
        "mt-1.5 flex items-start gap-1.5 text-sm text-destructive",
        variant === "banner" && "rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 [--destructive:#9b3f3f] dark:[--destructive:#f7dddd]",
        className,
      )}
      {...props}
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export { FieldError };
