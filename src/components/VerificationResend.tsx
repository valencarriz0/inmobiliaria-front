import { useState } from "react";
import { useAuthEmailRequest } from "../hooks/use-auth-email-request";
import { validateEmail } from "../lib/validation";
import EmailResendCountdown from "./EmailResendCountdown";
import { Button } from "./ui/button";
import { FieldError } from "./ui/field-error";
import { SuccessNotice } from "./ui/success-notice";

export default function VerificationResend({ email, initiallySent = false }: { email: string; initiallySent?: boolean }) {
  const { remainingSeconds, isSending, message, error, send } = useAuthEmailRequest("verification", email);
  const [validationError, setValidationError] = useState<string>();
  const notice = message ?? (initiallySent ? "El correo de verificación se envió correctamente." : undefined);

  function resend() {
    const invalidEmail = validateEmail(email);
    setValidationError(invalidEmail);
    if (!invalidEmail) void send();
  }

  return (
    <div className="space-y-3">
      <SuccessNotice>{notice}</SuccessNotice>
      <FieldError variant="banner">{validationError || error}</FieldError>
      <EmailResendCountdown remainingSeconds={remainingSeconds} />
      <Button
        type="button"
        variant="outline"
        className="h-auto min-h-9 max-w-full whitespace-normal"
        onClick={resend}
        disabled={isSending || remainingSeconds > 0}
      >
        {isSending ? "Reenviando..." : "Reenviar correo de verificación"}
      </Button>
    </div>
  );
}
