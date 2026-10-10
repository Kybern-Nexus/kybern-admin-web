import { apiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type ManualPaymentRequest = components["schemas"]["ManualPaymentRequest"];
export type ManualPaymentSuccess = components["schemas"]["ManualPaymentSuccess"];

/**
 * POST /v1/admin/billing/manual-payments
 * Atomically record a verified off-platform payment (bank transfer, cash, POS).
 * The external reference acts as the idempotency key.
 */
export async function recordManualPayment(
  data: ManualPaymentRequest
): Promise<ManualPaymentSuccess> {
  return await apiClient<ManualPaymentSuccess>(
    "/v1/admin/billing/manual-payments",
    {
      method: "POST",
      body: data,
    }
  );
}
