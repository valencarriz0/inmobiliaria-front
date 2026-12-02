import { Search } from "lucide-react";
import type { ComponentProps } from "react";
import { Input } from "./ui/input";

type SearchTextInputProps = Pick<ComponentProps<typeof Input>, "ref" | "placeholder" | "maxLength"> & {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

export function SearchTextInput({ label, placeholder = label, maxLength = 200, value, onChange, ref }: SearchTextInputProps) {
  return <div className="relative min-w-0">
    <Search className="pointer-events-none absolute left-3.5 top-4 size-4 text-muted-foreground" aria-hidden="true" />
    <Input ref={ref} type="search" aria-label={label} placeholder={placeholder} maxLength={maxLength} value={value} onChange={(event) => onChange(event.target.value)} className="h-12 border-border bg-background pl-10 text-sm shadow-none" />
  </div>;
}
