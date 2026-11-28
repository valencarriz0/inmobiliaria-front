import { House, LockKeyhole, Pencil, type LucideIcon } from "lucide-react";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import HeaderUser from "../../components/HeaderUser";
import BotonVolver from "../../components/BotonVolver";
import UserForm from "../../components/UserForm";
import { useAuth } from "../../hooks/use-auth";
import { profileInput } from "../../lib/user-form";
import { roleHome } from "../../lib/auth-navigation";
import { canReapplyPublisherApplication, publisherApplicationStatusLabels } from "../../lib/publisher-application";
import { ApiError } from "../../services/api";
import { getMyPublisherApplication } from "../../services/publisherApplicationService";
import type { PublisherApplication } from "../../types/publisher-application";
import type { ChangePasswordInput, UserFormValues } from "../../types/user";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "../../components/ui/card";
import { InputField } from "../../components/ui/input-field";
import { Skeleton, SkeletonStatus } from "../../components/ui/skeleton";

const roleLabels = { interested: "Interesado", publisher: "Publicador", admin: "Administrador" } as const;
const statusLabels = { active: "Cuenta activa", disabled: "Cuenta deshabilitada" } as const;
const emptyPasswords: ChangePasswordInput = { currentPassword: "", newPassword: "", newPasswordConfirm: "" };
const passwordFields = [
  ["currentPassword", "Contraseña actual", "current-password"],
  ["newPassword", "Nueva contraseña", "new-password"],
  ["newPasswordConfirm", "Repetir nueva contraseña", "new-password"],
] as const;

function ProfileCardHeading({ icon: Icon, title, description }: { icon: LucideIcon; title: string; description: string }) {
  return (
    <CardHeader className="flex items-start gap-3 px-5 sm:gap-4 sm:px-7">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground sm:size-14">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <div className="min-w-0 space-y-1">
        <h2 className="text-xl font-bold leading-tight">{title}</h2>
        <CardDescription className="text-foreground/70 sm:text-base">{description}</CardDescription>
      </div>
    </CardHeader>
  );
}

