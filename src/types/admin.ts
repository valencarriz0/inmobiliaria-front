import type { Currency, OperationType, PropertyCondition, PropertyType } from "./property";
import type { StatisticsPeriod } from "../lib/statistics";
import type { PublicationActivity, PublisherPropertyDto, PropertyHistoryEntry } from "./publisher-property";
import type { AuthUser, PublisherProfile } from "./user";
export interface Pagination { page: number; limit: number; total: number; totalPages: number; }
export type AdminUser = AuthUser;
export interface AdminListedUser extends AdminUser {
  publisherProfile: Omit<PublisherProfile, "taxId"> | null;
}
export type AdminUserSort = "recent" | "oldest" | "alphabetical";
export interface AdminUserFilters {
  id?: string;
  q?: string;
  role?: AdminUser["role"];
  status?: AdminUser["accountStatus"];
  registeredFrom?: string;
  registeredTo?: string;
  sort?: AdminUserSort;
  page?: string;
  limit?: string;
}
export type AdminUserDetail = Omit<AdminListedUser, "publisherProfile"> & { publisherProfile: PublisherProfile | null };
export interface AdminUserDetailResponse {
  user: AdminUserDetail;
  publisherStats: {
    activeProperties: number;
    pausedProperties: number;
    totalViews: number;
    totalConsultations: number;
    totalFavorites: number;
  } | null;
  publications: Array<{
    id: string;
    title: string;
    publicationStatus: "active" | "paused";
    city: string | null;
    province: string | null;
    views: number;
    consultations: number;
    favorites: number;
  }>;
}
export type ProfileCorrectionField = "name" | "email" | "phone" | "taxId" | "agencyName";
export interface ProfileCorrectionRequest { fields: ProfileCorrectionField[]; reason: string; }
export type PublisherRevocationReason = "inappropriate_information_or_conduct" | "granted_by_error" | "other";
export interface PublisherRevocationRequest {
  reason: PublisherRevocationReason;
  otherReason?: string;
  observations?: string;
}
export type AdminUserHistoryEntry = {
  id: string;
  admin: Pick<AuthUser, "id" | "firstName" | "lastName">;
  createdAt: string;
} & (
  | { action: "disabled" | "reactivated" | "password_reset_requested"; details: null }
  | { action: "correction_requested"; details: ProfileCorrectionRequest | null }
  | { action: "publishing_revoked"; details: (Omit<PublisherRevocationRequest, "reason"> & { reason: PublisherRevocationReason | "user_request" }) | null }
);
export interface AdminProperty extends PublisherPropertyDto { publisherId: string; operationType: OperationType; currency: Currency; publicationStatus: "active" | "paused" | "deleted"; }
export interface AdminListedProperty extends AdminProperty { activity?: PublicationActivity; }
export type AdminUpdatedProperty = Omit<AdminProperty, "publisherId" | "publisher">;
export interface AdminPropertyDetailResponse {
  property: AdminProperty;
  activity?: PublicationActivity;
}
export type AdminPropertySort = "recent" | "oldest" | "updated";
export interface AdminPublicationFilters {
  q: string;
  status: AdminProperty["publicationStatus"] | "all";
  operationType: OperationType | "";
  propertyType: PropertyType | "";
  publisherId: string;
  cityId: string;
  provinceId: string;
}
export interface AdminPropertyUpdate {
  title?: string;
  description?: string;
  operationType?: OperationType;
  propertyType?: PropertyType;
  price?: number | string;
  currency?: Currency;
  cityId?: string;
  street?: string | null;
  streetNumber?: string | null;
  totalArea?: number;
  rooms?: number;
  bedrooms?: number | null;
  bathrooms?: number | null;
  age?: number | null;
  propertyCondition?: PropertyCondition | null;
  acceptsPets?: boolean | null;
  garage?: number | null;
  expenses?: number | null;
  taxes?: number | null;
  commissions?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  serviceCodes?: readonly string[];
  amenityCodes?: readonly string[];
}
export type { PropertyHistoryEntry };

export type AdminStatisticsPeriod = StatisticsPeriod;

export interface AdminPendingRequestsCut {
  daysAgo: number;
  pending: number;
  delayed: number;
}

export interface AdminCityConsultations {
  cityId: string;
  city: string;
  province: string;
  viewed: number;
  consulted: number;
  rate: number;
}

export interface AdminStatistics {
  pendingRequests: AdminPendingRequestsCut[];
  publisherActivation: { evaluated: number; published: number; rate: number | null; change: number | null };
  consultations: { viewed: number; consulted: number; rate: number | null; change: number | null };
  cities: AdminCityConsultations[];
}
