import { Facebook, Link2, MessageCircle, Share2 } from "lucide-react";
import { useHref } from "react-router-dom";
import { toast } from "sonner";
import type { PublicPropertySummary } from "../types/public-property";
import { Button } from "./ui/button";
import { neutralButtonHover } from "./ui/button-variants";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";

export default function PropertyShareButton({ property }: { property: Pick<PublicPropertySummary, "id" | "title"> }) {
  const detailPath = useHref(`/detail/${encodeURIComponent(property.id)}`);
  const publicUrl = new URL(detailPath, window.location.origin).href;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(`${property.title}\n${publicUrl}`)}`;
  const facebookUrl = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(publicUrl)}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(publicUrl);
      toast.success("Enlace copiado.");
    } catch {
      toast.error("No se pudo copiar el enlace.");
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" variant="outline" size="sm" className={neutralButtonHover}>
          <Share2 aria-hidden="true" /> Compartir
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem asChild>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true" /> WhatsApp</a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href={facebookUrl} target="_blank" rel="noopener noreferrer"><Facebook aria-hidden="true" /> Facebook</a>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => void copyLink()}>
          <Link2 aria-hidden="true" /> Copiar enlace
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
