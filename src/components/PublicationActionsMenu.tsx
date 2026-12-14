import { useRef, type Ref } from "react";
import { ChevronDown, Pause, Pencil, Play, Trash2 } from "lucide-react";
import type { PublicationStatus } from "../types/property";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";

interface PublicationActionsMenuProps {
  status: PublicationStatus;
  disabled?: boolean;
  triggerRef: Ref<HTMLButtonElement>;
  onEdit?: () => void;
  onStatusChange?: () => void;
  onDelete: () => void;
}

export default function PublicationActionsMenu({
  status, disabled, triggerRef, onEdit, onStatusChange, onDelete,
}: PublicationActionsMenuProps) {
  const selection = useRef<(() => void) | null>(null);
  if (status === "deleted") return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={triggerRef}
          type="button"
          size="sm"
          disabled={disabled}
          className="bg-tertiary font-semibold text-tertiary-foreground hover:bg-tertiary/90 focus-visible:ring-foreground/60"
        >
          Acciones <ChevronDown className="size-3.5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="min-w-48"
        onCloseAutoFocus={() => {
          // Let the menu release focus before the selected action opens a dialog.
          const action = selection.current;
          selection.current = null;
          action?.();
        }}
      >
        {onEdit && <DropdownMenuItem onSelect={() => { selection.current = onEdit; }}>
          <Pencil aria-hidden="true" /> Editar publicación
        </DropdownMenuItem>}
        {onStatusChange && <DropdownMenuItem onSelect={() => { selection.current = onStatusChange; }}>
          {status === "active"
            ? <><Pause aria-hidden="true" /> Pausar publicación</>
            : <><Play aria-hidden="true" /> Reactivar publicación</>}
        </DropdownMenuItem>}
        <DropdownMenuItem variant="destructive" onSelect={() => { selection.current = onDelete; }}>
          <Trash2 aria-hidden="true" /> Eliminar publicación
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
