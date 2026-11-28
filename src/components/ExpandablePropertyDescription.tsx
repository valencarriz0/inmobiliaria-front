import { useId, useLayoutEffect, useRef, useState } from "react";
import { cn } from "../lib/utils";
import { Button } from "./ui/button";

export default function ExpandablePropertyDescription({ description, className }: { description: string; className: string }) {
  const id = useId();
  const paragraphRef = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const paragraph = paragraphRef.current;
    if (!paragraph || expanded) return;

    const measure = () => setOverflows(paragraph.scrollHeight > paragraph.clientHeight);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    if (observer) observer.observe(paragraph);
    else window.addEventListener("resize", measure);
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      if (observer) observer.disconnect();
      else window.removeEventListener("resize", measure);
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [description, expanded]);

  return (
    <>
      <p id={id} ref={paragraphRef} className={cn(className, !expanded && "line-clamp-3")}>{description}</p>
      {(overflows || expanded) && (
        <Button
          type="button"
          variant="link"
          className="mt-1 h-auto px-0 py-1 font-semibold"
          aria-controls={id}
          aria-expanded={expanded}
          onClick={() => setExpanded((current) => !current)}
        >
          {expanded ? "Ver menos" : "Ver más"}
        </Button>
      )}
    </>
  );
}
