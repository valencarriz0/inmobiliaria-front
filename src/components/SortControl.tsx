import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";

export default function SortControl<T extends string>({ label, value, options, onChange }: {
  label: string;
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm text-muted-foreground">Ordenar por</span>
      <Select value={value} onValueChange={(value) => {
        const option = options.find(([key]) => key === value);
        if (option) onChange(option[0]);
      }}>
        <SelectTrigger aria-label={label} className="w-44 max-w-full"><SelectValue /></SelectTrigger>
        <SelectContent align="end">
          {options.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
