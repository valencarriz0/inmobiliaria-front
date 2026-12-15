import type { Pagination } from "./pagination.ts";
import type { Currency, OperationType, PropertyType, PublicationStatus } from "./property";
import type { StatisticsPeriod } from "../lib/statistics";
import type { PropertyModerationReason } from "../constants/property-moderation";
import type { PublisherApplication } from "./publisher-application";
import type { PublicationActivity, PublisherPropertyDto, PropertyHistoryEntry } from "./publisher-property";
import type { AuthUser, PublisherProfile } from "./user";
export type { Pagination } from "./pagination.ts";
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
  pagination: Pagination;
  user: AdminUserDetail;
  pendingPublisherApplication: Pick<PublisherApplication, "id" | "createdAt"> | null;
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
  | { action: "publisher_application_rejected"; details: { rejectionReason: string | null } }
);
export interface AdminProperty extends AdminPropertyState {
  publisherId: string;
  publisher: PublisherPropertyDto["publisher"];
  publisherCanPublish: boolean;
}
export interface AdminListedProperty extends AdminProperty { activity?: PublicationActivity; }
export type AdminPropertyState = Omit<PublisherPropertyDto, "publisher"> & {
  operationType: OperationType;
  currency: Currency;
  publicationStatus: PublicationStatus;
};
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
export interface AdminPropertyModeration {
  reason: PropertyModerationReason;
  observations?: string;
}
export type { PropertyHistoryEntry };

export type AdminStatisticsPeriod = StatisticsPeriod;

export interface AdminPendingRequestsCut {
  daysAgo: number;
  pending: number;
  delayed: number;
}

export interface AdminCityConsultations {
  label: string;
  cityId: string;
  city: string;
  province: string;
  viewed: number;
  consulted: number;
  rate: number;
}

export interface AdminStatistics {
  pagination: Pagination;
  pendingRequests: AdminPendingRequestsCut[];
  publisherActivation: { evaluated: number; published: number; rate: number | null; change: number | null };
  consultations: { viewed: number; consulted: number; rate: number | null; change: number | null };
  cities: AdminCityConsultations[];
}
