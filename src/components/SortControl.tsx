import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

export default function SortControl<T extends string>({ label, value, options, onChange, inSearch = false }: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
  inSearch?: boolean;
}) {
  return (
    <div className={inSearch ? "grid min-w-0 gap-1.5" : "flex flex-wrap items-center gap-3"}>
      <span className="text-sm text-muted-foreground">Ordenar por</span>
      <Select value={value} onValueChange={(value) => {
        const option = options.find(([key]) => key === value);
        if (option) onChange(option[0]);
      }}>
        <SelectTrigger aria-label={label} className={inSearch ? "w-full min-w-0 data-[size=default]:h-12" : "w-44 max-w-full"}><SelectValue /></SelectTrigger>
        <SelectContent align="end">
          {options.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
