import { useVault } from "../context/VaultContext";

export function Toast() {
  const { toast } = useVault();

  return (
    <div
      className={`toast ${toast.visible ? "show" : ""} ${toast.isError ? "is-error" : ""}`}
      role="status"
      aria-live="polite"
    >
      {toast.message}
    </div>
  );
}
