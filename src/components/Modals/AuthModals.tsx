import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { Button } from "../ui/button";
import { FieldError } from "../ui/field-error";
import { InputField } from "../ui/input-field";
import { SuccessNotice } from "../ui/success-notice";
import UserForm from "../UserForm";
import { useFormValidation } from "../../hooks/use-form-validation";
import { useAuth } from "../../hooks/use-auth";
import { validateEmail } from "../../lib/validation";
import { registrationInput } from "../../lib/user-form";
import { roleHome } from "../../lib/auth-navigation";
import { ApiError, type ApiErrorDetails } from "../../services/api";
import { forgotPassword, resendVerification } from "../../services/authService";
import type { UserFormValues } from "../../types/user";
import { savePostVerificationReturn } from "../../lib/auth-flow";

const invalidCredentialsMessage = "El correo electrónico o la contraseña son incorrectos.";

function messageFrom(error: unknown) {
  return error instanceof ApiError ? error.message : "Ocurrió un error inesperado. Intentá nuevamente.";
}

function userFormErrors(details?: ApiErrorDetails) {
  if (!details) return {};
  const fields = new Set<keyof UserFormValues>(["firstName", "lastName", "email", "phone", "password", "passwordConfirm"]);
  return Object.fromEntries(Object.entries(details).filter(([field]) => fields.has(field as keyof UserFormValues))) as Partial<Record<keyof UserFormValues, string>>;
}

export function LoginButton({ variant = "default", onClick }: { variant?: "default" | "outline"; onClick: () => void }) {
  return (
    <Button
      size="sm"
      variant={variant}
      className={`px-2 text-xs sm:px-3 sm:text-sm ${variant === "outline" ? "hover:bg-muted hover:text-foreground" : ""}`}
      onClick={onClick}
    >
      Acceder
    </Button>
  );
}

