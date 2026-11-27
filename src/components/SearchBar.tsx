import { useId, useState } from "react";
import { BellPlus, Check, LoaderCircle } from "lucide-react";
import { toast } from "sonner";
import { OPERATION_TYPES, PROPERTY_TYPES } from "../constants/property";
import {
  toPropertySearchFilters, validatePropertySearch,
} from "../lib/property-search";
import type { PropertySearchFilters, PropertySearchValues } from "../types/property-search";
import { FieldError } from "./ui/field-error";
import { Label } from "./ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./ui/select";
import { Button } from "./ui/button";
import PropertyLocationCombobox from "./PropertyLocationCombobox";
import PropertyPriceFilter from "./PropertyPriceFilter";

interface SearchBarProps {
  values: PropertySearchValues;
  onChange: (changes: Partial<PropertySearchValues>, replace?: boolean) => void;
  onClear: () => void;
  clearVersion: number;
  onCreateAlert?: (filters: PropertySearchFilters) => Promise<void>;
}

export default function SearchBar({ values, onChange, onClear, clearVersion, onCreateAlert }: SearchBarProps) {
  const id = useId();
  const [alertFeedback, setAlertFeedback] = useState<{ key: string; status: "created" | "error" }>();
  const [creatingAlert, setCreatingAlert] = useState(false);
  const errors = validatePropertySearch(values);

  const showNotice = (message: string) => toast(message, { id: "searchbar-filter-notice", duration: 4500 });

  const hasSearchCriteria = [values.operationType, values.propertyType, values.province, values.city, values.provinceId, values.cityId, values.currency, values.minPrice, values.maxPrice].some((value) => value.trim() !== "");
  const alertFilters = toPropertySearchFilters(values);
  const alertKey = alertFilters ? JSON.stringify({ ...alertFilters, sort: undefined, page: undefined }) : "";
  const alertStatus = alertFeedback?.key === alertKey ? alertFeedback.status : undefined;
  const canCreateAlert = Boolean(onCreateAlert && hasSearchCriteria && alertFilters && Object.keys(alertFilters).some((key) => key !== "sort" && key !== "page"));

  const createAlert = async () => {
    if (!hasSearchCriteria) {
      showNotice("Agregá al menos un filtro a la búsqueda para crear una alerta.");
      return;
    }
    if (!onCreateAlert) {
      showNotice("Iniciá sesión para crear una alerta con esta búsqueda.");
      return;
    }
    if (!alertFilters || !canCreateAlert) {
      showNotice("Revisá los filtros de la búsqueda antes de crear una alerta.");
      return;
    }
    if (creatingAlert) return;
    setCreatingAlert(true);
    setAlertFeedback(undefined);
    try {
      await onCreateAlert(alertFilters);
      setAlertFeedback({ key: alertKey, status: "created" });
    } catch {
      setAlertFeedback({ key: alertKey, status: "error" });
    } finally {
      setCreatingAlert(false);
    }
  };

  const clear = () => {
    setAlertFeedback(undefined);
    onClear();
  };

  const fieldProps = (field: keyof PropertySearchValues) => ({
    id: `${id}-${field}`,
    "aria-invalid": Boolean(errors[field]),
    "aria-describedby": errors[field] ? `${id}-${field}-error` : undefined,
  });

  const selectField = (
    field: "operationType" | "propertyType", label: string, options: readonly (readonly [string, string])[], emptyLabel: string,
  ) => (
    <div className="min-w-0">
      <Label htmlFor={fieldProps(field).id} className="sr-only">{label}</Label>
      <Select value={values[field] || "all"} onValueChange={(selection) => {
        const value = selection === "all" ? "" : selection;
        onChange({ [field]: value });
      }}>
        <SelectTrigger {...fieldProps(field)} className="h-12 w-full border-border bg-background px-3.5 text-foreground shadow-none data-[size=default]:h-12">
          <SelectValue placeholder={label}>{options.find(([value]) => value === values[field])?.[1] ?? label}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">{emptyLabel}</SelectItem>
          {options.map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
        </SelectContent>
      </Select>
      <FieldError id={`${id}-${field}-error`}>{errors[field]}</FieldError>
    </div>
  );

  return (
    <div role="search" aria-label="Buscar propiedades" className="mb-8 w-full border-b pb-6">
      <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 md:grid-cols-[1.6fr_1fr_1fr] lg:grid-cols-[1.6fr_1fr_1fr_1fr_0.65fr_1fr] lg:gap-2">
        <PropertyLocationCombobox value={values} onChange={onChange}
          error={errors.provinceId ?? errors.cityId ?? errors.province ?? errors.city} />
        {selectField("operationType", "Categoría", Object.entries(OPERATION_TYPES), "Todas las categorías")}
        {selectField("propertyType", "Tipo de inmueble", Object.entries(PROPERTY_TYPES), "Todos los tipos")}
        <PropertyPriceFilter key={clearVersion} value={{ currency: values.currency, minPrice: values.minPrice, maxPrice: values.maxPrice }}
          onChange={onChange}
          error={errors.currency ?? errors.minPrice ?? errors.maxPrice} />
        <Button aria-label="Limpiar filtros" variant="outline" className="h-12 w-full min-w-0 border-border bg-background px-2 text-sm font-normal text-foreground shadow-none hover:bg-muted hover:text-foreground" type="button" onClick={clear}>Limpiar</Button>
        <Button aria-label={alertStatus === "created" ? "Alerta creada" : "Crear alerta con esta búsqueda"} variant="outline" className="h-12 w-full min-w-0 border-border bg-background px-2 text-sm font-normal text-foreground shadow-none hover:bg-muted hover:text-foreground" type="button" disabled={creatingAlert} onClick={() => void createAlert()}>
          {creatingAlert ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : alertStatus === "created" ? <Check className="size-4" aria-hidden="true" /> : <BellPlus className="size-4 shrink-0" aria-hidden="true" />}
          <span className="truncate">{creatingAlert ? "Guardando" : alertStatus === "created" ? "Creada" : alertStatus === "error" ? "Reintentar" : "Crear alerta"}</span>
        </Button>
        {alertStatus && <span className="sr-only" role={alertStatus === "error" ? "alert" : "status"}>{alertStatus === "created" ? "Alerta creada correctamente." : "No se pudo crear la alerta. Podés reintentar."}</span>}
      </div>
    </div>
  );
}
