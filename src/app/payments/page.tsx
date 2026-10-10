"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import {
  recordManualPayment,
  type ManualPaymentRequest,
  type ManualPaymentSuccess,
} from "@/lib/api/billing";
import { isKybernApiError } from "@/lib/errors";
import {
  Briefcase,
  Check,
  AlertCircle,
  HelpCircle,
  ArrowRight,
  X,
  CreditCard,
  Receipt,
  RotateCcw,
  Loader2,
} from "lucide-react";

interface RecordedPaymentEntry {
  applicationId: string;
  amountMinor: number;
  source: string;
  reference: string;
  receivedAt: string;
  receiptId: string;
  paymentStatus: string;
  replayed: boolean;
}

function formatMoney(amountMinor: number) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export default function ManualPaymentsPage() {
  const { isAuthenticated } = useAuth();

  const [paymentsLog, setPaymentsLog] = React.useState<RecordedPaymentEntry[]>([]);
  const [toastMessage, setToastMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  // Form State
  const [applicationId, setApplicationId] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [source, setSource] = React.useState<"bank_transfer" | "cash" | "pos" | "other">(
    "bank_transfer"
  );
  const [reference, setReference] = React.useState("");
  const [receivedAt, setReceivedAt] = React.useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [verified, setVerified] = React.useState(false);

  // Confirmation modal
  const [pendingPayment, setPendingPayment] = React.useState<{
    applicationId: string;
    amountMinor: number;
    source: "bank_transfer" | "cash" | "pos" | "other";
    reference: string;
    receivedAt: string;
  } | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const recordMutation = useMutation({
    mutationFn: async (payload: ManualPaymentRequest) => {
      return await recordManualPayment(payload);
    },
    onSuccess: (res, variables) => {
      const data = res.data;
      const newEntry: RecordedPaymentEntry = {
        applicationId: variables.applicationId,
        amountMinor: variables.amountMinor,
        source: variables.source,
        reference: variables.externalReference,
        receivedAt: variables.receivedAt,
        receiptId: data.receiptId,
        paymentStatus: data.paymentStatus,
        replayed: data.replayed,
      };

      setPaymentsLog((prev) => [newEntry, ...prev]);
      setPendingPayment(null);
      setApplicationId("");
      setAmount("");
      setReference("");
      setVerified(false);
      setErrorMessage(null);

      if (data.replayed) {
        showToast("Payment replayed (existing reference was already committed).");
      } else {
        showToast(`Payment recorded. Receipt #${data.receiptId.slice(0, 8)}`);
      }
    },
    onError: (err) => {
      if (isKybernApiError(err)) {
        setErrorMessage(err.message || "Failed to record manual payment.");
      } else {
        setErrorMessage("An unexpected error occurred.");
      }
    },
  });

  const handleReviewPayment = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanAppId = applicationId.trim();
    const cleanRef = reference.trim();
    const numericAmount = parseFloat(amount);

    if (!cleanAppId) {
      setErrorMessage("Application UUID is required.");
      return;
    }
    if (isNaN(numericAmount) || numericAmount <= 0) {
      setErrorMessage("A positive tuition payment amount is required.");
      return;
    }
    if (!cleanRef) {
      setErrorMessage("External bank reference / transaction reference is required.");
      return;
    }
    if (!verified) {
      setErrorMessage("You must certify that funds have been verified in the company bank account.");
      return;
    }

    setPendingPayment({
      applicationId: cleanAppId,
      amountMinor: Math.round(numericAmount * 100),
      source,
      reference: cleanRef,
      receivedAt: new Date(receivedAt).toISOString(),
    });
  };

  const handleConfirmPayment = () => {
    if (!pendingPayment) return;
    recordMutation.mutate({
      applicationId: pendingPayment.applicationId,
      amountMinor: pendingPayment.amountMinor,
      source: pendingPayment.source,
      externalReference: pendingPayment.reference,
      receivedAt: pendingPayment.receivedAt,
    });
  };

  return (
    <div className="stack">
      {toastMessage && (
        <div className="toast" role="status">
          {toastMessage}
        </div>
      )}

      {/* Page Title */}
      <div className="between wrap pagehead">
        <div>
          <span className="eyebrow">BILLING &middot; MANUAL PAYMENTS</span>
          <h1>Record off-platform payments.</h1>
          <p>Capture verified bank transfers, cash, or POS receipts against student applications.</p>
        </div>
      </div>

      {errorMessage && (
        <div className="banner error text-xs flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      <div className="columns">
        {/* Payment Entry Form Card */}
        <section className="card">
          <div className="cardhead">
            <h2>Record verified payment</h2>
            <p className="small muted mt-1">Record only after confirming receipt of funds in company account.</p>
          </div>

          <form onSubmit={handleReviewPayment} className="pad space-y-4">
            <div>
              <label className="small muted block mb-1">
                Application UUID <span className="text-red">*</span>
              </label>
              <input
                type="text"
                className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm mono"
                placeholder="e.g. 550e8400-e29b-41d4-a716-446655440000"
                value={applicationId}
                onChange={(e) => setApplicationId(e.target.value)}
                required
              />
              <span className="small muted text-[11px] mt-1 block">
                Found in Academy learner application records.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="small muted block mb-1">
                  Amount (NGN) <span className="text-red">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                  placeholder="e.g. 150000.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className="small muted block mb-1">Payment source</label>
                <select
                  className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                  value={source}
                  onChange={(e) =>
                    setSource(e.target.value as "bank_transfer" | "cash" | "pos" | "other")
                  }
                >
                  <option value="bank_transfer">Direct bank transfer</option>
                  <option value="pos">POS terminal</option>
                  <option value="cash">Cash deposit</option>
                  <option value="other">Other verified transfer</option>
                </select>
              </div>
            </div>

            <div>
              <label className="small muted block mb-1">
                External bank reference <span className="text-red">*</span>
              </label>
              <input
                type="text"
                className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm mono"
                placeholder="e.g. NIP-REF-20261005-9921"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                required
              />
              <span className="small muted text-[11px] mt-1 block">
                Unique reference acts as an idempotency key to prevent double recording.
              </span>
            </div>

            <div>
              <label className="small muted block mb-1">Date & time received</label>
              <input
                type="datetime-local"
                className="w-full p-2.5 rounded-control border border-border-default bg-surface-field text-sm"
                value={receivedAt}
                onChange={(e) => setReceivedAt(e.target.value)}
                required
              />
            </div>

            <div className="pt-2">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-muted">
                <input
                  type="checkbox"
                  checked={verified}
                  onChange={(e) => setVerified(e.target.checked)}
                  className="mt-0.5 rounded border-border-default"
                />
                <span>
                  I certify that I have verified receipt of this exact credit in the Kybern bank statement.
                </span>
              </label>
            </div>

            <div className="flex justify-end pt-3">
              <button
                type="submit"
                disabled={!verified || !applicationId.trim() || !reference.trim() || !amount}
                className="btn primary"
              >
                <span>Review & record payment</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </section>

        {/* Audit & Guidelines Card */}
        <section className="card pad space-y-4">
          <h2>Audit & compliance policy</h2>
          <p className="small muted">
            Every recorded manual payment commits atomically with an outbox event to update enrollment billing statements.
          </p>

          <div className="space-y-3 text-xs leading-relaxed text-muted">
            <div className="p-3 rounded-control bg-surface-subtle border border-border-default space-y-1">
              <b className="text-text-primary block">1. Idempotency by Reference</b>
              <p>
                Submitting the same external reference twice will safely replay the receipt rather than creating a duplicate credit transaction.
              </p>
            </div>

            <div className="p-3 rounded-control bg-surface-subtle border border-border-default space-y-1">
              <b className="text-text-primary block">2. Automatic Restriction Removal</b>
              <p>
                If the enrollment was payment-locked, recording a qualifying payment or balance clears the lock automatically.
              </p>
            </div>

            <div className="p-3 rounded-control bg-surface-subtle border border-border-default space-y-1">
              <b className="text-text-primary block">3. Immutable Accounting</b>
              <p>
                Manual payments cannot be deleted. Any adjustments require formal reversal entries.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Recorded Payments Session Log */}
      <div className="card">
        <div className="cardhead between">
          <div>
            <h2>Payments recorded this session</h2>
            <p className="muted small mt-1">Receipts committed to platform accounting during this window.</p>
          </div>
        </div>

        <div className="tablewrap">
          <table>
            <thead>
              <tr>
                <th>Receipt ID</th>
                <th>Application</th>
                <th>Amount</th>
                <th>Source</th>
                <th>Reference</th>
                <th>Status</th>
                <th>Received</th>
              </tr>
            </thead>
            <tbody>
              {paymentsLog.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-muted">
                    No manual payments recorded in this operational session.
                  </td>
                </tr>
              ) : (
                paymentsLog.map((p, idx) => (
                  <tr key={idx} className="hover:bg-surface-subtle/50 transition-colors">
                    <td className="mono text-xs font-semibold">
                      #{p.receiptId.slice(0, 8)}
                    </td>
                    <td className="mono text-xs text-muted">
                      {p.applicationId.slice(0, 8)}...
                    </td>
                    <td className="font-semibold">{formatMoney(p.amountMinor)}</td>
                    <td className="capitalize">{p.source.replace("_", " ")}</td>
                    <td className="mono text-xs">{p.reference}</td>
                    <td>
                      <span className="pill green small text-[10px]">
                        {p.paymentStatus}
                      </span>
                      {p.replayed && (
                        <span className="pill blue small text-[10px] ml-1">Replayed</span>
                      )}
                    </td>
                    <td className="small text-muted">
                      {new Date(p.receivedAt).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal */}
      {pendingPayment && (
        <div className="modal-backdrop">
          <div className="card modal-card p-6 max-w-md w-full space-y-4">
            <div className="between">
              <h2>Confirm manual payment</h2>
              <button
                type="button"
                onClick={() => setPendingPayment(null)}
                className="iconbtn"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-muted">
              Are you sure you want to commit this transaction to the billing ledger?
            </p>

            <div className="p-4 rounded-card bg-surface-subtle border border-border-default text-xs space-y-2">
              <div className="between">
                <span className="muted">Application:</span>
                <span className="mono">{pendingPayment.applicationId}</span>
              </div>
              <div className="between">
                <span className="muted">Amount:</span>
                <b className="text-sm font-semibold">{formatMoney(pendingPayment.amountMinor)}</b>
              </div>
              <div className="between">
                <span className="muted">Source:</span>
                <span className="capitalize">{pendingPayment.source.replace("_", " ")}</span>
              </div>
              <div className="between">
                <span className="muted">Reference:</span>
                <span className="mono">{pendingPayment.reference}</span>
              </div>
            </div>

            <div className="between pt-2">
              <button
                type="button"
                className="btn"
                onClick={() => setPendingPayment(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={recordMutation.isPending}
                className="btn primary"
                onClick={handleConfirmPayment}
              >
                {recordMutation.isPending ? "Recording payment..." : "Confirm & record"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