export default function AuthModals({ triggerVariant = "default" }: { triggerVariant?: "default" | "outline" }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { login: authenticate, register, authDialog, setAuthDialog } = useAuth();
  const [passwordChanged, setPasswordChanged] = useState(false);
  useEffect(() => {
    if (location.state?.passwordChanged) {
      setPasswordChanged(true);
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
    if (location.state?.openLogin) {
      setAuthDialog("login");
      navigate(location.pathname + location.search, { replace: true, state: null });
    }
  }, [location, navigate, setAuthDialog]);
  const [loginValues, setLoginValues] = useState({ email: "", password: "" });
  const [notice, setNotice] = useState("");
  const [formError, setFormError] = useState("");
  const [serverErrors, setServerErrors] = useState<Partial<Record<keyof UserFormValues, string>>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pendingLogin = useRef<symbol | null>(null);
  const validation = useFormValidation(() => ({
    email: validateEmail(loginValues.email),
    password: !loginValues.password ? "La contraseña es obligatoria." : undefined,
  }));
  const forgotValidation = useFormValidation(() => ({ email: validateEmail(loginValues.email) }));
  const loginWarningId = useId();
  const loginWarning = formError || Object.values(validation.errors).join(" ");
  const showingRegistration = !passwordChanged && authDialog === "register";

  function loginFieldProps(field: keyof typeof loginValues) {
    return {
      ...validation.fieldProps(field),
      onBlur: undefined,
      "aria-describedby": validation.errors[field] ? loginWarningId : undefined,
    };
  }

  function changeDialog(next: typeof authDialog) {
    pendingLogin.current = null;
    setAuthDialog(next);
    setLoginValues({ email: "", password: "" });
    setNotice("");
    setFormError("");
    setServerErrors({});
    setIsSubmitting(false);
    validation.resetValidation();
    forgotValidation.resetValidation();
  }

  function updateLoginField(field: keyof typeof loginValues, value: string) {
    setLoginValues((previous) => ({ ...previous, [field]: value }));
    setFormError("");
  }

  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingLogin.current || !validation.validateForm(event.currentTarget)) return;
    const attempt = Symbol();
    pendingLogin.current = attempt;
    setIsSubmitting(true);
    setFormError("");
    try {
      const user = await authenticate({ email: loginValues.email.trim(), password: loginValues.password });
      changeDialog(null);
      navigate(roleHome(user.role));
    } catch (error) {
      if (pendingLogin.current !== attempt) return;
      if (error instanceof ApiError && error.status === 401) {
        setFormError(invalidCredentialsMessage);
      } else if (error instanceof ApiError && error.status === 400 && error.details?.password) {
        setFormError(loginValues.password.length < 6
          ? "La contraseña debe tener al menos 6 caracteres."
          : invalidCredentialsMessage);
      } else {
        setFormError(error instanceof ApiError && error.code === "EMAIL_NOT_VERIFIED" ? "Tu correo todavía no fue verificado." : messageFrom(error));
      }
    } finally {
      if (pendingLogin.current === attempt) {
        pendingLogin.current = null;
        setIsSubmitting(false);
      }
    }
  }

  async function submitRegister(values: UserFormValues) {
    setIsSubmitting(true);
    setFormError("");
    setServerErrors({});
    try {
      const response = await register(registrationInput(values));
      savePostVerificationReturn(location.pathname + location.search);
      setLoginValues((previous) => ({ ...previous, email: response.user.email }));
      setAuthDialog("verification");
      return true;
    } catch (error) {
      setFormError(messageFrom(error));
      if (error instanceof ApiError) setServerErrors(userFormErrors(error.details));
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function resend() {
    setIsSubmitting(true); setFormError("");
    try { setNotice((await resendVerification(loginValues.email.trim())).message); } catch (error) { setFormError(messageFrom(error)); } finally { setIsSubmitting(false); }
  }

  async function submitForgot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!forgotValidation.validateForm(event.currentTarget)) return;
    setIsSubmitting(true); setFormError(""); setNotice("");
    try { setNotice((await forgotPassword({ email: loginValues.email.trim() })).message); } catch (error) { setFormError(messageFrom(error)); } finally { setIsSubmitting(false); }
  }

  return (
    <>
      <LoginButton variant={triggerVariant} onClick={() => changeDialog("login")} />
      <Dialog open={passwordChanged || authDialog !== null} onOpenChange={(open) => { if (!open) { setPasswordChanged(false); changeDialog(null); } }}>
        <DialogContent className={showingRegistration
          ? "flex max-h-[calc(100dvh-1.5rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-lg"
          : "max-h-[90dvh] overflow-y-auto sm:max-w-md"}>
          {passwordChanged ? <><DialogHeader><DialogTitle>Contraseña modificada correctamente</DialogTitle><DialogDescription>Por seguridad, iniciá sesión nuevamente con tu nueva contraseña.</DialogDescription></DialogHeader><DialogFooter><Button onClick={() => { setPasswordChanged(false); changeDialog("login"); }}>Iniciar sesión</Button></DialogFooter></> : authDialog === "favorite" ? (
            <>
              <DialogHeader>
                <DialogTitle className="text-center text-xl font-bold">Guardá tus propiedades favoritas</DialogTitle>
                <DialogDescription className="text-center">Debés iniciar sesión para guardar propiedades en favoritos.</DialogDescription>
              </DialogHeader>
              <DialogFooter className="sm:justify-center">
                <div className="flex w-full flex-col gap-3">
                  <div className="flex flex-wrap justify-center gap-2">
                    <Button type="button" onClick={() => changeDialog("login")}>Iniciar sesión</Button>
                    <Button type="button" variant="outline" onClick={() => changeDialog(null)}>Cancelar</Button>
                  </div>
                  <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => changeDialog("register")}>¿No tenés cuenta? Registrate</Button>
                </div>
              </DialogFooter>
            </>
          ) : authDialog === "verification" ? <>
            <DialogHeader><DialogTitle className="text-center text-xl font-bold">Revisá tu correo</DialogTitle><DialogDescription className="text-center">Te enviamos un enlace para verificar tu cuenta.</DialogDescription></DialogHeader>
            {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}{formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
            <DialogFooter className="sm:justify-center"><Button type="button" onClick={() => void resend()} disabled={isSubmitting}>Reenviar correo de verificación</Button><Button type="button" variant="outline" onClick={() => changeDialog("login")}>Iniciar sesión</Button></DialogFooter>
          </> : authDialog === "forgot-password" ? <>
            <DialogHeader>
              <DialogTitle className="text-center text-xl font-bold">Restablecer contraseña</DialogTitle>
              <DialogDescription className="text-center text-foreground/70">
                Te enviaremos un enlace para restablecer tu contraseña.
              </DialogDescription>
            </DialogHeader>
            <form noValidate className="space-y-4" onSubmit={submitForgot}>
              <InputField
                {...forgotValidation.fieldProps("email")}
                label="Correo electrónico"
                type="email"
                autoComplete="email"
                placeholder="tu@email.com"
                required
                value={loginValues.email}
                disabled={isSubmitting}
                onChange={(event) => {
                  setLoginValues({ ...loginValues, email: event.target.value });
                  setNotice("");
                  setFormError("");
                }}
                error={forgotValidation.errors.email}
                errorId={forgotValidation.errorId("email")}
              />
              <SuccessNotice>{notice}</SuccessNotice>
              <FieldError variant="banner">{formError}</FieldError>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => changeDialog("login")}>Volver</Button>
                <Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Enviando..." : "Enviar enlace"}</Button>
              </DialogFooter>
            </form>
          </> : showingRegistration ? (
            <>
              <DialogHeader className="shrink-0 gap-1 px-5 pt-5 text-left sm:px-7 sm:pt-6">
                <DialogTitle className="pr-8 font-grotesk text-xl leading-tight font-semibold">Registro</DialogTitle>
                <DialogDescription className="text-foreground/70 [@media(max-height:26rem)]:sr-only">
                  Creá tu cuenta para guardar propiedades y gestionar tu perfil.
                </DialogDescription>
              </DialogHeader>
              <UserForm role="interested" withPassword guided submitLabel="Crear cuenta" onSubmit={submitRegister} isSubmitting={isSubmitting} formError={formError} serverErrors={serverErrors} />
              <div className="flex shrink-0 flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-muted/40 px-5 py-3 text-xs">
                <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => changeDialog("login")}>Ya tengo cuenta</Button>
                <Link className="text-foreground underline underline-offset-4" to="/post" onClick={() => changeDialog(null)}>Registrarme para publicar</Link>
              </div>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle className="text-center text-xl font-bold">Inicio de sesión</DialogTitle>
                <DialogDescription className="text-center">Ingresá con tu correo y contraseña.</DialogDescription>
              </DialogHeader>
              {authDialog === "login" && (
                <form noValidate className="space-y-4" aria-describedby={formError ? loginWarningId : undefined} onSubmit={submitLogin}>
                  <InputField
                    {...loginFieldProps("email")}
                    label="Correo electrónico"
                    type="email"
                    autoComplete="email"
                    placeholder="tu@email.com"
                    highlightInvalid={false}
                    required
                    disabled={isSubmitting}
                    value={loginValues.email}
                    onChange={(event) => updateLoginField("email", event.target.value)}
                  />
                  <InputField
                    {...loginFieldProps("password")}
                    label="Contraseña"
                    type="password"
                    autoComplete="current-password"
                    highlightInvalid={false}
                    required
                    disabled={isSubmitting}
                    value={loginValues.password}
                    onChange={(event) => updateLoginField("password", event.target.value)}
                  />
                  <FieldError id={loginWarningId} variant="banner">{loginWarning}</FieldError>
                  <div className="flex flex-col items-center gap-2 text-sm text-muted-foreground">
                    <Button type="button" variant="link" className="p-0 h-auto text-xs" onClick={() => changeDialog("forgot-password")}>Olvidé mi contraseña</Button>
                    <p>¿No estás registrado? <Button type="button" variant="link" className="p-0 h-auto text-xs text-foreground" onClick={() => changeDialog("register")}>Registrate aquí</Button></p>
                  </div>
                  {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
                  {formError && formError === "Tu correo todavía no fue verificado." && <Button type="button" variant="outline" onClick={() => void resend()} disabled={isSubmitting}>Reenviar correo de verificación</Button>}
                  <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? "Ingresando..." : "Iniciar sesión"}</Button>
                </form>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
