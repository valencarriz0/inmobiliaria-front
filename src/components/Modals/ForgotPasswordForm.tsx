import { useState, type FormEvent } from "react";
import { useAuthEmailRequest } from "../../hooks/use-auth-email-request";
import { useFormValidation } from "../../hooks/use-form-validation";
import { validateEmail } from "../../lib/validation";
import EmailResendCountdown from "../EmailResendCountdown";
import { Button } from "../ui/button";
import { DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";
import { FieldError } from "../ui/field-error";
import { InputField } from "../ui/input-field";
import { SuccessNotice } from "../ui/success-notice";

export default function ForgotPasswordForm({ onBack }: { onBack: () => void }) {
  const [email, setEmail] = useState("");
  const validation = useFormValidation(() => ({ email: validateEmail(email) }));
  const { remainingSeconds, isSending, message, error, send } = useAuthEmailRequest("passwordReset", email);
  const waiting = remainingSeconds > 0;
  const sendLabel = message || waiting ? "Reenviar enlace" : "Enviar enlace";

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSending || waiting || !validation.validateForm(event.currentTarget)) return;
    void send();
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-center text-xl font-bold">Restablecer contraseña</DialogTitle>
        <DialogDescription className="text-center text-foreground/70">
          Ingresá el correo asociado a tu cuenta para solicitar un enlace de recuperación.
        </DialogDescription>
      </DialogHeader>
      <form noValidate className="space-y-4" onSubmit={submit}>
        <InputField
          {...validation.fieldProps("email")}
          label="Correo electrónico"
          type="email"
          autoComplete="email"
          placeholder="tu@email.com"
          required
          value={email}
          disabled={isSending}
          onChange={(event) => setEmail(event.target.value)}
          error={validation.errors.email}
          errorId={validation.errorId("email")}
        />
        {!isSending && !error && message && <SuccessNotice>Solicitud enviada correctamente. {message}</SuccessNotice>}
        <FieldError variant="banner">{error}</FieldError>
        <EmailResendCountdown remainingSeconds={remainingSeconds} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onBack}>Volver</Button>
          <Button type="submit" disabled={isSending || waiting}>{isSending ? "Enviando..." : sendLabel}</Button>
        </DialogFooter>
      </form>
    </>
  );
}
