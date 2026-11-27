import type { ComponentProps } from "react";
import { Input } from "./input";
import { Label } from "./label";
import { FieldError } from "./field-error";
import { cn } from "../../lib/utils";

type InputFieldProps = ComponentProps<typeof Input> & {
  id: string;
  label: string;
  error?: string;
  errorId?: string;
};

function InputField({ id, label, error, errorId = `${id}-error`, className, highlightInvalid = true, ...props }: InputFieldProps) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id} className={error && highlightInvalid ? "text-destructive" : undefined}>
        {label}{props.required && <span aria-hidden="true">*</span>}
      </Label>
      <Input
        {...props}
        id={id}
        className={cn("bg-background dark:bg-input/30", className)}
        highlightInvalid={highlightInvalid}
        aria-invalid={error ? true : props["aria-invalid"] ?? false}
        aria-describedby={[...new Set([props["aria-describedby"], error ? errorId : undefined].filter(Boolean))].join(" ") || undefined}
      />
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

export { InputField };
