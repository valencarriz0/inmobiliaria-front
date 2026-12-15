export default function EmailResendCountdown({ remainingSeconds }: { remainingSeconds: number }) {
  if (remainingSeconds === 0) return null;

  const countdown = `${Math.floor(remainingSeconds / 60)}:${String(remainingSeconds % 60).padStart(2, "0")}`;
  const label = remainingSeconds === 1 ? "1 segundo restante" : `${remainingSeconds} segundos restantes`;

  return (
    <p className="text-sm text-muted-foreground">
      Si no lo recibiste, podés solicitar otro en{" "}
      <span role="timer" className="font-semibold tabular-nums" aria-label={label}>{countdown}</span>.
    </p>
  );
}
