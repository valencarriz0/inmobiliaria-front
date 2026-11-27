import type { ReactNode } from "react";
import { Search } from "lucide-react";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { cn } from "../lib/utils";

export function PublicationSearchForm({ label, children, advanced, columns, onClear }: {
  label: string;
  children: ReactNode;
  advanced?: ReactNode;
  columns: string;
  onClear: () => void;
}) {
  return (
    <div role="search" aria-label={label} className="w-full border-b pb-6">
      <div className={cn("grid grid-cols-2 items-start gap-3 lg:gap-2", columns)}>
        {children}
        <Button type="button" variant="outline" aria-label="Limpiar filtros" className="h-12 w-full min-w-0 bg-background px-2 font-normal shadow-none hover:bg-muted hover:text-foreground" onClick={onClear}>Limpiar</Button>
      </div>
      {advanced}
    </div>
  );
}

export function PublicationSearchInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <div className="relative col-span-full min-w-0 lg:col-span-1">
    <Search className="pointer-events-none absolute left-3.5 top-4 size-4 text-muted-foreground" aria-hidden="true" />
    <Input type="search" aria-label={label} placeholder={label} maxLength={200} value={value} onChange={(event) => onChange(event.target.value)} className="h-12 border-border bg-background pl-10 text-sm shadow-none" />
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
    <div className="flex flex-wrap items-center gap-3">
      <span className="text-sm text-muted-foreground">Ordenar por</span>
      <Select value={sort} onValueChange={(value) => {
        const option = options.find(([key]) => key === value);
        if (option) onSort(option[0]);
      }}>
        <SelectTrigger aria-label="Ordenar publicaciones" className="w-44"><SelectValue /></SelectTrigger>
        <SelectContent align="end">
          {options.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  </div>;
}

export function PublicationPagination({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return <nav className="mt-4 flex flex-wrap items-center justify-center gap-3" aria-label="Paginación de publicaciones">
    <Button variant="outline" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>Anterior</Button>
    <span aria-current="page" className="text-sm text-muted-foreground">Página {page} de {totalPages}</span>
    <Button variant="outline" onClick={() => onPageChange(page + 1)} disabled={page >= totalPages}>Siguiente</Button>
  </nav>;
}
