import { useCallback, useEffect, useState } from "react";
import { authEmailResendSeconds, recordAuthEmailRequest, type AuthEmailPurpose } from "../lib/auth-flow";
import { ApiError } from "../services/api";
import { forgotPassword, resendVerification } from "../services/authService";
import type { MessageResponse } from "../types/user";

const pendingRequests = new Map<string, Promise<MessageResponse>>();

function requestAuthEmail(purpose: AuthEmailPurpose, email: string) {
  const key = `${purpose}:${email.toLowerCase()}`;
  const pending = pendingRequests.get(key);
  if (pending) return pending;

  const delivery = purpose === "verification" ? resendVerification(email) : forgotPassword({ email });
  const request = delivery
    .then((response) => {
      recordAuthEmailRequest(purpose, email);
      return response;
    })
    .finally(() => pendingRequests.delete(key));
  pendingRequests.set(key, request);
  return request;
}

type EmailRequestResult = { address: string; message?: string; error?: string };

export function useAuthEmailRequest(purpose: AuthEmailPurpose, email: string) {
  const address = email.trim().toLowerCase();
  const [remainingSeconds, setRemainingSeconds] = useState(() => authEmailResendSeconds(purpose, address));
  const [isSending, setIsSending] = useState(false);
  const [result, setResult] = useState<EmailRequestResult>();
  const currentResult = result?.address === address ? result : undefined;
  const waiting = remainingSeconds > 0;

  const refreshCountdown = useCallback(() => {
    const seconds = authEmailResendSeconds(purpose, address);
    setRemainingSeconds(seconds);
    return seconds;
  }, [purpose, address]);

  useEffect(() => {
    if (!refreshCountdown()) return;
    const timer = window.setInterval(refreshCountdown, 1000);
    return () => window.clearInterval(timer);
  }, [refreshCountdown, waiting]);

  async function send() {
    if (isSending || refreshCountdown() > 0) return;
    const previousMessage = currentResult?.message;
    setIsSending(true);
    setResult({ address, message: previousMessage });
    try {
      const response = await requestAuthEmail(purpose, email.trim());
      setResult({ address, message: response.message });
      refreshCountdown();
    } catch (error) {
      setResult({
        address,
        message: previousMessage,
        error: error instanceof ApiError ? error.message : "No se pudo enviar el correo. Intentá nuevamente.",
      });
    } finally {
      setIsSending(false);
    }
  }

  return { remainingSeconds, isSending, message: currentResult?.message, error: currentResult?.error, send };
}