function ProfileSecurityCard() {
  const { changePassword, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [passwords, setPasswords] = useState(emptyPasswords);
  const [error, setError] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  function toggleForm() {
    if (open) {
      setPasswords(emptyPasswords);
      setError("");
    }
    setOpen(!open);
  }

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (changingPassword) return;
    setChangingPassword(true);
    setError("");
    try {
      await changePassword(passwords);
      logout();
      navigate("/", { replace: true, state: { passwordChanged: true } });
    } catch (error) {
      setError(error instanceof ApiError ? error.message : "No se pudo actualizar la contraseña. Intentá nuevamente.");
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <Card id="seguridad" className="scroll-mt-40 gap-5 rounded-2xl py-5 sm:gap-6 sm:py-8">
      <ProfileCardHeading icon={LockKeyhole} title="Seguridad" description="Cambiá la contraseña de tu cuenta." />
      <CardContent className="px-5 sm:px-7">
        <Button type="button" variant="outline" aria-expanded={open} aria-controls="formulario-contrasena" onClick={toggleForm} disabled={changingPassword}>
          {open ? "Ocultar formulario" : "Cambiar contraseña"}
        </Button>
        <div id="formulario-contrasena" hidden={!open}>
          {open && (
            <form className="mt-5 space-y-4 border-t pt-5" onSubmit={savePassword}>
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
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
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
  const active = user.accountStatus === "active";
  const details = [
    ["Nombre", user.firstName],
    ["Apellido", user.lastName],
    ["Correo electrónico", user.email],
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
  const publisherApplicationCard = (user.role === "interested" || application?.status === "approved") && <Card className="gap-5 rounded-2xl py-5 sm:gap-6 sm:py-8">
    <ProfileCardHeading icon={House} title="Publicar propiedades" description="Solicitá la habilitación para publicar desde esta cuenta." />
    <CardContent className="space-y-3 px-5 sm:px-7">
      {isLoadingApplication ? <SkeletonStatus label="Consultando el estado de tu solicitud..."><Skeleton className="h-10 w-44" /></SkeletonStatus> : applicationError ? <><p role="alert">{applicationError}</p><Button variant="outline" onClick={() => void loadApplication()}>Reintentar</Button></> : !application ? <Button asChild><Link to="/become-publisher">Quiero publicar propiedades</Link></Button> : <>
        <p className="font-medium">Estado: {publisherApplicationStatusLabels[application.status]}</p>
        {application.status === "pending" && <p className="text-muted-foreground">Tu solicitud está pendiente de revisión.</p>}
        {application.status === "rejected" && <>
          <p className="text-muted-foreground">Tu solicitud fue rechazada.</p>
          {application.rejectionReason && <p className="text-sm text-muted-foreground">Motivo: {application.rejectionReason}</p>}
          {canReapplyPublisherApplication(application.status) && <Button asChild><Link to="/become-publisher">Volver a solicitar</Link></Button>}
        </>}
        {application.status === "approved" && <><p className="text-muted-foreground">Tu solicitud fue aprobada. Actualizamos tu sesión para habilitar las herramientas de publicador.</p><Button asChild><Link to="/dashboard">Ir al panel de publicador</Link></Button></>}
      </>}
    </CardContent>
  </Card>;

  return (
    <div className="min-h-screen bg-background">
      <HeaderUser />
      <div className="mx-auto max-w-[78rem] pt-4 sm:pt-8">
        <BotonVolver fallbackTo={roleHome(user.role)} />
        <main className="page-content">
          <h1 className="mb-6 text-3xl font-bold sm:mb-8 sm:text-4xl">Mi perfil</h1>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Card id="datos-personales" className="min-w-0 scroll-mt-40 gap-6 rounded-2xl py-5 sm:gap-8 sm:py-7">
              <CardHeader className="flex flex-wrap items-center gap-4 px-5 sm:px-7">
                <div className="flex min-w-0 flex-[1_1_16rem] items-center gap-3 sm:gap-5">
                  <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full bg-accent text-xl font-semibold text-accent-foreground sm:size-[5.5rem] sm:text-3xl">{initials}</span>
                  <div className="min-w-0 space-y-2">
                    <p className="text-xl leading-tight font-bold wrap-anywhere sm:text-[1.75rem]">{user.firstName} {user.lastName}</p>
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="outline" className="rounded-lg border-transparent bg-muted px-2.5 py-1 text-foreground dark:border-border">{roleLabels[user.role]}</Badge>
                      <Badge variant="outline" className={active ? "rounded-lg border-transparent bg-accent px-2.5 py-1 text-accent-foreground" : "rounded-lg px-2.5 py-1"}>
                        {active && <span aria-hidden="true" className="size-2 rounded-full bg-green-600" />}
                        {statusLabels[user.accountStatus]}
                      </Badge>
                    </div>
                  </div>
                </div>
                {!editing && (
                  <Button type="button" variant="outline" onClick={() => { setSaved(false); setEditing(true); }}>
                    <Pencil aria-hidden="true" /> Editar perfil
                  </Button>
                )}
              </CardHeader>
              <CardContent className="px-5 sm:px-7">
                <div className="space-y-6 border-t pt-6 sm:space-y-7 sm:pt-7">
                  <h2 className="text-xl font-bold sm:text-2xl">Datos personales</h2>
                  {editing ? (
                    <UserForm key={user.updatedAt} role={user.role} initialUser={user} readOnlyEmail submitLabel="Guardar cambios"
                      onCancel={() => { setEditing(false); setFormError(""); setServerErrors({}); }} onSubmit={saveProfile}
                      isSubmitting={isSaving} formError={formError} serverErrors={serverErrors} />
                  ) : (
                    <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:gap-y-8">
                      {details.map(([label, value], index) => (
                        <div key={label} className={index < 2 ? "min-w-0" : "col-span-2 min-w-0 min-[480px]:col-span-1"}>
                          <dt className="text-sm text-foreground/70">{label}</dt>
                          <dd className="mt-1 font-medium wrap-anywhere sm:text-lg">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {saved && <p role="status" className="text-sm text-foreground">Perfil actualizado correctamente.</p>}
                </div>
              </CardContent>
            </Card>
            <div className="grid min-w-0 content-start gap-5">
              <ProfileSecurityCard />
              {publisherApplicationCard}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
