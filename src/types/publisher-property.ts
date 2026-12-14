import type { Property } from "./property.ts";
import type { PublicPropertyDetailDto } from "./public-property.ts";
import type { AuthUser } from "./user.ts";
import type { PropertyModerationReason } from "../constants/property-moderation.ts";

export type PublisherProperty = Omit<Property, "publisherId"> & {
  activity?: PublicationActivity | null;
  pausedByAdmin: boolean;
};
export interface PublicationActivity {
  views: number;
  consultations: number;
}
export interface PublisherPropertyDto extends PublicPropertyDetailDto {
  activity?: PublicationActivity | null;
	pausedByAdmin?: boolean;
	country?: string | null;
	publicationStatus: string;
	updatedAt: string;
}
export type PropertyHistoryValue = string | number | boolean | null | string[];
export type PropertyHistoryData = Record<string, PropertyHistoryValue>;
export type PropertyHistoryEntry = {
  id: string;
  action: "created" | "updated" | "paused" | "reactivated" | "deleted";
  createdAt: string;
  previousData: PropertyHistoryData | null;
  newData: PropertyHistoryData | null;
  reason: PropertyModerationReason | "property" | "publishing_revoked" | null;
  observations: string | null;
  actor?: Pick<AuthUser, "id" | "firstName" | "lastName"> | null;
};
