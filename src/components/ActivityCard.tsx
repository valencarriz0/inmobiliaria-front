import type { ReactNode } from "react";
import { cn } from "../lib/utils";

type ActivityCardProps = {
  icon: ReactNode;
  iconClassName?: string;
  title: ReactNode;
  summary?: ReactNode;
  status?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  compact?: boolean;
  heading?: "h2" | "h3";
  className?: string;
};

export default function ActivityCard({
  icon, iconClassName, title, summary, status, children, actions, compact = false,
  heading: Heading = compact ? "h3" : "h2", className,
}: ActivityCardProps) {
  return (
    <article className={cn(
      "min-w-0 rounded-[var(--tab-card-radius)] border border-border bg-background shadow-[0_3px_14px_rgba(23,23,23,0.04)]",
      compact ? "p-4" : "p-5 sm:p-6",
      className,
    )}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span aria-hidden="true" className={cn("flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent text-accent-foreground", iconClassName)}>{icon}</span>
          <div className="min-w-0">
            <Heading className={cn("wrap-anywhere font-grotesk font-semibold text-foreground", compact ? "text-base" : "text-lg")}>
              {title}
            </Heading>
            {summary}
          </div>
        </div>
        {status}
      </div>
      {children}
      {actions && (
        <div className={cn("flex flex-wrap items-center justify-between gap-3 border-t border-border", compact ? "mt-4 pt-3" : "mt-5 pt-4")}>
          {actions}
        </div>
      )}
    </article>
  );
}
