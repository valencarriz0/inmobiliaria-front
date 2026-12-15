import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Clock3, FileText, RefreshCw } from "lucide-react";
import ActivityCard from "../../components/ActivityCard";
import PublisherApplicationRejectionCard from "../../components/PublisherApplicationRejectionCard";
import UserForm from "../../components/UserForm";
import VerificationResend from "../../components/VerificationResend";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardHeader } from "../../components/ui/card";
import { FieldError } from "../../components/ui/field-error";
import { FormSkeleton } from "../../components/LoadingSkeletons";
import { useAuth } from "../../hooks/use-auth";
import { recordAuthEmailRequest } from "../../lib/auth-flow";
import { formatDate } from "../../lib/formatters";
import { canReapplyPublisherApplication, publisherApplicationStatusLabels } from "../../lib/publisher-application";
import { publicPublisherApplicationInput, publisherApplicationInput } from "../../lib/user-form";
import { ApiError } from "../../services/api";
import { createPublisherApplication, getMyPublisherApplication } from "../../services/publisherApplicationService";
import type { PublisherApplication } from "../../types/publisher-application";
import type { UserFormValues } from "../../types/user";
import "./HomePublisher.css";

function messageFrom(error: unknown) {
  return error instanceof ApiError ? error.message : "No se pudo completar la solicitud. Intentá nuevamente.";
}

export default function PublisherRegistration({ mode }: { mode: "visitor" | "interested" }) {
  const navigate = useNavigate();
  const { user, refreshUser, registerPublicPublisherApplication } = useAuth();
  const [application, setApplication] = useState<PublisherApplication | null>(null);
  const [isLoadingApplication, setIsLoadingApplication] = useState(mode === "interested");
  const [applicationError, setApplicationError] = useState("");
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState("");
  const upgrade = mode === "interested";

  const showApplication = useCallback(async (next: PublisherApplication | null) => {
    setApplication(next);
    if (next?.status === "approved") {
      const refreshedUser = await refreshUser();
      if (refreshedUser?.role === "publisher") navigate("/dashboard", { replace: true });
    }
  }, [navigate, refreshUser]);

  const loadApplication = useCallback(async () => {
    if (!upgrade || !user) return;
    setIsLoadingApplication(true);
    setApplicationError("");
    try {
      const { application } = await getMyPublisherApplication();
      await showApplication(application);
    } catch (error) {
      setApplicationError(messageFrom(error));
    } finally {
      setIsLoadingApplication(false);
    }
  }, [showApplication, upgrade, user]);

  useEffect(() => { void loadApplication(); }, [loadApplication]);

  async function submitPublic(values: UserFormValues) {
    setIsSubmitting(true);
    setFormError("");
    try {
      const input = publicPublisherApplicationInput(values);
      await registerPublicPublisherApplication(input);
      recordAuthEmailRequest("verification", input.email);
      setVerificationEmail(input.email);
      return true;
    } catch (error) {
      setFormError(messageFrom(error));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function submitAuthenticated(values: UserFormValues) {
    setIsSubmitting(true);
    setFormError("");
    try {
      const response = await createPublisherApplication(publisherApplicationInput(values));
      setApplication(response.application);
      return true;
    } catch (error) {
      setFormError(messageFrom(error));
      if (error instanceof ApiError && error.status === 409) {
        const latest = (await getMyPublisherApplication().catch(() => null))?.application;
        if (latest && !canReapplyPublisherApplication(latest.status)) await showApplication(latest);
      }
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  const isPending = application?.status === "pending";
  const showForm = !isLoadingApplication && !applicationError && !application && !verificationEmail;

  return (
    <section className="min-w-0 space-y-5" aria-label="Solicitud de publicador">
      {isLoadingApplication && !isPending && <FormSkeleton label="Consultando el estado de tu solicitud..." />}
      {applicationError && !isPending && <div className="space-y-3"><p role="alert">{applicationError}</p><Button variant="outline" onClick={() => void loadApplication()}>Reintentar</Button></div>}
      {application?.status === "pending" && (
        <ActivityCard
          icon={<Clock3 size={20} />}
          title="Solicitud de publicador"
          status={<span className="publisher-status is-pending">{publisherApplicationStatusLabels.pending}</span>}
          actions={(
            <>
              <Button type="button" onClick={() => void loadApplication()} disabled={isLoadingApplication}>
                <RefreshCw aria-hidden="true" className={isLoadingApplication ? "motion-safe:animate-spin" : undefined} />
                {isLoadingApplication ? "Consultando..." : "Actualizar estado"}
              </Button>
              {application.createdAt && (
                <p className="text-xs text-foreground/70">
                  Enviada el <time dateTime={application.createdAt}>{formatDate(application.createdAt)}</time>
                </p>
              )}
            </>
          )}
        >
          <p className="mt-3 ml-[3.25rem] text-sm text-foreground/70">
            Recibimos tu solicitud. Te vamos a avisar en Notificaciones cuando se resuelva.
          </p>
          <FieldError variant="banner" className="mt-3">{applicationError}</FieldError>
        </ActivityCard>
      )}
      {application?.status === "rejected" && (
        <PublisherApplicationRejectionCard
          reason={application.rejectionReason}
          action={<Button type="button" onClick={() => { setApplication(null); setFormError(""); }}>Volver a solicitar</Button>}
        />
      )}
      {application?.status === "revoked" && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Permiso de publicación retirado</h2>
          <Button type="button" onClick={() => { setApplication(null); setFormError(""); }}>Volver a solicitar</Button>
        </section>
      )}
      {application?.status === "approved" && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Solicitud {publisherApplicationStatusLabels.approved}</h2>
          <p>Tu solicitud fue aprobada. Actualizá tu sesión para acceder a las funciones de publicador.</p>
          <Button onClick={() => void loadApplication()}>Actualizar estado</Button>
        </section>
      )}
      {verificationEmail ? (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">Solicitud enviada</h2>
          <p className="text-sm text-muted-foreground">Verificá tu correo antes de iniciar sesión.</p>
          <VerificationResend email={verificationEmail} initiallySent />
          <div className="flex flex-wrap gap-2">
            <Button asChild><Link to="/" state={{ openLogin: true }}>Iniciar sesión</Link></Button>
            <Button asChild variant="outline"><Link to="/">Ir al inicio</Link></Button>
          </div>
        </section>
      ) : showForm && (
        <Card className="gap-5 py-5 sm:py-6">
          <CardHeader className="flex items-start gap-3 px-4 sm:px-6">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
              <FileText className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h1 className="font-grotesk text-xl leading-tight font-semibold sm:text-2xl">Alta de publicador</h1>
              <p className="mt-1 text-sm text-foreground/70">Completá estos datos para solicitar la habilitación como publicador.</p>
              {upgrade && user && (
                <p className="mt-2 text-sm text-foreground/70 wrap-anywhere">
                  {user.firstName} {user.lastName} <span aria-hidden="true">·</span> {user.email}
                </p>
              )}
            </div>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <UserForm role="publisher" publisherFields initialUser={user ?? undefined}
              withPassword={!upgrade} emailField={upgrade ? "hidden" : "editable"} submitLabel="Enviar solicitud"
              onCancel={() => navigate(upgrade ? "/profile" : "/")}
              onSubmit={upgrade ? submitAuthenticated : submitPublic} isSubmitting={isSubmitting} formError={formError} />
          </CardContent>
        </Card>
      )}
    </section>
  );
}
