import {
  AUDIT_ACTION_LABEL,
  formatApiDateTime,
  SUBSCRIPTION_STATUS_META,
} from "@lib";
import { History } from "lucide-react";
import type { AuditEntry } from "../../_shared/types";

const statusLabel = (s?: number) =>
  (s && SUBSCRIPTION_STATUS_META[s]?.label) || "Unknown";

/** Newest first, as returned by the API. */
export const AuditHistory = ({ entries }: { entries: AuditEntry[] }) => {
  if (entries.length === 0)
    return <p className="text-sm text-gray-500">No history yet.</p>;

  return (
    <ol className="space-y-4">
      {entries.map((e) => {
        const statusChanged = e.oldStatus !== e.newStatus;
        const endChanged = e.oldEndDate !== e.newEndDate;
        return (
          <li key={e.id} className="flex gap-3">
            <div className="mt-1 size-8 rounded-full bg-blue-main/10 text-blue-main flex items-center justify-center flex-shrink-0">
              <History className="size-4" />
            </div>
            <div className="space-y-1 text-sm">
              <p className="font-bold text-gray-900">
                {(e.action && AUDIT_ACTION_LABEL[e.action]) || "Change"}
              </p>
              <p className="text-gray-500">
                {/* actorId null = Stripe or an automatic job */}
                {e.actorId == null ? "System" : e.actorName || "Unknown"} ·{" "}
                {formatApiDateTime(e.creationDate)}
              </p>
              {statusChanged && (
                <p className="text-gray-700">
                  Status: {statusLabel(e.oldStatus)} →{" "}
                  {statusLabel(e.newStatus)}
                </p>
              )}
              {endChanged && (
                <p className="text-gray-700">
                  End date: {formatApiDateTime(e.oldEndDate)} →{" "}
                  {formatApiDateTime(e.newEndDate)}
                </p>
              )}
              {e.reason && <p className="text-gray-600 italic">“{e.reason}”</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
};
