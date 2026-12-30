// Account-switch guard modal. Shown when a Google account signs in on
// a device whose local library is non-empty and not known to belong to
// that account. Sync is paused behind this modal: nothing merges,
// uploads, or downloads until the user picks one of the three options.
import { AlertTriangle, Merge, RefreshCcw, X } from "lucide-react";
import { useState } from "react";
import { useVault } from "../context/VaultContext";
import type { AccountSwitchChoice } from "../utils/accountSafety";
import { ModalShell } from "./MotionPrimitives";

export function AccountSwitchModal() {
  const { pendingAccountSwitch, resolveAccountSwitch } = useVault();
  const [resolving, setResolving] = useState<AccountSwitchChoice | null>(null);

  if (!pendingAccountSwitch) return null;

  const { user, reason, localCounts } = pendingAccountSwitch;
  const accountLabel = user.displayName || user.email || "this Google account";
  const localSummary = [
    localCounts.collection > 0
      ? `${localCounts.collection} collection game${localCounts.collection === 1 ? "" : "s"}`
      : null,
    localCounts.journal > 0
      ? `${localCounts.journal} journal entr${localCounts.journal === 1 ? "y" : "ies"}`
      : null,
    localCounts.customGames > 0
      ? `${localCounts.customGames} custom game${localCounts.customGames === 1 ? "" : "s"}`
      : null,
  ]
    .filter(Boolean)
    .join(", ");

  const choose = async (choice: AccountSwitchChoice) => {
    if (resolving) return;
    setResolving(choice);
    try {
      await resolveAccountSwitch(choice);
    } finally {
      setResolving(null);
    }
  };

  return (
    <ModalShell
      open
      onClose={() => void choose("cancel")}
      labelledBy="accountSwitchTitle"
      cardClassName="modal-card"
    >
      <div className="modal-heading">
        <div>
          <p className="section-kicker danger-kicker">
            <AlertTriangle size={13} aria-hidden="true" /> Sync paused
          </p>
          <h2 id="accountSwitchTitle">Different account, existing library</h2>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={() => void choose("cancel")}
          aria-label="Cancel sign-in"
          disabled={resolving !== null}
        >
          <X size={18} />
        </button>
      </div>

      <p className="danger-modal-copy">
        You signed in as <strong>{accountLabel}</strong>
        {user.email && user.displayName ? ` (${user.email})` : ""}, but this
        device already has a library
        {localSummary ? ` (${localSummary})` : ""}{" "}
        {reason === "different-owner"
          ? "that belongs to a different account."
          : "whose account GameVault cannot confirm."}{" "}
        Nothing has been merged or uploaded yet. What should happen?
      </p>

      <div className="account-switch-choices">
        <button
          type="button"
          className="account-switch-choice"
          onClick={() => void choose("merge")}
          disabled={resolving !== null}
        >
          <Merge size={17} aria-hidden="true" />
          <span>
            <strong>
              {resolving === "merge"
                ? "Merging…"
                : "Merge into this account"}
            </strong>
            <small>
              Combine this device's library with {accountLabel}'s cloud
              library and sync the result. Nothing is deleted.
            </small>
          </span>
        </button>

        <button
          type="button"
          className="account-switch-choice"
          onClick={() => void choose("start-fresh")}
          disabled={resolving !== null}
        >
          <RefreshCcw size={17} aria-hidden="true" />
          <span>
            <strong>
              {resolving === "start-fresh"
                ? "Loading cloud library…"
                : "Start fresh on this device"}
            </strong>
            <small>
              Erase this device's library (including its safety copy) and
              load {accountLabel}'s cloud library instead. The cloud copy
              is not changed.
            </small>
          </span>
        </button>
      </div>

      <div className="modal-actions">
        <button
          type="button"
          className="text-button"
          onClick={() => void choose("cancel")}
          disabled={resolving !== null}
        >
          {resolving === "cancel" ? "Signing out…" : "Cancel (sign out)"}
        </button>
      </div>
    </ModalShell>
  );
}
