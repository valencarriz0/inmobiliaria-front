import { House, LockKeyhole, Pencil, type LucideIcon } from "lucide-react";
import * as Tabs from "@radix-ui/react-tabs";
import { useCallback, useEffect, useId, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import HeaderUser from "../../components/HeaderUser";
import BotonVolver from "../../components/BotonVolver";
import PublisherApplicationRejectionCard from "../../components/PublisherApplicationRejectionCard";
import UserForm from "../../components/UserForm";
import { useAuth } from "../../hooks/use-auth";
import { profileInput } from "../../lib/user-form";
import { roleHome } from "../../lib/auth-navigation";
import { publisherApplicationStatusLabels } from "../../lib/publisher-application";
import { ApiError } from "../../services/api";
import { getMyPublisherApplication } from "../../services/publisherApplicationService";
import type { PublisherApplication } from "../../types/publisher-application";
import type { ChangePasswordInput, UserFormValues } from "../../types/user";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "../../components/ui/card";
import { FieldError } from "../../components/ui/field-error";
import { InputField } from "../../components/ui/input-field";
import { Skeleton, SkeletonStatus } from "../../components/ui/skeleton";
import { ProfileEmailCard, ProfilePublisherCard, ProfilePublishingAccess } from "./ProfileDataCards";
import "../Publisher/HomePublisher.css";

const roleLabels = { interested: "Interesado", publisher: "Publicador", admin: "Administrador" } as const;
const emptyPasswords: ChangePasswordInput = { currentPassword: "", newPassword: "", newPasswordConfirm: "" };
const passwordFields = [
  ["currentPassword", "Contraseña actual", "current-password"],
  ["newPassword", "Nueva contraseña", "new-password"],
  ["newPasswordConfirm", "Repetir nueva contraseña", "new-password"],
] as const;

function ProfileCardHeading({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <CardHeader className="flex items-center gap-3 px-4 sm:px-5">
      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
        <Icon className="size-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <h2 className="text-base font-semibold">{title}</h2>
        <CardDescription className="text-foreground/70">{description}</CardDescription>
      </div>
    </CardHeader>
  );
}

function ProfileSecurityCard() {
  const { changePassword, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [passwords, setPasswords] = useState(emptyPasswords);
  const [hasError, setHasError] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const passwordErrorId = useId();

  function toggleForm() {
    if (open) {
      setPasswords(emptyPasswords);
      setHasError(false);
    }
    setOpen(!open);
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changingPassword) return;
    const form = event.currentTarget;
    if (!form.checkValidity()) {
      setHasError(true);
      form.querySelector<HTMLInputElement>("input:invalid")?.focus();
      return;
    }
    setChangingPassword(true);
    setHasError(false);
    try {
      await changePassword(passwords);
      logout();
      navigate("/", { replace: true, state: { passwordChanged: true } });
    } catch {
      setHasError(true);
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <Card id="seguridad" className="scroll-mt-64 gap-4 py-4 shadow-none sm:py-5">
      <ProfileCardHeading icon={LockKeyhole} title="Contraseña" description="Cambiá la contraseña de tu cuenta." />
      <CardContent className="px-4 sm:px-5">
        <Button type="button" variant="outline" aria-expanded={open} aria-controls="formulario-contrasena" onClick={toggleForm} disabled={changingPassword}>
          {open ? "Ocultar formulario" : "Cambiar contraseña"}
        </Button>
        <div id="formulario-contrasena" hidden={!open}>
          {open && (
            <form noValidate className="mt-4 max-w-md space-y-4 border-t pt-4" aria-describedby={hasError ? passwordErrorId : undefined} onSubmit={savePassword}>
              {passwordFields.map(([name, label, autoComplete]) => (
                <InputField
                  key={name}
                  id={name}
                  name={name}
                  label={label}
                  type="password"
                  autoComplete={autoComplete}
                  required
                  value={passwords[name]}
                  disabled={changingPassword}
                  onChange={(event) => setPasswords({ ...passwords, [name]: event.target.value })}
                />
              ))}
              <FieldError id={passwordErrorId} variant="banner">{hasError && "Datos inválidos, revise las credenciales."}</FieldError>
              <Button type="submit" disabled={changingPassword}>{changingPassword ? "Actualizando..." : "Cambiar contraseña"}</Button>
            </form>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

export default function Profile() {
  const { user, updateProfile, refreshUser } = useAuth();
  const { hash, search, state } = useLocation();
  const navigate = useNavigate();
  const activeTab = hash === "#seguridad" ? "seguridad" : "datos-personales";
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [serverErrors, setServerErrors] = useState<Partial<Record<keyof UserFormValues, string>>>({});
  const [application, setApplication] = useState<PublisherApplication | null>(null);
  const [isLoadingApplication, setIsLoadingApplication] = useState(false);
  const [applicationError, setApplicationError] = useState("");
  const loadApplication = useCallback(async () => {
    if (user?.role !== "interested") return;
    setIsLoadingApplication(true);
    setApplicationError("");
    try {
      const response = await getMyPublisherApplication();
      setApplication(response.application);
      if (response.application?.status === "approved") await refreshUser();
    } catch (error) {
      setApplicationError(error instanceof ApiError ? error.message : "No se pudo consultar el estado de tu solicitud.");
    } finally {
      setIsLoadingApplication(false);
    }
  }, [refreshUser, user?.role]);

  useEffect(() => { void loadApplication(); }, [loadApplication]);

  if (!user) return null;

  const initials = [user.firstName, user.lastName].map((name) => name.trim().charAt(0)).join("").toLocaleUpperCase("es-AR");
  const details = [
    ["Nombre", user.firstName],
    ["Apellido", user.lastName],
    ["WhatsApp / teléfono", user.phone || "No informado"],
  ];

  async function saveProfile(values: UserFormValues) {
    setIsSaving(true);
    setFormError("");
    setServerErrors({});
    try {
      await updateProfile(profileInput(values));
      setEditing(false);
      setSaved(true);
      return true;
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : "No se pudo actualizar el perfil. Intentá nuevamente.");
      if (error instanceof ApiError && error.details) setServerErrors(error.details as Partial<Record<keyof UserFormValues, string>>);
      return false;
    } finally {
      setIsSaving(false);
    }
  }
  const publisherApplicationCard = (user.role === "interested" || application?.status === "approved") && (
    !isLoadingApplication && !applicationError && application?.status === "rejected" ? (
      <PublisherApplicationRejectionCard
        reason={application.rejectionReason}
        action={<Button asChild><Link to="/become-publisher">Volver a solicitar</Link></Button>}
      />
    ) : (
      <Card className="gap-4 py-4 shadow-none sm:py-5">
        <ProfileCardHeading icon={House} title="Publicar propiedades" description="Solicitá la habilitación para publicar desde esta cuenta." />
        <CardContent className="space-y-3 px-4 text-sm sm:px-5">
          {isLoadingApplication ? <SkeletonStatus label="Consultando el estado de tu solicitud..."><Skeleton className="h-10 w-44" /></SkeletonStatus> : applicationError ? <><p role="alert">{applicationError}</p><Button variant="outline" onClick={() => void loadApplication()}>Reintentar</Button></> : !application ? <Button asChild><Link to="/become-publisher">Quiero publicar propiedades</Link></Button> : <>
            <p className="flex flex-wrap items-center gap-2 font-medium">
              Estado: <span className={`publisher-status is-${application.status}`}>{publisherApplicationStatusLabels[application.status]}</span>
            </p>
            {application.status === "pending" && <p className="text-muted-foreground">Tu solicitud está pendiente de revisión.</p>}
            {application.status === "approved" && <><p className="text-muted-foreground">Tu solicitud fue aprobada. Actualizamos tu sesión para habilitar las herramientas de publicador.</p><Button asChild><Link to="/dashboard">Ir al panel de publicador</Link></Button></>}
            {application.status === "revoked" && <Button asChild><Link to="/become-publisher">Volver a solicitar</Link></Button>}
          </>}
        </CardContent>
      </Card>
    )
  );

  return (
    <div className="min-h-screen bg-background">
      <HeaderUser />
      <div className="mx-auto max-w-4xl pt-2 sm:pt-4">
        <BotonVolver fallbackTo={roleHome(user.role)} />
        <main className="page-content">
          <h1 className="text-2xl font-semibold tracking-tight">Mi perfil</h1>
          <Tabs.Root
            value={activeTab}
            onValueChange={(value) => navigate({ search, hash: `#${value}` }, { replace: true, state })}
          >
            <Tabs.List className="publisher-tabs" aria-label="Secciones de mi perfil">
              <Tabs.Trigger className="publisher-tab" value="datos-personales">Datos personales</Tabs.Trigger>
              <Tabs.Trigger className="publisher-tab" value="seguridad">Seguridad</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content className="publisher-tabpanel space-y-4" value="datos-personales" forceMount hidden={activeTab !== "datos-personales"}>
              <Card id="datos-personales" className="scroll-mt-64 gap-4 py-4 shadow-none sm:py-5">
                <CardHeader className="flex flex-wrap items-center gap-3 px-4 sm:px-5">
                  <div className="flex min-w-0 flex-[1_1_11rem] items-center gap-3">
                    <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground">{initials}</span>
                    <div className="min-w-0 space-y-1">
                      <p className="text-base leading-tight font-semibold wrap-anywhere sm:text-lg">{user.firstName} {user.lastName}</p>
                      <p className="text-sm text-foreground/70 wrap-anywhere">{user.email}</p>
                      <Badge variant="outline" className="border-transparent bg-muted text-foreground dark:border-border">{roleLabels[user.role]}</Badge>
                    </div>
                  </div>
                  {!editing && (
                    <Button type="button" variant="outline" size="sm" onClick={() => { setSaved(false); setEditing(true); }}>
                      <Pencil aria-hidden="true" /> Editar perfil
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="px-4 sm:px-5">
                  <div className="space-y-4 border-t pt-4">
                    {editing ? (
                      <div className="max-w-lg">
                        <UserForm key={user.updatedAt} role={user.role} initialUser={user} emailField="hidden" submitLabel="Guardar cambios"
                          onCancel={() => { setEditing(false); setFormError(""); setServerErrors({}); }} onSubmit={saveProfile}
                          isSubmitting={isSaving} formError={formError} serverErrors={serverErrors} />
                      </div>
                    ) : (
                      <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3 sm:gap-x-6">
                        {details.map(([label, value]) => (
                          <div key={label} className="min-w-0 last:col-span-2 sm:last:col-span-1">
                            <dt className="text-xs text-foreground/70">{label}</dt>
                            <dd className="mt-0.5 font-medium wrap-anywhere">{value}</dd>
                          </div>
                        ))}
                      </dl>
                    )}
                    {saved && <p role="status" className="text-sm text-foreground">Perfil actualizado correctamente.</p>}
                  </div>
                </CardContent>
              </Card>
              <ProfileEmailCard key={user.email} />
              {user.role === "publisher" && <ProfilePublisherCard key={user.id} />}
              <ProfilePublishingAccess key={user.id} isPublisher={user.role === "publisher"} />
              {publisherApplicationCard}
            </Tabs.Content>
            <Tabs.Content className="publisher-tabpanel" value="seguridad" forceMount hidden={activeTab !== "seguridad"}>
              <ProfileSecurityCard />
            </Tabs.Content>
          </Tabs.Root>
        </main>
      </div>
    </div>
  );
}
