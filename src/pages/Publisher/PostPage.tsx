import BotonVolver from "../../components/BotonVolver";
import Header from "../../components/Header";
import { FormSkeleton } from "../../components/LoadingSkeletons";
import { useAuth } from "../../hooks/use-auth";
import { Navigate } from "react-router-dom";
import { publishingEntryRedirect } from "../../lib/auth-navigation";
import PublisherRegistration from "./Registration";

export default function PostPage() {
  const { user, isLoading } = useAuth();
  const redirect = user ? publishingEntryRedirect(user.role) : null;
  if (redirect) return <Navigate to={redirect} replace />;
  const mode = user?.role === "interested" ? "interested" : "visitor";

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header page="/post" hidePublish />
      <div className="mx-auto w-full max-w-4xl">
        <BotonVolver to={mode === "interested" ? "/profile" : "/"} />
      </div>
      <main className="page-content mx-auto max-w-4xl flex-1">
        {isLoading ? <FormSkeleton label="Cargando el formulario..." /> : <PublisherRegistration key={mode} mode={mode} />}
      </main>

      <footer className="bg-muted py-6 px-4 mt-12">
        <div className="container mx-auto text-center text-muted-foreground text-sm">
          © 2026 InmuConnect. Todos los derechos reservados.
        </div>
      </footer>
    </div>
  );
}
