import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import Header from "../../components/Header";
import VerificationResend from "../../components/VerificationResend";
import { Button } from "../../components/ui/button";
import { FieldError } from "../../components/ui/field-error";
import { InputField } from "../../components/ui/input-field";
import { Skeleton, SkeletonStatus } from "../../components/ui/skeleton";
import { SuccessNotice } from "../../components/ui/success-notice";
import { useAuth } from "../../hooks/use-auth";
import { consumePostVerificationReturn } from "../../lib/auth-flow";
import { ApiError } from "../../services/api";
import type { VerifyEmailResponse } from "../../types/user";

type VerificationState =
  | { status: "confirm" }
  | { status: "loading" }
  | { status: "success"; response: VerifyEmailResponse }
  | { status: "invalid" | "expired"; message?: string };

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token");

  return (
    <div className="min-h-screen bg-background">
      <Header page="/post" />
      <main className="page-content">
        <EmailVerification key={token} token={token} changingEmail={params.get("cambio") === "correo"} />
      </main>
    </div>
  );
}

function EmailVerification({ token, changingEmail }: { token: string | null; changingEmail: boolean }) {
  const { verifyEmail, openAuthDialog, refreshUser } = useAuth();
  const navigate = useNavigate();
  const { pathname, state: historyState } = useLocation();
  const confirmation: VerifyEmailResponse | undefined = !token ? historyState?.emailVerification : undefined;
  const used = useRef(false);
  const confirmationTitle = useRef<HTMLHeadingElement>(null);
  const [state, setState] = useState<VerificationState>({ status: token ? (changingEmail ? "confirm" : "loading") : "invalid" });
  const [email, setEmail] = useState("");

  const verify = useCallback(() => {
    if (!token || used.current) return;
    used.current = true;
    setState({ status: "loading" });
    void verifyEmail(token).then((response) => {
      if (response.emailChanged) void refreshUser();
      setState({ status: "success", response });
    }, (error) => {
      setState({
        status: error instanceof ApiError && error.code === "EXPIRED_VERIFICATION_TOKEN" ? "expired" : "invalid",
        message: changingEmail && error instanceof ApiError ? error.message : undefined,
      });
    });
  }, [changingEmail, refreshUser, token, verifyEmail]);

  useEffect(() => {
    if (!changingEmail) verify();
  }, [changingEmail, verify]);

  useEffect(() => {
    if (confirmation) confirmationTitle.current?.focus();
  }, [confirmation]);

  if (state.status === "success") {
    return <Navigate to={pathname} replace state={{ emailVerification: state.response }} />;
  }

  if (confirmation) {
    function continueToLogin() {
      if (confirmation?.emailChanged) {
        openAuthDialog("login");
        return;
      }
      navigate(consumePostVerificationReturn(), { replace: true, state: { openLogin: true } });
    }

    return (
      <section className="max-w-md space-y-4">
        <h1 ref={confirmationTitle} tabIndex={-1} className="text-2xl font-bold">Verificación de correo</h1>
        <SuccessNotice>{confirmation.message}</SuccessNotice>
        <Button type="button" onClick={continueToLogin}>Iniciar sesión</Button>
      </section>
    );
  }

  if (state.status === "loading") {
    return (
      <SkeletonStatus label="Verificando tu correo..." className="max-w-md space-y-4">
        <Skeleton className="h-7 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-2/3" />
      </SkeletonStatus>
    );
  }

  if (state.status === "confirm") {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-bold">Confirmá tu nuevo correo electrónico</h1>
        <Button type="button" onClick={verify}>Confirmar cambio de correo</Button>
      </section>
    );
  }

  const expired = state.status === "expired";
  const title = expired ? "El enlace de verificación venció." : "El enlace de verificación no es válido.";
  return (
    <section className="max-w-md space-y-4">
      <h1 className="text-2xl font-bold">{title}</h1>
      {changingEmail ? (
        <>
          <FieldError variant="banner">{state.message}</FieldError>
          <Button asChild variant="outline"><Link to="/profile#datos-personales">Volver a mi perfil</Link></Button>
        </>
      ) : expired ? (
        <>
          <InputField
            id="verification-email"
            label="Correo electrónico"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <VerificationResend key={email.trim().toLowerCase()} email={email} />
        </>
      ) : (
        <Button asChild variant="outline"><Link to="/">Volver al inicio</Link></Button>
      )}
    </section>
  );
}
