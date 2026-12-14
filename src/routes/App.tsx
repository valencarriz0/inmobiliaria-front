import { lazy, Suspense } from "react";
import { Routes, Route, Outlet, Navigate, Link, useParams } from "react-router-dom";
import HomePageWireframe from "../pages/InterestedUser/Sin Login/HomePage";
import Header from "../components/Header";
import { LoginButton } from "../components/Modals/AuthModals";
import { Button } from "../components/ui/button";
import { useAuth } from "../hooks/use-auth";
import type { UserRole } from "../types/user";
import { roleHome } from "../lib/auth-navigation";
import { Skeleton, SkeletonStatus } from "../components/ui/skeleton";

const PropertyDetailPage = lazy(() => import("../pages/InterestedUser/Sin Login/PropertyDetailPage"));
const PostPage = lazy(() => import("../pages/Publisher/PostPage"));
const PublisherDashboard = lazy(() => import("../pages/Publisher/HomePublisher"));
const PropertyDetailPublisher = lazy(() => import("../pages/Publisher/PropertyDetailPublisher"));
const EditProperty = lazy(() => import("../pages/Publisher/EditProperty"));
const NewProperty = lazy(() => import("../pages/Publisher/NewProperty"));
const Profile = lazy(() => import("../pages/User/Profile"));
const AdminDashboard = lazy(() => import("../pages/Admin/Dashboard"));
const AdminPropertyDetail = lazy(() => import("../pages/Admin/PropertyDetail"));
const AdminUserDetail = lazy(() => import("../pages/Admin/UserDetail"));
const Favorites = lazy(() => import("../pages/User/Favorites"));
const Activity = lazy(() => import("../pages/User/Activity"));
const VerifyEmail = lazy(() => import("../pages/User/VerifyEmail"));
const ResetPassword = lazy(() => import("../pages/User/ResetPassword"));
const PropertyViewHistory = lazy(() => import("../pages/User/PropertyViewHistory"));

function AccessRequired() {
  const { openAuthDialog } = useAuth();
  return <div className="min-h-screen bg-background">
    <Header page="/post" />
    <main className="page-content space-y-4">
      <h1 className="text-2xl font-bold">Iniciá sesión para continuar</h1>
      <p className="text-muted-foreground">Esta sección está disponible para usuarios autenticados.</p>
      <div className="flex flex-wrap items-center gap-3">
        <LoginButton onClick={() => openAuthDialog("login")} />
        <Button asChild variant="link"><Link to="/">Volver al catálogo</Link></Button>
      </div>
    </main>
  </div>;
}

function RequireAuth() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div className="min-h-screen bg-background">
    <Header page="/post" />
    <main className="page-content">
      <SkeletonStatus label="Restaurando sesión..." className="space-y-6">
        <Skeleton className="h-9 w-52" />
        <div className="grid gap-5 md:grid-cols-3">{[0, 1, 2].map((item) => <Skeleton key={item} className="h-64 rounded-2xl" />)}</div>
      </SkeletonStatus>
    </main>
  </div>;
  return user ? <Outlet /> : <AccessRequired />;
}

function RequireRole({ roles }: { roles: UserRole[] }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/" replace />;
  return roles.includes(user.role) ? <Outlet /> : <Navigate to={roleHome(user.role)} replace />;
}

function LegacyPropertyDetailRedirect() {
  const { id } = useParams();
  return <Navigate to={id ? `/detail/${id}` : "/detail"} replace />;
}

function App() {
  return (
    <Suspense fallback={
      <div className="page-content">
        <SkeletonStatus label="Cargando pantalla..." className="space-y-6">
          <Skeleton className="h-9 w-52" />
          <Skeleton className="h-64 rounded-2xl" />
        </SkeletonStatus>
      </div>
    }>
      <Routes>
        <Route path="/" element={<HomePageWireframe />} />
        <Route path="/detail" element={<PropertyDetailPage />} />
        <Route path="/detail/:id" element={<PropertyDetailPage />} />
        <Route path="/HomePageLogin" element={<Navigate to="/" replace />} />
        <Route path="/detailLogin" element={<Navigate to="/detail" replace />} />
        <Route path="/detailLogin/:id" element={<LegacyPropertyDetailRedirect />} />
        <Route path="/post" element={<PostPage />} />
        <Route path="/register" element={<Navigate to="/post" replace />} />
        <Route path="/verificar-correo" element={<VerifyEmail />} />
        <Route path="/restablecer-contrasena" element={<ResetPassword />} />
        <Route element={<RequireAuth />}>
          <Route path="/profile" element={<Profile />} />
          <Route element={<RequireRole roles={["interested"]} />}>
            <Route path="/become-publisher" element={<PostPage />} />
          </Route>
          <Route element={<RequireRole roles={["interested", "publisher", "admin"]} />}>
            <Route path="/favorites" element={<Favorites />} />
          </Route>
          <Route element={<RequireRole roles={["interested", "publisher", "admin"]} />}>
            <Route path="/activity" element={<Activity />} />
            <Route path="/consultations" element={<Navigate to="/activity" replace />} />
            <Route path="/view-history" element={<PropertyViewHistory />} />
            <Route path="/search-alerts" element={<Navigate to="/activity?tab=alerts" replace />} />
          </Route>
          <Route element={<RequireRole roles={["publisher"]} />}>
            <Route path="/statistics" element={<Navigate to="/dashboard?tab=stats" replace />} />
            <Route path="/publisher/consultations" element={<Navigate to="/dashboard?tab=consultations" replace />} />
            <Route path="/dashboard" element={<PublisherDashboard />} />
            <Route path="/detailPublisher" element={<PropertyDetailPublisher />} />
            <Route path="/detailPublisher/:id" element={<PropertyDetailPublisher />} />
            <Route path="/editProperty" element={<EditProperty />} />
            <Route path="/editProperty/:id" element={<EditProperty />} />
            <Route path="/newProperty" element={<NewProperty />} />
          </Route>
          <Route element={<RequireRole roles={["admin"]} />}>
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/admin/properties/:id" element={<AdminPropertyDetail />} />
            <Route path="/admin/users" element={<Navigate to="/admin?tab=users" replace />} />
            <Route path="/admin/users/:id" element={<AdminUserDetail />} />
            <Route path="/admin/applications" element={<Navigate to="/admin?tab=applications" replace />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}

export default App;
