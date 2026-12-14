import { useId, useRef, useState, type FormEvent } from "react";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "../../components/ui/alert-dialog";
import { Button } from "../../components/ui/button";
import { FieldError } from "../../components/ui/field-error";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { Textarea } from "../../components/ui/textarea";
import { propertyModerationReasons, type PropertyModerationReason } from "../../constants/property-moderation";
import { adminService } from "../../services/adminService";
import { ApiError } from "../../services/api";
import type { AdminPropertyState } from "../../types/admin";

export type AdminPublicationAction = {
  property: Pick<AdminPropertyState, "id" | "title">;
  kind: "pause" | "reactivate" | "delete";
};

const titles = { pause: "Pausar publicación", reactivate: "Reactivar publicación", delete: "Eliminar publicación" };

export default function PublicationModerationDialog({ action, onClose, onSuccess, onCloseAutoFocus }: {
  action: AdminPublicationAction;
  onClose: () => void;
  onSuccess: (property: AdminPropertyState) => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  const { property, kind } = action;
  const [reason, setReason] = useState<PropertyModerationReason | "">("");
  const [observations, setObservations] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const inFlight = useRef(false);
  const reasonId = useId();
  const needsReason = kind !== "reactivate";
  const observationsRequired = reason === "other";
  const note = observations.trim();
  const details = needsReason && reason && (!observationsRequired || note) ? { reason, ...(note && { observations: note }) } : null;
  const description = {
    pause: `“${property.title}” dejará de aparecer en el catálogo. Solo un administrador podrá reactivarla.`,
    reactivate: `“${property.title}” volverá a estar visible en el catálogo.`,
    delete: `“${property.title}” se quitará del catálogo.`,
  }[kind];

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current || (needsReason && !details)) return;
    inFlight.current = true;
    setSaving(true);
    setError("");
    try {
      const result = details
        ? await (kind === "delete" ? adminService.deleteProperty : adminService.pauseProperty)(property.id, details)
        : await adminService.reactivateProperty(property.id);
      onSuccess(result.property);
      onClose();
    } catch (reason) {
      setError((reason instanceof ApiError && (reason.details?.observations || reason.details?.reason))
        || (reason instanceof Error ? reason.message : "No se pudo completar la operación."));
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  return <AlertDialog open onOpenChange={(open) => { if (!open && !inFlight.current) onClose(); }}>
    <AlertDialogContent className="max-h-[90dvh] overflow-y-auto" onCloseAutoFocus={onCloseAutoFocus}>
      <AlertDialogHeader>
        <AlertDialogTitle>{titles[kind]}</AlertDialogTitle>
        <AlertDialogDescription className="wrap-anywhere">{description}</AlertDialogDescription>
      </AlertDialogHeader>
      <form className="grid min-w-0 gap-4" onSubmit={(event) => void submit(event)}>
        {needsReason && <>
          <div className="grid min-w-0 gap-1.5 text-sm font-medium">
            <label htmlFor={reasonId}>Motivo</label>
            <Select required value={reason} disabled={saving} onValueChange={(value) => setReason(value as PropertyModerationReason)}>
              <SelectTrigger id={reasonId} className="w-full min-w-0">
                <SelectValue placeholder="Seleccioná un motivo" />
              </SelectTrigger>
              <SelectContent className="max-w-[var(--radix-select-trigger-width)]">
                {Object.entries(propertyModerationReasons).map(([value, label]) =>
                  <SelectItem key={value} value={value} className="whitespace-normal">{label}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <label className="grid gap-1.5 text-sm font-medium">
            Observaciones adicionales {observationsRequired ? "(obligatorias)" : "(opcional)"}
            <Textarea required={observationsRequired} maxLength={1000} rows={3} value={observations} disabled={saving}
              className="field-sizing-fixed border-border font-normal" onChange={(event) => setObservations(event.target.value)} />
          </label>
          <p className="text-xs text-muted-foreground">El publicador recibirá el motivo y las observaciones en sus notificaciones.</p>
        </>}
        <FieldError>{error}</FieldError>
        <AlertDialogFooter>
          <AlertDialogCancel type="button" disabled={saving}>Cancelar</AlertDialogCancel>
          <Button type="submit" variant={kind === "delete" ? "destructive" : "default"}
            className={kind === "delete" ? "destructive-action" : undefined} disabled={saving || (needsReason && !details)}>
            {saving ? "Procesando..." : "Confirmar"}
          </Button>
        </AlertDialogFooter>
      </form>
    </AlertDialogContent>
  </AlertDialog>;
}
