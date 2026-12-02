import { useEffect, useState, type FormEvent } from "react";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader } from "../../components/ui/card";
import { FieldError } from "../../components/ui/field-error";
import { InputField } from "../../components/ui/input-field";
import { Skeleton, SkeletonStatus } from "../../components/ui/skeleton";
import { validateTaxId } from "../../lib/user-form";
import { ApiError } from "../../services/api";
import { requestEmailChange } from "../../services/authService";
import { getMyPublisherProfile, updateMyPublisherProfile } from "../../services/userService";
import type { PublisherProfile } from "../../types/user";

const formError = (error: unknown) => error instanceof ApiError ? error.message : "No se pudieron guardar los cambios. Intentá nuevamente.";

export function ProfileEmailCard() {
  const [editing, setEditing] = useState(false);
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  function closeForm() {
    setEmail("");
    setCurrentPassword("");
    setError("");
    setEditing(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await requestEmailChange({ email: email.trim(), currentPassword });
      setMessage(response.message);
      closeForm();
    } catch (error) {
      setError(formError(error));
    } finally {
      setSaving(false);
    }
  }

  return <Card className="gap-4 py-4 shadow-none sm:py-5">
    <CardHeader className="px-4 sm:px-5">
      <h2 className="text-base font-semibold">Correo electrónico</h2>
    </CardHeader>
    <CardContent className="space-y-3 px-4 sm:px-5">
      {editing ? <form className="max-w-md space-y-4" onSubmit={(event) => void submit(event)}>
        <p className="text-sm text-muted-foreground">Vas a seguir usando tu correo actual hasta que confirmes el nuevo.</p>
        <InputField id="new-profile-email" name="email" label="Nuevo correo electrónico" type="email" autoComplete="email" required
          value={email} disabled={saving} onChange={(event) => setEmail(event.target.value)} />
        <InputField id="email-current-password" name="currentPassword" label="Contraseña actual" type="password" autoComplete="current-password" required
          value={currentPassword} disabled={saving} onChange={(event) => setCurrentPassword(event.target.value)} />
        <FieldError>{error}</FieldError>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={saving}>{saving ? "Enviando..." : "Enviar enlace de confirmación"}</Button>
          <Button type="button" variant="outline" disabled={saving} onClick={closeForm}>Cancelar</Button>
        </div>
      </form> : <Button type="button" variant="outline" onClick={() => { setMessage(""); setEditing(true); }}>Cambiar correo</Button>}
      {message && <p role="status" className="text-sm">{message}</p>}
    </CardContent>
  </Card>;
}

export function ProfilePublisherCard() {
  const [profile, setProfile] = useState<PublisherProfile>();
  const [retry, setRetry] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [editing, setEditing] = useState(false);
  const [taxId, setTaxId] = useState("");
  const [agencyName, setAgencyName] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const isAgency = profile?.publisherType === "agency";

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void getMyPublisherProfile(signal).then(
      ({ publisherProfile }) => { if (!signal.aborted) setProfile(publisherProfile); },
      () => { if (!signal.aborted) setLoadError("No se pudieron consultar los datos de publicador."); },
    );
    return () => controller.abort();
  }, [retry]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !profile) return;
    const validationError = validateTaxId(taxId);
    if (validationError) { setError(validationError); return; }
    const normalizedTaxId = taxId.trim().replaceAll("-", "");
    const normalizedAgencyName = agencyName.trim();
    const changes = {
      ...(normalizedTaxId !== profile.taxId && { taxId: normalizedTaxId }),
      ...(isAgency && normalizedAgencyName !== profile.agencyName && { agencyName: normalizedAgencyName }),
    };
    if (Object.keys(changes).length === 0) { setEditing(false); return; }
    setSaving(true);
    setError("");
    try {
      const { publisherProfile } = await updateMyPublisherProfile(changes);
      setProfile(publisherProfile);
      setEditing(false);
      setSaved(true);
    } catch (error) {
      setError(formError(error));
    } finally {
      setSaving(false);
    }
  }

  return <Card className="gap-4 py-4 shadow-none sm:py-5">
    <CardHeader className="px-4 sm:px-5"><h2 className="text-base font-semibold">Datos de publicador</h2></CardHeader>
    <CardContent className="space-y-3 px-4 sm:px-5">
      {!profile ? loadError ? <>
        <p className="text-sm text-destructive" role="alert">{loadError}</p>
        <Button variant="outline" size="sm" onClick={() => { setLoadError(""); setRetry((value) => value + 1); }}>Reintentar</Button>
      </> : <SkeletonStatus label="Cargando datos de publicador..."><Skeleton className="h-10 w-44" /></SkeletonStatus>
        : editing ? <form className="max-w-md space-y-4" onSubmit={(event) => void submit(event)}>
          <InputField id="profile-tax-id" name="taxId" label="CUIT/CUIL" inputMode="numeric" maxLength={13} required
            value={taxId} disabled={saving} onChange={(event) => setTaxId(event.target.value)} />
          {isAgency && <InputField id="profile-agency-name" name="agencyName" label="Razón social" autoComplete="organization" required
            value={agencyName} disabled={saving} onChange={(event) => setAgencyName(event.target.value)} />}
          <FieldError>{error}</FieldError>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving}>{saving ? "Guardando..." : "Guardar datos de publicador"}</Button>
            <Button type="button" variant="outline" disabled={saving} onClick={() => setEditing(false)}>Cancelar</Button>
          </div>
        </form> : <>
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className="text-muted-foreground">Tipo de publicador</dt><dd>{isAgency ? "Inmobiliaria" : "Propietario particular"}</dd></div>
            <div><dt className="text-muted-foreground">CUIT/CUIL</dt><dd>{profile.taxId}</dd></div>
            {isAgency && <div><dt className="text-muted-foreground">Razón social</dt><dd className="wrap-anywhere">{profile.agencyName}</dd></div>}
          </dl>
          <Button type="button" variant="outline" onClick={() => {
            setTaxId(profile.taxId);
            setAgencyName(profile.agencyName ?? "");
            setSaved(false);
            setError("");
            setEditing(true);
          }}>Editar datos de publicador</Button>
        </>}
      {saved && <p role="status" className="text-sm">Datos de publicador actualizados.</p>}
    </CardContent>
  </Card>;
}
