import { useRef, useState, type FormEvent } from "react";
import { Pencil } from "lucide-react";
import PropertyLocationCombobox from "../../components/PropertyLocationCombobox";
import { Button } from "../../components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "../../components/ui/dialog";
import { FieldError } from "../../components/ui/field-error";
import { InputField } from "../../components/ui/input-field";
import { Label } from "../../components/ui/label";
import { Textarea } from "../../components/ui/textarea";
import { CURRENCIES, OPERATION_TYPES, PROPERTY_AMENITIES, PROPERTY_CONDITIONS, PROPERTY_SERVICES, PROPERTY_TYPES } from "../../constants/property";
import { isOptionKey } from "../../lib/validation";
import { adminService } from "../../services/adminService";
import type { AdminProperty, AdminPropertyUpdate, AdminUpdatedProperty } from "../../types/admin";

const integerFields = {
  rooms: "Ambientes",
  bedrooms: "Dormitorios",
  bathrooms: "Baños",
  garage: "Cocheras",
  age: "Antigüedad (años)",
} as const;

const moneyFields = { expenses: "Expensas", taxes: "Impuestos", commissions: "Comisiones" } as const;
const currencyOptions = Object.fromEntries(CURRENCIES.map((currency) => [currency, currency]));

function propertyUpdates(data: FormData, property: AdminProperty, cityId: string): AdminPropertyUpdate {
  const text = (field: string) => String(data.get(field) ?? "").trim();
  const optionalNumber = (field: string) => text(field) === "" ? null : Number(text(field));
  const updates: AdminPropertyUpdate = {};

  for (const field of ["title", "description"] as const) {
    const value = text(field);
    if (value !== property[field].trim()) updates[field] = value;
  }
  for (const field of ["street", "streetNumber"] as const) {
    const value = text(field) || null;
    if (value !== (property[field]?.trim() || null)) updates[field] = value;
  }
  for (const field of ["price", "totalArea", "rooms"] as const) {
    const value = Number(text(field));
    if (value !== Number(property[field])) updates[field] = value;
  }
  for (const field of ["bedrooms", "bathrooms", "garage", "age", "expenses", "taxes", "commissions"] as const) {
    const value = optionalNumber(field);
    if (value !== (property[field] == null ? null : Number(property[field]))) updates[field] = value;
  }

  const propertyType = text("propertyType");
  if (isOptionKey(PROPERTY_TYPES, propertyType) && propertyType !== property.propertyType) updates.propertyType = propertyType;
  const operationType = text("operationType");
  if (isOptionKey(OPERATION_TYPES, operationType) && operationType !== property.operationType) updates.operationType = operationType;
  const currency = CURRENCIES.find((option) => option === text("currency"));
  if (currency && currency !== property.currency) updates.currency = currency;
  const condition = text("propertyCondition");
  const propertyCondition = isOptionKey(PROPERTY_CONDITIONS, condition) ? condition : null;
  if (propertyCondition !== (property.propertyCondition ?? null)) updates.propertyCondition = propertyCondition;
  const pets = text("acceptsPets");
  const acceptsPets = pets === "" ? null : pets === "yes";
  if (acceptsPets !== (property.acceptsPets ?? null)) updates.acceptsPets = acceptsPets;
  if (cityId && cityId !== property.city?.id) updates.cityId = cityId;

  const latitude = optionalNumber("latitude");
  const longitude = optionalNumber("longitude");
  if (latitude !== (property.latitude == null ? null : Number(property.latitude))
    || longitude !== (property.longitude == null ? null : Number(property.longitude))) {
    updates.latitude = latitude;
    updates.longitude = longitude;
  }

  for (const [field, selected] of [["serviceCodes", property.services], ["amenityCodes", property.amenities]] as const) {
    const codes = data.getAll(field).map(String);
    if (codes.length !== selected.length || selected.some(({ code }) => !codes.includes(code))) updates[field] = codes;
  }
  return updates;
}

