export type PaywallPlan = 'yearly' | 'monthly';

export type PermissionResult = 'granted' | 'denied' | 'skipped';

export type PurchaseOutcome = 'purchased' | 'cancelled' | 'failed';

export type AnalyticsEvents = {
  onboarding_step_completed: {
    step: string;
    step_index?: number;
    answer?: string | number | boolean;
  };
  onboarding_completed: { steps_total?: number };
  permission_requested: {
    permission: string;
    result: PermissionResult;
    context?: string;
  };
  sign_in_succeeded: { provider: string; context?: string };
  sign_in_failed: { provider: string; reason?: string };
  signed_out: undefined;
  account_deleted: undefined;
  paywall_viewed: { context?: string; placement?: string };
  paywall_offer_viewed: { context?: string };
  paywall_dismissed: { context?: string; view?: string };
  paywall_decline_reason_selected: { reason: string; context?: string };
  paywall_plan_selected: {
    plan: PaywallPlan;
    placement?: string;
    context?: string;
  };
  purchase_started: {
    placement?: string;
    plan?: PaywallPlan;
    product_id?: string;
    price?: number;
    currency?: string;
  };
  paywall_purchase_result: {
    outcome: PurchaseOutcome;
    placement?: string;
    plan?: PaywallPlan;
    product_id?: string;
    price?: number;
    currency?: string;
  };
  purchase_restore_result: { restored: boolean; error?: string };
  trial_reminder_scheduled: { days_before_end: number; days_from_now: number };
  notification_opened: { url: string };
  analytics_opt_out_toggled: { opted_out: boolean };
  app_error_boundary: { message: string };
  organization_created: { kind: string; scoring_software: string };
  organization_joined: undefined;
  course_saved: { holes: number; has_rating: boolean };
  player_saved: { has_ghin: boolean; has_index: boolean };
  event_created: { holes: number };
  event_gate_hit: { events: number };
  ai_consent: { agreed: boolean };
  card_captured: { source: 'camera' | 'library' };
  card_read: { duration_ms: number };
  card_read_failed: { reason: string };
  card_reviewed: { rows: number; corrected_cells: number; flagged: number; confirmed: boolean };
  event_finalized: { cards: number; players: number };
  export_shared: { format: string; rows: number };
};

export type AnalyticsEventName = keyof AnalyticsEvents;
