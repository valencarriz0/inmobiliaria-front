import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Header from "../../components/Header";
import { LoginButton } from "../../components/Modals/AuthModals";
import { Button } from "../../components/ui/button";
import { useAuth } from "../../hooks/use-auth";
import { ApiError } from "../../services/api";
import { resendVerification } from "../../services/authService";
import { consumePostVerificationReturn } from "../../lib/auth-flow";
import { Skeleton, SkeletonStatus } from "../../components/ui/skeleton";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const changingEmail = params.get("cambio") === "correo";
  const { verifyEmail, openAuthDialog, refreshUser } = useAuth();
  const navigate = useNavigate();
  const used = useRef(false);
  const [state, setState] = useState<"confirm" | "loading" | "success" | "invalid" | "expired">(changingEmail && token ? "confirm" : "loading");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const verify = useCallback(() => {
    if (!token) { setState("invalid"); return; }
    if (used.current) return;
    used.current = true;
    setState("loading");
    void verifyEmail(token).then((response) => {
      if (response?.emailChanged) {
        void refreshUser();
        setMessage(response.message);
        setState("success");
        return;
      }
      navigate(consumePostVerificationReturn(), { replace: true, state: { openLogin: true } });
    }, (error) => {
      setMessage(changingEmail && error instanceof ApiError ? error.message : "");
      setState(error instanceof ApiError && error.code === "EXPIRED_VERIFICATION_TOKEN" ? "expired" : "invalid");
    });
  }, [changingEmail, navigate, refreshUser, token, verifyEmail]);
  useEffect(() => { if (!changingEmail || !token) verify(); }, [changingEmail, token, verify]);
  const resend = async () => { try { setMessage((await resendVerification(email.trim())).message); } catch { setMessage("No se pudo reenviar el correo. Intentá nuevamente."); } };
  const title = state === "success" ? message : state === "confirm" ? "Confirmá tu nuevo correo electrónico"
    : state === "expired" ? "El enlace de verificación venció." : "El enlace de verificación no es válido.";

  return (
    <div className="min-h-screen bg-background">
      <Header page="/post" />
      <main className="page-content space-y-4">
        {state === "loading" ? (
          <SkeletonStatus label="Verificando tu correo..." className="max-w-md space-y-4">
            <Skeleton className="h-7 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-2/3" />
          </SkeletonStatus>
        ) : (
          <>
            <h1 className="text-2xl font-bold">{title}</h1>
            {state === "confirm" ? <Button onClick={verify}>Confirmar cambio de correo</Button>
              : state === "success" ? <LoginButton onClick={() => openAuthDialog("login")} />
              : changingEmail ? <>
                {message && <p role="alert">{message}</p>}
                <Button asChild variant="outline"><Link to="/profile#datos-personales">Volver a mi perfil</Link></Button>
              </> : state === "expired" ? (
              <div className="max-w-md space-y-4">
                <input className="w-full rounded-md border p-2" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Correo electrónico" aria-label="Correo electrónico" />
                <Button onClick={() => void resend()}>Reenviar correo</Button>
                {message && <p role="status">{message}</p>}
              </div>
            ) : (
              <Button asChild variant="outline"><Link to="/">Volver al inicio</Link></Button>
            )}
          </>
        )}
      </main>
    </div>
  );
}