function SelectField({ name, label, value, options, optional = false }: {
  name: string;
  label: string;
  value: string;
  options: Record<string, string>;
  optional?: boolean;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={`admin-edit-${name}`}>{label}</Label>
      <select id={`admin-edit-${name}`} name={name} defaultValue={value} required={!optional}
        className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm shadow-xs">
        {optional && <option value="">Sin especificar</option>}
        {Object.entries(options).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
      </select>
    </div>
  );
}

function CatalogFields({ name, label, options, selected }: {
  name: "serviceCodes" | "amenityCodes";
  label: string;
  options: Record<string, string>;
  selected: { code: string; name: string }[];
}) {
  const labels = { ...options, ...Object.fromEntries(selected.map(({ code, name }) => [code, options[code] ?? name])) };
  return (
    <fieldset>
      <legend className="mb-3 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-x-6 gap-y-3">
        {Object.entries(labels).map(([code, nameLabel]) => (
          <Label key={code} className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" name={name} value={code} defaultChecked={selected.some((item) => item.code === code)} />
            {nameLabel}
          </Label>
        ))}
      </div>
    </fieldset>
  );
}

export default function AdminPropertyEditor({ property, disabled, onSaved }: {
  property: AdminProperty;
  disabled: boolean;
  onSaved: (property: AdminUpdatedProperty) => void;
}) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [locationError, setLocationError] = useState("");
  const [location, setLocation] = useState({ province: "", provinceId: "", city: "", cityId: "" });
  const submitting = useRef(false);

  function changeOpen(nextOpen: boolean) {
    if (submitting.current) return;
    if (nextOpen) {
      setLocation({
        province: property.province?.name ?? "", provinceId: property.province?.id ?? "",
        city: property.city?.name ?? "", cityId: property.city?.id ?? "",
      });
      setError("");
      setLocationError("");
    }
    setOpen(nextOpen);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError("");
    setLocationError("");
    if (!location.cityId && (property.city?.id || location.provinceId)) {
      setLocationError("Seleccioná una localidad.");
      return;
    }
    const data = new FormData(event.currentTarget);
    if (!String(data.get("title") ?? "").trim() || !String(data.get("description") ?? "").trim()) {
      setError("Completá el título y la descripción.");
      return;
    }
    const updates = propertyUpdates(data, property, location.cityId);
    if ((updates.latitude === null) !== (updates.longitude === null)) {
      setError("Ingresá la latitud y la longitud o dejá ambos campos vacíos.");
      return;
    }
    if (!Object.keys(updates).length) {
      setOpen(false);
      return;
    }

    submitting.current = true;
    setSaving(true);
    try {
      const result = await adminService.updateProperty(property.id, updates);
      onSaved(result.property);
      setOpen(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar la publicación.");
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          <Pencil className="size-4" aria-hidden="true" />Editar publicación
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-3xl" showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>Editar publicación</DialogTitle>
          <DialogDescription>Las fotos se gestionan desde la cuenta del publicador.</DialogDescription>
        </DialogHeader>
        {open && <form className="space-y-5" onSubmit={save} aria-busy={saving}>
          <fieldset disabled={saving} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <InputField id="admin-edit-title" name="title" label="Título" required maxLength={200} defaultValue={property.title} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="admin-edit-description">Descripción</Label>
                <Textarea id="admin-edit-description" name="description" rows={4} required maxLength={5000} defaultValue={property.description} />
              </div>
              <SelectField name="operationType" label="Categoría" value={property.operationType} options={OPERATION_TYPES} />
              <SelectField name="propertyType" label="Tipo de inmueble" value={property.propertyType} options={PROPERTY_TYPES} />
              <InputField id="admin-edit-price" name="price" label="Precio" type="number" min={0.01} step={0.01} required defaultValue={property.price} />
              <SelectField name="currency" label="Moneda" value={property.currency} options={currencyOptions} />
              <div className="sm:col-span-2">
                <PropertyLocationCombobox value={location} onChange={(value) => { setLocation(value); setLocationError(""); }} error={locationError} showLabel />
              </div>
              <InputField id="admin-edit-street" name="street" label="Calle" maxLength={150} defaultValue={property.street ?? ""} />
              <InputField id="admin-edit-street-number" name="streetNumber" label="Altura" maxLength={30} defaultValue={property.streetNumber ?? ""} />
              <InputField id="admin-edit-latitude" name="latitude" label="Latitud" type="number" min={-90} max={90} step="any" defaultValue={property.latitude ?? ""} />
              <InputField id="admin-edit-longitude" name="longitude" label="Longitud" type="number" min={-180} max={180} step="any" defaultValue={property.longitude ?? ""} />
              <InputField id="admin-edit-area" name="totalArea" label="Superficie total (m²)" type="number" min={0.01} step={0.01} required defaultValue={property.totalArea} />
              {(Object.keys(integerFields) as (keyof typeof integerFields)[]).map((field) => (
                <InputField key={field} id={`admin-edit-${field}`} name={field} label={integerFields[field]} type="number"
                  min={0} max={32767} step={1} required={field === "rooms"} defaultValue={property[field] ?? ""} />
              ))}
              <SelectField name="propertyCondition" label="Estado del inmueble" value={property.propertyCondition ?? ""} options={PROPERTY_CONDITIONS} optional />
              <SelectField name="acceptsPets" label="¿Acepta mascotas?" value={property.acceptsPets == null ? "" : property.acceptsPets ? "yes" : "no"}
                options={{ yes: "Sí", no: "No" }} optional />
              {(Object.keys(moneyFields) as (keyof typeof moneyFields)[]).map((field) => (
                <InputField key={field} id={`admin-edit-${field}`} name={field} label={moneyFields[field]} type="number"
                  min={0} step={0.01} defaultValue={property[field] ?? ""} />
              ))}
            </div>
            <CatalogFields name="serviceCodes" label="Servicios disponibles" options={PROPERTY_SERVICES} selected={property.services} />
            <CatalogFields name="amenityCodes" label="Comodidades" options={PROPERTY_AMENITIES} selected={property.amenities} />
          </fieldset>
          <FieldError>{error}</FieldError>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={() => changeOpen(false)}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? "Guardando..." : "Guardar cambios"}</Button>
          </DialogFooter>
        </form>}
      </DialogContent>
    </Dialog>
  );
}
