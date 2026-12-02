import type { Currency, OperationType, PropertyCondition, PropertyType } from "./property";
import type { StatisticsPeriod } from "../lib/statistics";
import type { PublicationActivity, PublisherPropertyDto, PropertyHistoryEntry } from "./publisher-property";
export interface Pagination { page: number; limit: number; total: number; totalPages: number; }
export interface AdminUser { id: string; firstName: string; lastName: string; email: string; phone: string | null; role: "interested" | "publisher"; accountStatus: "active" | "disabled"; createdAt: string; }
export type AdminUserSort = "recent" | "oldest" | "alphabetical";
export interface AdminProperty extends PublisherPropertyDto { publisherId: string; operationType: OperationType; currency: Currency; publicationStatus: "active" | "paused" | "deleted"; }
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
