import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Eye,
  MessageCircle,
  MoreVertical,
  Plus,
  Pause,
  Pencil,
  Play,
  Trash2,
} from "lucide-react";
import HeaderUser from "../../components/HeaderUser";
import ConsultationList from "../../components/ConsultationList";
import { CardListSkeleton } from "../../components/LoadingSkeletons";
import SearchBarPublisher from "../../components/SearchBarPublisher";
import { PublicationPagination, PublicationResultsBar } from "../../components/PublicationSearchControls";
import { Skeleton } from "../../components/ui/skeleton";
import { usePublisherProperties } from "../../hooks/use-publisher-properties";
import { useLiveSearchText } from "../../hooks/use-live-search-text";
import { getPublisherMetrics, type PublisherMetrics } from "../../services/publisherMetricsService";
import { publisherPropertyService } from "../../services/publisherPropertyService";
import { consultationService } from "../../services/consultationService";
import { notificationService, type AppNotification } from "../../services/notificationService";
import { formatPrice } from "../../lib/formatters";
import { filterPublisherProperties, type PublisherFilters } from "../../lib/publisher-properties";
import { PUBLICATIONS_PAGE_SIZE, readPublicationCategory, readPublicationPage, updatePublicationSearchParams } from "../../lib/publication-search";
import { OPERATION_TYPES, PUBLICATION_STATUSES } from "../../constants/property";
import type { Consultation } from "../../types/consultation";
import type { PublisherProperty } from "../../types/publisher-property";
import GeneralStatisticsTab from "./GeneralStatisticsTab";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../components/ui/alert-dialog";
import { FieldError } from "../../components/ui/field-error";
import { Button } from "../../components/ui/button";
import "./HomePublisher.css";

const numberFormat = new Intl.NumberFormat("es-AR");
const publisherSortOptions = [
  ["recent", "Más recientes"], ["oldest", "Más antiguas"], ["price-desc", "Mayor precio"],
  ["price-asc", "Menor precio"], ["views", "Más vistas"], ["consultations", "Más consultas"],
] as const;

type ConsultationsResult = {
  propertyId?: string;
  retry: number;
  consultations: Consultation[];
  error?: string;
};

