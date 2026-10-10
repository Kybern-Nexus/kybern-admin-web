"use client";
import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, LoaderCircle, UserRound } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { KybernApiError } from "@/lib/errors";
import {
  getAccountProfile,
  replaceAccountProfile,
  profileQueryKey,
  type ProfileInput,
} from "@/lib/api/profile";

export function ProfileEditor() {
  const { user } = useAuth();
  const cache = useQueryClient();
  const key = [...profileQueryKey, user?.id];
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getAccountProfile(signal),
    enabled: Boolean(user),
    retry: false,
  });
  const [draft, setDraft] = useState<ProfileInput | null>(null);
  const [saved, setSaved] = useState(false);
  const [discard, setDiscard] = useState(false);
  const profile = query.data?.data;
  const values = draft ?? {
    firstName: profile?.firstName ?? "",
    lastName: profile?.lastName ?? "",
    displayName: profile?.displayName ?? "",
    expectedVersion: profile?.version ?? 0,
  };
  const dirty = Boolean(
    draft &&
    profile &&
    (draft.firstName !== profile.firstName ||
      draft.lastName !== profile.lastName ||
      draft.displayName !== profile.displayName),
  );
  const mutation = useMutation({
    mutationFn: replaceAccountProfile,
    retry: false,
    onSuccess: (result) => {
      cache.setQueryData(key, result);
      setDraft(null);
      setSaved(true);
      setDiscard(false);
    },
  });
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  function change(
    field: "firstName" | "lastName" | "displayName",
    value: string,
  ) {
    setDraft({ ...values, [field]: value });
    setSaved(false);
    setDiscard(false);
    mutation.reset();
  }
  function reset() {
    setDraft(null);
    setDiscard(false);
    setSaved(false);
    mutation.reset();
  }
  const error = mutation.error;
  const conflict = error instanceof KybernApiError && error.status === 409;
  const forbidden =
    query.error instanceof KybernApiError && query.error.status === 403;
  const valid = [values.firstName, values.lastName, values.displayName].every(
    (value) => value.trim().length > 0 && !/[\u0000-\u001f\u007f]/.test(value),
  );
  if (!user) return null;
  return (
    <section
      aria-labelledby="profile-editor-title"
      className="rounded-xl border border-border-default bg-surface-raised p-4 sm:p-6"
    >
      <div className="mb-6 flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-border-default bg-surface-subtle">
          <UserRound size={20} />
        </span>
        <div>
          <h2
            id="profile-editor-title"
            className="text-base font-bold text-text-primary"
          >
            Personal details
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-text-secondary">
            Choose the name you use in your Kybern account.
          </p>
        </div>
      </div>
      {query.isPending ? (
        <div
          role="status"
          aria-label="Loading personal details"
          className="space-y-4 motion-safe:animate-pulse"
        >
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-12 rounded-lg bg-surface-subtle" />
          ))}
        </div>
      ) : query.isError ? (
        <div role="alert">
          <p className="text-sm text-text-secondary">
            {forbidden
              ? "Your account cannot access personal details right now. Contact support if this continues."
              : "We couldn’t load your personal details. Please try again."}
          </p>
          {!forbidden && (
            <button
              type="button"
              className="profile-button mt-4"
              onClick={() => void query.refetch()}
            >
              Try again
            </button>
          )}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (dirty && valid && !mutation.isPending) mutation.mutate(values);
          }}
        >
          {profile?.version === 0 && (
            <p className="mb-5 rounded-lg border border-border-default bg-surface-subtle p-3 text-sm text-text-secondary">
              Add your name to complete your account profile.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                {
                  id: "firstName",
                  label: "First name",
                  max: 100,
                  autocomplete: "given-name",
                },
                {
                  id: "lastName",
                  label: "Last name",
                  max: 100,
                  autocomplete: "family-name",
                },
                {
                  id: "displayName",
                  label: "Display name",
                  max: 160,
                  autocomplete: "nickname",
                },
              ] as const
            ).map((field) => (
              <label
                key={field.id}
                className={field.id === "displayName" ? "sm:col-span-2" : ""}
              >
                <span className="mb-2 block text-sm font-semibold text-text-primary">
                  {field.label}
                </span>
                <input
                  className="profile-input"
                  autoComplete={field.autocomplete}
                  required
                  maxLength={field.max}
                  value={values[field.id]}
                  disabled={mutation.isPending}
                  onChange={(e) => change(field.id, e.target.value)}
                  aria-describedby={
                    field.id === "displayName"
                      ? "profile-display-help"
                      : undefined
                  }
                />
              </label>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <p id="profile-display-help" className="text-xs text-text-muted">
              Your preferred name for account screens.
            </p>
            <button
              type="button"
              className="profile-button"
              disabled={
                mutation.isPending ||
                !values.firstName.trim() ||
                !values.lastName.trim()
              }
              onClick={() =>
                change(
                  "displayName",
                  `${values.firstName.trim()} ${values.lastName.trim()}`,
                )
              }
            >
              Use first and last name
            </button>
          </div>
          <p className="mt-5 text-xs leading-relaxed text-text-muted">
            Your sign-in email, submitted application details and graduation
            records are managed separately.
          </p>
          {mutation.isError && (
            <div
              role="alert"
              className="mt-4 rounded-lg border border-border-default bg-surface-subtle p-3 text-sm text-text-secondary"
            >
              <p>
                {conflict
                  ? "Your profile changed in another session. Your edits are still here. Load the saved version before trying again."
                  : error instanceof KybernApiError && error.status === 429
                    ? "Too many attempts. Wait a little before trying again."
                    : error instanceof KybernApiError && error.status === 403
                      ? "Your account cannot save profile changes right now."
                      : "We couldn’t save your details. Your edits are still here. Check the fields and try again."}
              </p>
              {conflict && (
                <button
                  type="button"
                  className="profile-button mt-3"
                  onClick={() => setDiscard(true)}
                >
                  Reload saved profile
                </button>
              )}
            </div>
          )}
          {discard && (
            <div
              className="mt-4 rounded-lg border border-border-default p-3"
              role="group"
              aria-label="Discard profile edits"
            >
              <p className="mb-3 text-sm text-text-secondary">
                Discard your unsaved edits and load your saved profile?
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="profile-button"
                  onClick={() => setDiscard(false)}
                >
                  Keep editing
                </button>
                <button
                  type="button"
                  className="profile-button"
                  onClick={() => {
                    reset();
                    void query.refetch();
                  }}
                >
                  Discard edits
                </button>
              </div>
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-border-default pt-4">
            <button
              type="submit"
              disabled={!dirty || !valid || mutation.isPending || conflict}
              className="profile-button profile-button-primary"
            >
              {mutation.isPending && (
                <LoaderCircle className="motion-safe:animate-spin" size={16} />
              )}
              {mutation.isPending ? "Saving…" : "Save changes"}
            </button>
            <button
              type="button"
              disabled={!dirty || mutation.isPending}
              className="profile-button"
              onClick={() => setDiscard(true)}
            >
              Cancel
            </button>
            <span
              role="status"
              aria-live="polite"
              className="flex items-center gap-1 text-xs text-text-secondary"
            >
              {saved ? (
                <>
                  <Check size={14} />
                  Profile saved.
                </>
              ) : dirty ? (
                "Unsaved changes"
              ) : (
                ""
              )}
            </span>
          </div>
        </form>
      )}
    </section>
  );
}
