import { Button } from "./ui/button";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";

type BotonVolverProps = {
  to?: string;
  state?: unknown;
  /** Destino contextual cuando la página se abre sin historial de navegación. */
  fallbackTo?: string;
  buttonClassName?: string;
};

const BotonVolver = ({ to, state, fallbackTo = "/", buttonClassName = "" }: BotonVolverProps) => {
  const navigate = useNavigate();

  return (
    <div className="page-gutters mt-2">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => {
          if (to && state !== undefined) navigate(to, { state });
          else if (to) navigate(to);
          else if (window.history.state?.idx > 0) navigate(-1);
          else navigate(fallbackTo);
        }}
        className={`inline-flex items-center gap-2 text-sm px-2 py-1 rounded-md w-auto bg-transparent hover:text-foreground hover:bg-muted ${buttonClassName}`}
      >
        <ArrowLeft className="h-4 w-4" />
        <span className="whitespace-nowrap">Volver</span>
      </Button>
    </div>
  );
};

export default BotonVolver;