export default function PublisherDashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState<"listings" | "consultations" | "stats">(() => {
    const initialTab = searchParams.get("tab");
    return initialTab === "consultations" || initialTab === "stats" ? initialTab : "listings";
  });
  const consultationPropertyId = searchParams.get("propertyId") || undefined;
  const propertySort = publisherSortOptions.find(([value]) => value === searchParams.get("sort"))?.[0] ?? "recent";
  const applyText = useCallback((q: string) => {
    setSearchParams((params) => updatePublicationSearchParams(params, { q, page: "" }), { replace: true });
  }, [setSearchParams]);
  const searchText = useLiveSearchText(searchParams.get("q")?.trim().slice(0, 200) ?? "", applyText, activeTab === "listings");
  const deferredQuery = useDeferredValue(searchText.query);
  const requestedStatus = searchParams.get("status");
  const status = requestedStatus === "active" || requestedStatus === "paused" ? requestedStatus : "all";
  const operationType = readPublicationCategory(searchParams);
  const currentFilters = searchText.pending ? updatePublicationSearchParams(searchParams, { q: searchText.query, page: "" }) : searchParams;
  const requestedPage = readPublicationPage(currentFilters);
  const publicationsState = { publicationsSearch: currentFilters.toString() };
  const { properties, loading, error, applyPropertyStatus } = usePublisherProperties();
  const [metrics, setMetrics] = useState<PublisherMetrics | null>(null);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [consultationResult, setConsultationResult] = useState<ConsultationsResult>();
  const [consultationNotifications, setConsultationNotifications] = useState<AppNotification[]>([]);
  const [consultationRetry, setConsultationRetry] = useState(0);
  const [metricsError, setMetricsError] = useState(false);
  const [actionProperty, setActionProperty] = useState<PublisherProperty | null>(null);
  const [action, setAction] = useState<"pause" | "delete" | null>(null);
  const [actionError, setActionError] = useState("");
  const [savingAction, setSavingAction] = useState(false);

  useEffect(() => {
    const requestedTab = searchParams.get("tab");
    if (requestedTab === "consultations" || requestedTab === "stats") setActiveTab(requestedTab);
    else setActiveTab("listings");
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    void getPublisherMetrics().then((result) => {
      if (active) setMetrics(result);
    }).catch(() => {
      if (active) setMetricsError(true);
    }).finally(() => {
      if (active) setMetricsLoading(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const loadConsultations = async () => {
      const [received, notificationResult] = await Promise.allSettled([
        consultationService.publisher(consultationPropertyId, controller.signal),
        notificationService.list(),
      ]);
      if (!active) return;
      setConsultationResult({
        propertyId: consultationPropertyId,
        retry: consultationRetry,
        consultations: received.status === "fulfilled" ? received.value : [],
        error: received.status === "rejected" ? "No se pudieron cargar las consultas recibidas." : undefined,
      });
      if (notificationResult.status === "fulfilled") {
        setConsultationNotifications(notificationResult.value.notifications.filter((notification) => notification.type === "new_consultation"));
      }
    };
    void loadConsultations();
    const pollId = window.setInterval(() => {
      if (document.visibilityState === "visible" && !controller.signal.aborted) void loadConsultations();
    }, 30_000);
    return () => {
      active = false;
      controller.abort();
      window.clearInterval(pollId);
    };
  }, [consultationPropertyId, consultationRetry]);

  const topProperty = metrics?.mostViewed;
  const metricsByProperty = useMemo(() => new Map(metrics?.properties.map((item) => [item.propertyId, item])), [metrics]);
  const sortedProperties = useMemo(() => [...properties].sort((first, second) => {
    if (propertySort === "oldest") return Date.parse(first.createdAt) - Date.parse(second.createdAt);
    if (propertySort === "price-desc") return second.price - first.price;
    if (propertySort === "price-asc") return first.price - second.price;
    if (propertySort === "views") return (metricsByProperty.get(second.id)?.views ?? 0) - (metricsByProperty.get(first.id)?.views ?? 0);
    if (propertySort === "consultations") return (metricsByProperty.get(second.id)?.consultations ?? 0) - (metricsByProperty.get(first.id)?.consultations ?? 0);
    return Date.parse(second.createdAt) - Date.parse(first.createdAt);
  }), [properties, metricsByProperty, propertySort]);
  const matches = useMemo(() => filterPublisherProperties(sortedProperties, { query: deferredQuery, status, operationType }), [sortedProperties, deferredQuery, status, operationType]);
  const totalPages = Math.ceil(matches.length / PUBLICATIONS_PAGE_SIZE);
  const page = Math.min(requestedPage, totalPages || 1);
  const offset = (page - 1) * PUBLICATIONS_PAGE_SIZE;
  const pageProperties = matches.slice(offset, offset + PUBLICATIONS_PAGE_SIZE);
  const hasFilters = Boolean(deferredQuery || operationType || status !== "all");
  const resultCount = `${matches.length} ${matches.length === 1 ? "publicación" : "publicaciones"}${hasFilters ? ` de ${properties.length}` : ""}`;
  const searchPublications = (filters: Omit<PublisherFilters, "query">) => setSearchParams(updatePublicationSearchParams(currentFilters, {
    status: filters.status === "all" ? "" : filters.status, operation: filters.operationType, page: "",
  }));
  const clearPublicationFilters = () => {
    searchText.reset();
    const next = updatePublicationSearchParams(searchParams, { q: "", status: "", operation: "", page: "", sort: "" });
    if (next.toString() !== searchParams.toString()) setSearchParams(next);
  };
  const newConsultationIds = useMemo(() => new Set(consultationNotifications.filter((notification) => !notification.readAt && notification.consultationId).map((notification) => notification.consultationId as string)), [consultationNotifications]);
  const newConsultationCount = newConsultationIds.size;
  const currentConsultationResult = consultationResult?.propertyId === consultationPropertyId && consultationResult?.retry === consultationRetry
    ? consultationResult : undefined;
  const consultations = currentConsultationResult?.consultations ?? [];
  const consultationPropertyTitle = consultationPropertyId
    ? properties.find((property) => property.id === consultationPropertyId)?.title ?? consultations[0]?.property.title
    : undefined;
  const visibleNewConsultationCount = consultationPropertyId
    ? consultations.filter(({ id }) => newConsultationIds.has(id)).length
    : newConsultationCount;

  const selectTab = (tab: "listings" | "consultations" | "stats") => {
    setActiveTab(tab);
    const nextParams = new URLSearchParams(currentFilters);
    if (tab === "listings") nextParams.delete("tab");
    else nextParams.set("tab", tab);
    setSearchParams(nextParams, { replace: true });
  };

  const markConsultationSeen = async (consultationId: string) => {
    const notification = consultationNotifications.find((item) => item.consultationId === consultationId && !item.readAt);
    if (!notification) return;
    try {
      await notificationService.read(notification.id);
      setConsultationNotifications((items) => items.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
      window.dispatchEvent(new Event("inmuconnect:notifications-updated"));
    } catch {
      setActionError("No se pudo marcar la consulta como vista.");
    }
  };

  const runPropertyAction = async () => {
    if (!actionProperty || !action || savingAction) return;
    setSavingAction(true);
    setActionError("");
    try {
      if (action === "pause") await publisherPropertyService.pause(actionProperty.id);
      else await publisherPropertyService.remove(actionProperty.id);
      applyPropertyStatus(actionProperty.id, action === "pause" ? "paused" : "deleted");
      setAction(null);
      setActionProperty(null);
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "No se pudo completar la acción. Intentá nuevamente.");
    } finally {
      setSavingAction(false);
    }
  };

  const reactivateProperty = async (property: PublisherProperty) => {
    if (savingAction) return;
    setSavingAction(true);
    setActionError("");
    try {
      await publisherPropertyService.reactivate(property.id);
      applyPropertyStatus(property.id, "active");
    } catch (reason) {
      setActionError(reason instanceof Error ? reason.message : "No se pudo reactivar la publicación.");
    } finally {
      setSavingAction(false);
    }
  };

  return (
    <div className="publisher-dashboard-page">
      <HeaderUser hidePublish={activeTab === "listings"} />
      <main className="page-content publisher-dashboard">
        {(error || metricsError || actionError) && <p className="publisher-inline-error" role="alert">{actionError || error || "No se pudieron cargar las métricas. Podés volver a intentarlo desde Estadísticas."}</p>}

        <section aria-label="Gestión de publicaciones">
          <div className="publisher-tabs" role="tablist" aria-label="Secciones del panel">
            {([
              ["listings", "Mis publicaciones"],
              ["consultations", "Consultas"],
              ["stats", "Estadísticas"],
            ] as const).map(([tab, label]) => (
              <button
                className={`publisher-tab ${activeTab === tab ? "is-selected" : ""}`}
                id={`publisher-tab-${tab}`}
                key={tab}
                type="button"
                role="tab"
                aria-selected={activeTab === tab}
                aria-controls="publisher-tabpanel"
                tabIndex={activeTab === tab ? 0 : -1}
                onClick={() => selectTab(tab)}
                onKeyDown={(event) => {
                  const tabs = ["listings", "consultations", "stats"] as const;
                  const currentIndex = tabs.indexOf(activeTab);
                  const nextIndex = event.key === "ArrowRight" ? (currentIndex + 1) % tabs.length : event.key === "ArrowLeft" ? (currentIndex - 1 + tabs.length) % tabs.length : event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : -1;
                  if (nextIndex !== -1) {
                    event.preventDefault();
                    selectTab(tabs[nextIndex]);
                    document.getElementById(`publisher-tab-${tabs[nextIndex]}`)?.focus();
                  }
                }}
              >
                {label}
                {tab === "consultations" && newConsultationCount > 0 && <span className="publisher-tab-count" aria-label={`${newConsultationCount} consultas nuevas`}>{newConsultationCount}</span>}
              </button>
            ))}
          </div>

          <div className="publisher-tabpanel" id="publisher-tabpanel" role="tabpanel" aria-labelledby={`publisher-tab-${activeTab}`}>
            {activeTab === "listings" && (
              <section className="publisher-listings-panel">
                <div className="publisher-panel-heading">
                  <div>
                    <h1>Mis publicaciones</h1>
                  </div>
                  <Button asChild size="lg">
                    <Link to="/newProperty"><Plus aria-hidden="true" /> Nueva publicación</Link>
                  </Button>
                </div>
                <SearchBarPublisher text={searchText.text} onTextChange={searchText.setText} filters={{ status, operationType }} onChange={searchPublications} onClear={clearPublicationFilters} />
                {!loading && !error && <PublicationResultsBar summary={resultCount} sort={propertySort} options={publisherSortOptions}
                  onSort={(sort) => setSearchParams(updatePublicationSearchParams(currentFilters, { sort: sort === "recent" ? "" : sort, page: "" }))} />}
                <div className="publisher-listing-list publisher-listing-grid">
                  {loading ? <CardListSkeleton label="Cargando publicaciones..." variant="listings" /> : error ? null : pageProperties.length ? pageProperties.map((property) => {
                    const status = PUBLICATION_STATUSES[property.publicationStatus] ?? "Pendiente";
                            const metric = metricsByProperty.get(property.id);
                    const isMostViewed = topProperty?.propertyId === property.id;
                    return (
                      <article className="publisher-listing-card" key={property.id}>
                        <img src={property.images[0]} alt={property.title} />
                        <div className="publisher-listing-copy">
                          <div className="publisher-listing-title-row">
                            <Link className="publisher-listing-title-link" to={`/detailPublisher/${property.id}`} state={publicationsState}><strong>{property.title}</strong></Link>
                          </div>
                          <span>{formatPrice(property.price, property.currency)}</span>
                          <div className="publisher-listing-metrics">
                            <span><Eye size={15} /> Vistas {metricsLoading ? <Skeleton className="inline-block h-4 w-7" /> : <strong>{numberFormat.format(metric?.views ?? 0)}</strong>}</span>
                            <span><MessageCircle size={15} /> Consultas {metricsLoading ? <Skeleton className="inline-block h-4 w-7" /> : <strong>{numberFormat.format(metric?.consultations ?? 0)}</strong>}</span>
                          </div>
                        </div>
                        <div className="publisher-listing-meta">
                          {isMostViewed && <span className="publisher-most-viewed-badge"><Eye size={13} />Más Vista</span>}
                          <span className={`publisher-operation-badge is-${property.operationType}`}>{OPERATION_TYPES[property.operationType]}</span>
                          <span className={`publisher-status ${property.publicationStatus === "active" ? "is-active" : "is-paused"}`}>{status}</span>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button className="publisher-listing-menu-trigger" type="button" aria-label={`Acciones para ${property.title}`} disabled={savingAction}>
                                <MoreVertical size={19} />
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              {property.publicationStatus === "active" ? (
                                <DropdownMenuItem onSelect={() => { setActionProperty(property); setAction("pause"); setActionError(""); }}>
                                  <Pause /> Pausar
                                </DropdownMenuItem>
                              ) : (
                                <DropdownMenuItem onSelect={() => void reactivateProperty(property)}>
                                  <Play /> Reactivar
                                </DropdownMenuItem>
                              )}
                              <DropdownMenuItem asChild>
                                <Link to={`/editProperty/${property.id}`} state={publicationsState}><Pencil /> Editar</Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem variant="destructive" onSelect={() => { setActionProperty(property); setAction("delete"); setActionError(""); }}>
                                <Trash2 /> Eliminar
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </article>
                    );
                  }) : hasFilters ? <div className="publisher-empty-state"><p>No hay publicaciones que coincidan con los filtros.</p><Button variant="outline" onClick={clearPublicationFilters}>Limpiar filtros</Button></div>
                    : <p className="publisher-empty-state">Todavía no publicaste propiedades.</p>}
                </div>
                {!loading && !error && <PublicationPagination page={page} totalPages={totalPages} onPageChange={(page) => setSearchParams(updatePublicationSearchParams(currentFilters, { page: page === 1 ? "" : String(page) }))} />}
              </section>
            )}

            {activeTab === "consultations" && (
              <section>
                <div className="publisher-panel-heading">
                  <div className="min-w-0">
                    <h1>Consultas recibidas</h1>
                    <p className="wrap-anywhere">{consultationPropertyId
                      ? consultationPropertyTitle ?? "Publicación seleccionada"
                      : "Personas interesadas en tus propiedades"}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {visibleNewConsultationCount > 0 && <span className="publisher-new-count">{visibleNewConsultationCount} nuevas</span>}
                    {consultationPropertyId && (
                      <Button type="button" variant="outline" size="sm" onClick={() => setSearchParams((params) => updatePublicationSearchParams(params, { propertyId: undefined }))}>
                        Quitar filtro
                      </Button>
                    )}
                  </div>
                </div>
                <ConsultationList
                  key={consultationPropertyId}
                  consultations={consultations}
                  loading={!currentConsultationResult}
                  error={currentConsultationResult?.error ?? null}
                  emptyMessage={consultationPropertyId ? "Todavía no recibiste consultas sobre esta propiedad." : undefined}
                  onRetry={() => setConsultationRetry((value) => value + 1)}
                  publisher
                  newConsultationIds={newConsultationIds}
                  onMarkSeen={markConsultationSeen}
                />
              </section>
            )}

            {activeTab === "stats" && (
              <GeneralStatisticsTab />
            )}
          </div>
        </section>

        <AlertDialog open={Boolean(action && actionProperty)} onOpenChange={(open) => {
          if (!open && !savingAction) {
            setAction(null);
            setActionProperty(null);
            setActionError("");
          }
        }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{action === "delete" ? "¿Eliminar propiedad?" : "¿Pausar propiedad?"}</AlertDialogTitle>
              <AlertDialogDescription>
                {action === "delete"
                  ? `“${actionProperty?.title ?? "Esta propiedad"}” dejará de aparecer en el catálogo y en tus publicaciones.`
                  : `“${actionProperty?.title ?? "Esta propiedad"}” dejará de aparecer en el catálogo mientras esté pausada. Podrás reactivarla desde el menú.`}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <FieldError>{actionError}</FieldError>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={savingAction}>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                variant={action === "delete" ? "destructive" : "default"}
                disabled={savingAction}
                onClick={(event) => { event.preventDefault(); void runPropertyAction(); }}
              >
                {savingAction ? "Procesando..." : action === "delete" ? "Eliminar" : "Pausar"}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </main>
    </div>
  );
}
