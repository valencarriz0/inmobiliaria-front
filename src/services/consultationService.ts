import { apiRequest, queryString } from "./api.ts";
import { getAuthToken } from "./authStorage.ts";
import { mapConsultation, mapCreatedConsultation } from "../lib/consultation.ts";
import type { ConsultationDto, CreatedConsultation, CreatedConsultationDto } from "../types/consultation.ts";
import type { PageParams, Pagination } from "../types/pagination.ts";

export type ConsultationInput = { firstName: string; lastName: string; email: string; phone: string; message?: string };
export type ConsultationSort = "recent" | "oldest" | "property" | "new";
interface ConsultationFilters extends PageParams { q?: string; sort?: ConsultationSort; }
interface ConsultationListResponse { consultations: ConsultationDto[]; pagination: Pagination; }
interface PublisherConsultationResponse extends ConsultationListResponse {
  unreadCount: number;
  propertyUnreadCount?: number;
  propertyTitle?: string;
}
const options = () => ({ token: getAuthToken() });

export const consultationService = {
  async create(id: string, body: ConsultationInput): Promise<CreatedConsultation> {
    const response = await apiRequest<{ consultation: CreatedConsultationDto }>(`/properties/${encodeURIComponent(id)}/consultations`, { method: "POST", token: getAuthToken(), body });
    return mapCreatedConsultation(response.consultation);
  },
  async mine(filters: ConsultationFilters = {}, signal?: AbortSignal) {
    const response = await apiRequest<ConsultationListResponse>(`/users/me/consultations${queryString({ ...filters })}`, { ...options(), signal });
    return { ...response, consultations: response.consultations.map(mapConsultation) };
  },
  async publisher(filters: ConsultationFilters & { propertyId?: string } = {}, signal?: AbortSignal) {
    const response = await apiRequest<PublisherConsultationResponse>(`/publisher/consultations${queryString({ ...filters })}`, { ...options(), signal });
    return { ...response, consultations: response.consultations.map(mapConsultation) };
  },
  unreadCount(signal?: AbortSignal) {
    return apiRequest<{ unreadCount: number }>("/publisher/consultations/unread-count", { ...options(), signal });
  },
};
