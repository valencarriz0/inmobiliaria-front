import { Button } from "./ui/button";
import { DropdownMenuItem } from "./ui/dropdown-menu";

export default function PaginationControls({
  label = "Paginación de publicaciones", page, totalPages, onPageChange, buttonClassName, inMenu = false,
}: {
  label?: string;
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  buttonClassName?: string;
  inMenu?: boolean;
}) {
  if (totalPages <= 1) return null;

  function control(text: string, target: number, disabled: boolean) {
    if (inMenu) return (
      <DropdownMenuItem asChild disabled={disabled} onSelect={(event) => {
        event.preventDefault();
        onPageChange(target);
      }}>
        <Button type="button" variant="outline" size="sm" className={buttonClassName} disabled={disabled}>{text}</Button>
      </DropdownMenuItem>
    );
    return <Button type="button" variant="outline" className={buttonClassName} onClick={() => onPageChange(target)} disabled={disabled}>{text}</Button>;
  }

  return <nav className="mt-4 flex flex-wrap items-center justify-center gap-3" aria-label={label}>
    {control("Anterior", page - 1, page <= 1)}
    <span aria-current="page" aria-live="polite" className="text-sm text-muted-foreground">Página {page} de {totalPages}</span>
    {control("Siguiente", page + 1, page >= totalPages)}
  </nav>;
}
