import type { Currency, OperationType, PropertyCondition, PropertyType } from "./property.ts";

import type { Pagination } from "./pagination.ts";

export type PublicPropertyType = PropertyType;
export type PublicPropertySort = "newest" | "price_asc" | "price_desc";

export interface PublicPropertyLocation {
  cityId?: string;
  city?: string;
  provinceId?: string;
  province?: string;
  street?: string;
  number?: string;
}

export interface PublicPropertySummary {
  isFavorite?: boolean;
  isOwned?: boolean;
  id: string;
  title: string;
  description: string;
  operationType: OperationType;
  propertyType: PublicPropertyType;
  price: number;
  currency: Currency;
  location: PublicPropertyLocation;
  totalArea: number;
  rooms: number;
  bedrooms?: number;
  bathrooms?: number;
  age?: number;
  propertyCondition?: PropertyCondition;
  acceptsPets?: boolean;
  garage?: number;
  expenses?: number;
  taxes?: number;
  commissions?: number;
  latitude: number | null;
  longitude: number | null;
  images: string[];
  createdAt: string;
}

export interface PublicPropertyPublisher {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  publisherType?: "individual" | "agency";
  agencyName?: string;
}

export interface PublicPropertyDetail extends PublicPropertySummary {
  services: string[];
  amenities: string[];
  canConsult: boolean;
  publisher?: PublicPropertyPublisher;
}

export type PublicPropertyPagination = Pagination;

export interface PublicPropertyListResult {
  properties: PublicPropertySummary[];
  pagination: PublicPropertyPagination;
}

export interface PublicPropertyLocationDto {
  city: { id: string; name: string } | null;
  province: { id: string; name: string } | null;
}

export interface PublicPropertySummaryDto extends PublicPropertyLocationDto {
  isFavorite?: boolean;
  isOwned?: boolean;
  id: string;
  title: string;
  description: string;
  operationType: string;
  propertyType: string;
  price: string | number;
  currency: string;
  street: string | null;
  streetNumber: string | null;
  totalArea: string | number;
  rooms: string | number;
  bedrooms: string | number | null;
  bathrooms: string | number | null;
  age: string | number | null;
  propertyCondition: string | null;
  acceptsPets: boolean | null;
  garage: string | number | null;
  expenses: string | number | null;
  taxes: string | number | null;
  commissions: string | number | null;
  latitude: string | number | null;
  longitude: string | number | null;
  images: string[];
  createdAt: string;
}

export interface PublicPropertyDetailDto extends PublicPropertySummaryDto {
  services: { id: string; code: string; name: string }[];
  amenities: { id: string; code: string; name: string }[];
  canConsult?: boolean;
  publisher?: {
    firstName?: string | null;
    lastName?: string | null;
    email?: string | null;
    phone?: string | null;
    publisherType?: string | null;
    agencyName?: string | null;
  } | null;
}

export interface PublicPropertyListResponseDto {
  properties: PublicPropertySummaryDto[];
  pagination: PublicPropertyPagination;
}

export interface PublicPropertyDetailResponseDto { property: PublicPropertyDetailDto; }

export interface PropertyViewHistoryItemDto {
  property: PublicPropertyDetailDto;
  lastViewedAt: string;
}

export interface PropertyViewHistoryResponseDto {
  history: PropertyViewHistoryItemDto[];
  pagination: PublicPropertyPagination;
}

export interface PropertyViewHistoryItem {
  property: PublicPropertyDetail;
  lastViewedAt: string;
}
