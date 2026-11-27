import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { CURRENCIES } from "../constants/property";
import { useDebouncedValue } from "../hooks/use-debounced-value";
import { createPropertySearchValues, validatePropertySearch } from "../lib/property-search";
import type { PropertySearchValues } from "../types/property-search";
import { Button } from "./ui/button";
import { InputField } from "./ui/input-field";
import { FieldError } from "./ui/field-error";

type PriceValue = Pick<PropertySearchValues, "currency" | "minPrice" | "maxPrice">;

const compactPrice = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const emptyPrice: PriceValue = { currency: "", minPrice: "", maxPrice: "" };
const priceNumber = (value: string) => Number(value.trim().replace(",", "."));
const priceErrors = (value: PriceValue) => validatePropertySearch({ ...createPropertySearchValues(), ...value });

function priceKey(value: PriceValue) {
  return [value.currency, ...[value.minPrice, value.maxPrice].map((amount) => amount.trim() ? String(priceNumber(amount)) : "")].join("|");
}

function priceLabel(value: PriceValue) {
  const errors = priceErrors(value);
  if (Object.values(errors).some(Boolean)) return "Precio";
  const amount = (text: string) => compactPrice.format(priceNumber(text)).replace("K", "k");
  const min = value.minPrice.trim();
  const max = value.maxPrice.trim();
  if (min && max) return `${value.currency} ${amount(min)}–${amount(max)}`;
  if (min) return `${value.currency} desde ${amount(min)}`;
  if (max) return `${value.currency} hasta ${amount(max)}`;
  return value.currency || "Precio";
}

interface PropertyPriceFilterProps {
  value: PriceValue;
  onChange: (value: PriceValue, replace?: boolean) => void;
  error?: string;
}

export default function PropertyPriceFilter({ value, onChange, error }: PropertyPriceFilterProps) {
  const id = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const appliedKey = priceKey(value);
  const [previousAppliedKey, setPreviousAppliedKey] = useState(appliedKey);
  if (previousAppliedKey !== appliedKey) {
    setPreviousAppliedKey(appliedKey);
    if (priceKey(draft) !== appliedKey) setDraft(value);
  }
  const settledDraft = useDebouncedValue(draft);
  const errors = priceErrors(draft);
  const draftError = errors.currency ?? errors.minPrice ?? errors.maxPrice;
  const triggerError = open ? error : draftError ?? error;
  const hasPrice = Boolean(draft.currency || draft.minPrice || draft.maxPrice || value.currency || value.minPrice || value.maxPrice);

  useEffect(() => {
    if (settledDraft !== draft || draftError || priceKey(draft) === appliedKey) return;
    onChange(draft, true);
  }, [draft, settledDraft, draftError, appliedKey, onChange]);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLElement>("input")?.focus();
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  const close = () => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  const changeCurrency = (currency: string) => {
    const next = { ...draft, currency };
    setDraft(next);
    if (priceKey(next) !== appliedKey && !Object.values(priceErrors(next)).some(Boolean)) onChange(next);
  };

  const clear = () => {
    setDraft(emptyPrice);
    onChange(emptyPrice);
    close();
  };

  return (
    <div ref={rootRef} className="relative min-w-0" onKeyDown={(event) => {
      if (event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); close(); }
    }} onBlur={(event) => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <Button ref={triggerRef} type="button" variant="outline" aria-label={`Precio: ${priceLabel(value)}`}
        aria-haspopup="dialog" aria-expanded={open} aria-controls={`${id}-panel`}
        aria-invalid={Boolean(triggerError)} aria-describedby={triggerError ? `${id}-error` : undefined}
        onClick={() => setOpen(!open)} title={priceLabel(value)}
        className="h-12 w-full justify-between gap-2 border-border bg-background px-3.5 font-normal text-foreground shadow-none hover:bg-muted hover:text-foreground">
        <span className="truncate">{priceLabel(value)}</span><ChevronDown className="size-4 shrink-0 opacity-50" aria-hidden="true" />
      </Button>
      {open && <div id={`${id}-panel`} ref={panelRef} role="dialog" aria-label="Filtrar por precio"
        className="absolute left-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-4rem))] rounded-md border border-border bg-background p-5 shadow-lg lg:left-auto lg:right-0">
        <fieldset className="mb-4">
          <legend className="mb-2 text-sm font-medium">Moneda</legend>
          <div className="grid grid-cols-2 gap-2">
            {CURRENCIES.map((currency) => (
              <label key={currency} className={`flex cursor-pointer items-center justify-center gap-2 rounded-md border p-2.5 text-sm ${draft.currency === currency ? "border-primary bg-tertiary text-tertiary-foreground" : "border-border"}`}>
                <input type="radio" name={`${id}-currency`} value={currency} checked={draft.currency === currency}
                  className="accent-primary" aria-invalid={Boolean(errors.currency)} aria-describedby={errors.currency ? `${id}-currency-error` : undefined}
                  onChange={() => changeCurrency(currency)} />
                {currency}
              </label>
            ))}
          </div>
          <FieldError id={`${id}-currency-error`}>{errors.currency}</FieldError>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          {([["minPrice", "Desde"], ["maxPrice", "Hasta"]] as const).map(([field, label]) => (
            <InputField key={field} id={`${id}-${field}`} name={field} label={label} value={draft[field]}
              inputMode="decimal" placeholder="Sin límite" className="h-11 border-border"
              onChange={(event) => setDraft({ ...draft, [field]: event.target.value })}
              error={errors[field]} errorId={`${id}-${field}-error`} />
          ))}
        </div>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">Seleccioná una moneda para filtrar por precio. Ingresá importes sin separador de miles.</p>
        <div className="mt-4 flex justify-end">
          <Button type="button" variant="outline" className="h-10 border-border bg-background text-foreground hover:bg-muted hover:text-foreground" onClick={clear} disabled={!hasPrice}>Limpiar precio</Button>
        </div>
      </div>}
      <FieldError id={`${id}-error`}>{triggerError}</FieldError>
    </div>
  );
}
