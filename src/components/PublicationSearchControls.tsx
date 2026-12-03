import type { ReactNode } from "react";
import { Button } from "./ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { cn } from "../lib/utils";
import { SearchTextInput } from "./SearchTextInput";
import SortControl from "./SortControl";

export function PublicationSearchForm({ label, children, advanced, columns, onClear, clearLabel = "Limpiar filtros", clearDisabled }: {
  label: string;
  children: ReactNode;
  advanced?: ReactNode;
  columns: string;
  onClear: () => void;
  clearLabel?: string;
  clearDisabled?: boolean;
}) {
  return (
    <div role="search" aria-label={label} className="w-full border-b pb-6">
      <div className={cn("grid grid-cols-2 items-start gap-3 lg:gap-2", columns)}>
        {children}
        <Button type="button" variant="outline" aria-label={clearLabel} className="h-12 w-full min-w-0 bg-background px-2 font-normal shadow-none hover:bg-muted hover:text-foreground" disabled={clearDisabled} onClick={onClear}>Limpiar</Button>
      </div>
      {advanced}
    </div>
  );
}

export function PublicationSearchInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <div className="col-span-full min-w-0 lg:col-span-1">
    <SearchTextInput label={label} value={value} onChange={onChange} />
  </div>;
}

export function PublicationSearchSelect<T extends string>({ label, emptyLabel, options, value, onChange }: {
  label: string;
  emptyLabel: string;
  options: readonly (readonly [T, string])[];
  value: T | "";
  onChange: (value: T | "") => void;
}) {
  return <Select value={value || "all"} onValueChange={(value) => onChange(options.find(([key]) => key === value)?.[0] ?? "")}>
    <SelectTrigger aria-label={label} className="h-12 w-full min-w-0 border-border bg-background px-3.5 text-foreground shadow-none data-[size=default]:h-12">
      <SelectValue>{options.find(([key]) => key === value)?.[1] ?? label}</SelectValue>
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="all">{emptyLabel}</SelectItem>
      {options.map(([key, text]) => <SelectItem key={key} value={key}>{text}</SelectItem>)}
    </SelectContent>
  </Select>;
}

export function PublicationResultsBar<T extends string>({ summary, sort, options, onSort }: {
  summary: string;
  sort: T;
  options: readonly (readonly [T, string])[];
  onSort: (sort: T) => void;
}) {
  return <div className="my-4 flex flex-wrap items-center justify-between gap-3">
    <p role="status" className="text-sm text-muted-foreground">{summary}</p>
    <SortControl label="Ordenar publicaciones" value={sort} options={options} onChange={onSort} />
  </div>;
}

export function PublicationPagination({ label = "Paginación de publicaciones", page, totalPages, onPageChange }: {
  label?: string;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return <nav className="mt-4 flex flex-wrap items-center justify-center gap-3" aria-label={label}>
    <Button variant="outline" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>Anterior</Button>
    <span aria-current="page" className="text-sm text-muted-foreground">Página {page} de {totalPages}</span>
    <Button variant="outline" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages}>Siguiente</Button>
  </nav>;
}
