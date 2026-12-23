import type { components } from "../../../../../api-schema";

type S = components["schemas"];

export type EnablerRow = S["Sawiha.Services.DTO.Enablers.EnablerDetailModel"];
export type EnablerOverview =
  S["Sawiha.Services.DTO.AdminEnablerModels.AdminEnablerOverviewModel"];
export type SubscriptionRow =
  S["Sawiha.Services.DTO.AdminSubscriptionModels.AdminSubscriptionListModel"];
export type SubscriptionDetails =
  S["Sawiha.Services.DTO.AdminSubscriptionModels.AdminSubscriptionDetailsModel"];
export type AuditEntry =
  S["Sawiha.Services.DTO.AdminSubscriptionModels.AdminSubscriptionAuditModel"];
export type SubscriptionFeature =
  S["Sawiha.Services.DTO.AdminSubscriptionModels.AdminSubscriptionFeatureModel"];
export type SeatRow =
  S["Sawiha.Services.DTO.AdminJuniorSubscriptionModels.AdminJuniorAssignmentModel"];
export type LookupItem = S["Sawiha.Services.DTO.Enablers.EnablerLookupModel"];
export type Payment =
  S["Sawiha.Services.DTO.AdminPaymentModels.AdminPaymentModel"];
