import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { LockKeyhole } from "lucide-react";
import Header from "../../components/Header";
import { Button } from "../../components/ui/button";
import { Card, CardContent, CardDescription, CardHeader } from "../../components/ui/card";
import { FieldError } from "../../components/ui/field-error";
import { InputField } from "../../components/ui/input-field";
import { SuccessNotice } from "../../components/ui/success-notice";
import { useAuth } from "../../hooks/use-auth";
import { useFormValidation } from "../../hooks/use-form-validation";
import { validatePassword, validatePasswordConfirmation } from "../../lib/validation";
import { resetPassword } from "../../services/authService";
import { ApiError } from "../../services/api";

const invalidLinkMessage = "El enlace para restablecer la contraseña no es válido o ya fue utilizado.";

type ResetResult = {
  kind: "success" | "invalid-link" | "error";
  message: string;
};

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token");
  const { user, openAuthDialog } = useAuth();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [result, setResult] = useState<ResetResult>();
  const [sending, setSending] = useState(false);
  const validation = useFormValidation(() => ({
    password: validatePassword(password),
    passwordConfirm: validatePasswordConfirmation(confirm, password),
  }));
  const linkError = !token ? invalidLinkMessage : result?.kind === "invalid-link" ? result.message : undefined;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || sending || !validation.validateForm(event.currentTarget)) return;
    setSending(true);
    setResult(undefined);
    try {
      const response = await resetPassword({ token, password, passwordConfirm: confirm });
      setResult({ kind: "success", message: response.message });
      setPassword("");
      setConfirm("");
    } catch (error) {
      if (error instanceof ApiError && error.code === "EXPIRED_RESET_TOKEN") {
        setResult({ kind: "invalid-link", message: "El enlace para restablecer la contraseña venció." });
      } else if (error instanceof ApiError && error.code === "INVALID_RESET_TOKEN") {
        setResult({ kind: "invalid-link", message: invalidLinkMessage });
      } else {
        setResult({ kind: "error", message: "No se pudo restablecer la contraseña. Intentá nuevamente." });
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header page="/post" hidePublish />
      <main className="grid flex-1 place-items-center bg-muted/60 px-4 py-8 sm:px-6 sm:py-12">
        <Card className="w-full max-w-md py-6 sm:py-8">
          <CardHeader className="gap-2 px-5 text-center sm:px-8">
            <span className="mx-auto mb-1 grid size-11 place-items-center rounded-xl bg-accent text-accent-foreground">
              <LockKeyhole className="size-5" aria-hidden="true" />
            </span>
            <h1 className="font-grotesk text-2xl leading-tight font-semibold tracking-tight sm:text-[1.75rem]">
              Restablecer contraseña
            </h1>
            {!linkError && result?.kind !== "success" && (
              <CardDescription id="reset-password-hint" className="text-foreground/70">
                Elegí una nueva contraseña de al menos 6 caracteres.
              </CardDescription>
            )}
          </CardHeader>
          <CardContent className="space-y-4 px-5 sm:px-8">
            {result?.kind === "success" ? (
              <>
                <SuccessNotice>{result.message}</SuccessNotice>
                {!user && (
                  <Button asChild size="lg" className="w-full">
                    <Link to="/" replace state={{ openLogin: true }}>Iniciar sesión</Link>
                  </Button>
                )}
              </>
            ) : linkError ? (
              <>
                <FieldError variant="banner" className="mt-0">{linkError}</FieldError>
                {!user && (
                  <Button type="button" size="lg" className="w-full" onClick={() => openAuthDialog("forgot-password")}>
                    Solicitar un nuevo enlace
                  </Button>
                )}
              </>
            ) : (
              <form noValidate className="space-y-4" onSubmit={submit}>
                <InputField
                  {...validation.fieldProps("password")}
                  label="Nueva contraseña"
                  type="password"
                  autoComplete="new-password"
                  aria-describedby="reset-password-hint"
                  error={validation.errors.password}
                  errorId={validation.errorId("password")}
                  value={password}
                  disabled={sending}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
                <InputField
                  {...validation.fieldProps("passwordConfirm")}
                  label="Repetir nueva contraseña"
                  type="password"
                  autoComplete="new-password"
                  error={validation.errors.passwordConfirm}
                  errorId={validation.errorId("passwordConfirm")}
                  value={confirm}
                  disabled={sending}
                  onChange={(event) => setConfirm(event.target.value)}
                  required
                />
                <FieldError variant="banner">{result?.kind === "error" && result.message}</FieldError>
                <Button type="submit" size="lg" className="w-full" disabled={sending}>
                  {sending ? "Guardando..." : "Restablecer contraseña"}
                </Button>
              </form>
            )}
            <div className="text-center">
              <Button asChild variant="link" className="h-auto p-0">
                <Link to="/">Volver al catálogo</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
