import { Link } from "react-router-dom";
import BrandLogo from "./BrandLogo";
import AuthModals from "./Modals/AuthModals";
import HeaderPublishLink from "./HeaderPublishLink";
import HeaderUser from "./HeaderUser";
import { useAuth } from "../hooks/use-auth";

export default function Header({ page, hidePublish = false }: { page: string; hidePublish?: boolean }) {
  const { user } = useAuth();
  if (user) return <HeaderUser hidePublish={hidePublish} />;

  return (
    <header className="page-gutters sticky top-0 z-50 isolate border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center justify-between gap-2">
        <Link to="/" className="flex min-w-0 items-center">
          <BrandLogo />
        </Link>
        <div className="flex items-center gap-2">
          {!hidePublish && <HeaderPublishLink to={page} />}
          <AuthModals triggerVariant="outline" />
        </div>
      </div>
    </header>
  );
}
