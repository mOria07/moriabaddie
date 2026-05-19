import { type FormEvent, useEffect, useState } from "react";
import {
  Shield,
  Clock,
  HardDrive,
  Cloud,
  Save,
  RotateCcw,
  Wifi,
  Mail,
  Paperclip,
  Usb,
  DatabaseBackup,
  Activity,
  ShieldAlert,
  CheckCircle2,
  KeyRound,
  Settings as SettingsIcon,
  WifiOff,
  UserPlus,
} from "lucide-react";
import { GlassCard } from "@/components/defendra/Card";
import { useConnectivitySync } from "@/hooks/useConnectivitySync";
import {
  api,
  clearWorkstationLink,
  getWorkstationDeviceId,
  isElectronApp,
  isWorkstationLinked,
} from "@/services/api";

type PolicyKey =
  | "autoReconnectWifi"
  | "scanEmailBeforeOpening"
  | "scanAttachmentFiles"
  | "blockUnknownUsb"
  | "enableAutomaticBackup"
  | "enableLimpModeRecovery"
  | "isolateInfectedDevice";

type Policies = Record<PolicyKey, boolean>;

const POLICY_LABELS: { key: PolicyKey; label: string; icon: React.ReactNode }[] = [
  { key: "autoReconnectWifi",       label: "Auto reconnect trusted Wi-Fi",       icon: <Wifi className="h-4 w-4" />          },
  { key: "scanEmailBeforeOpening",  label: "Scan email before opening",           icon: <Mail className="h-4 w-4" />          },
  { key: "scanAttachmentFiles",     label: "Scan attachment files automatically", icon: <Paperclip className="h-4 w-4" />     },
  { key: "blockUnknownUsb",         label: "Block unknown USB devices",           icon: <Usb className="h-4 w-4" />           },
  { key: "enableAutomaticBackup",   label: "Enable automatic backup",             icon: <DatabaseBackup className="h-4 w-4" /> },
  { key: "enableLimpModeRecovery",  label: "Enable limp mode recovery",           icon: <Activity className="h-4 w-4" />      },
  { key: "isolateInfectedDevice",   label: "Isolate infected device automatically", icon: <ShieldAlert className="h-4 w-4" /> },
];

const STORAGE_OPTIONS = ["Cloud + Local", "Cloud Only", "Local Only", "Offsite Vault"];
const DAYS_OF_WEEK    = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const DEFAULT_POLICIES: Policies = {
  autoReconnectWifi:       true,
  scanEmailBeforeOpening:  true,
  scanAttachmentFiles:     true,
  blockUnknownUsb:         true,
  enableAutomaticBackup:   false,
  enableLimpModeRecovery:  false,
  isolateInfectedDevice:   false,
};

const cachedUser = JSON.parse(localStorage.getItem("crps_user") || "{}");

export default function SettingsPage() {
  const { online, pending } = useConnectivitySync(null);
  const desktop = isElectronApp();
  const [wsLinked, setWsLinked] = useState(() => isWorkstationLinked());

  useEffect(() => {
    const sync = () => setWsLinked(isWorkstationLinked());
    window.addEventListener("crps-workstation-linked", sync);
    window.addEventListener("crps-workstation-unlinked", sync);
    return () => {
      window.removeEventListener("crps-workstation-linked", sync);
      window.removeEventListener("crps-workstation-unlinked", sync);
    };
  }, []);

  const [policies, setPolicies]       = useState<Policies>(DEFAULT_POLICIES);
  const [backupTime, setBackupTime]   = useState("23:00");
  const [weeklyDay, setWeeklyDay]     = useState("Sunday");
  const [storageType, setStorageType] = useState("Cloud + Local");
  const [saved, setSaved]             = useState(false);

  const [invite, setInvite] = useState({
    email: "",
    full_name: "",
    password: "",
    role: "user" as "user" | "admin",
  });
  const [inviteBusy, setInviteBusy] = useState(false);
  const [inviteMsg, setInviteMsg] = useState("");
  const [inviteErr, setInviteErr] = useState("");

  const toggle = (key: PolicyKey) =>
    setPolicies((p) => ({ ...p, [key]: !p[key] }));

  const handleSave = () => {
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleReset = () => {
    setPolicies(DEFAULT_POLICIES);
    setBackupTime("23:00");
    setWeeklyDay("Sunday");
    setStorageType("Cloud + Local");
  };

  const submitInvite = async (event: FormEvent) => {
    event.preventDefault();
    setInviteErr("");
    setInviteMsg("");
    setInviteBusy(true);
    try {
      await api.post("/auth/register", {
        email: invite.email.trim(),
        full_name: invite.full_name.trim(),
        password: invite.password,
        role: invite.role,
      });
      setInviteMsg(`Account created for ${invite.email.trim()}`);
      setInvite({ email: "", full_name: "", password: "", role: "user" });
    } catch (e: unknown) {
      const detail =
        e && typeof e === "object" && "response" in e
          ? (e as { response?: { data?: { detail?: string } } }).response?.data?.detail
          : undefined;
      setInviteErr(typeof detail === "string" ? detail : "Could not create account.");
    } finally {
      setInviteBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="text-xs text-muted-foreground">
            Security policies, backup schedule and platform configuration
          </p>
        </div>
      </header>

      {desktop && (
        <GlassCard
          title="This computer"
          subtitle="Desktop app workstation link"
          icon={<HardDrive className="h-4 w-4 text-[var(--cyan)]" />}
        >
          <div className="space-y-3 text-xs">
            <p className="text-muted-foreground">
              Status:{" "}
              <span className={wsLinked ? "font-semibold text-[var(--success)]" : "font-semibold text-[var(--warning)]"}>
                {wsLinked ? "Connected to fleet" : "Not linked"}
              </span>
            </p>
            {wsLinked && (
              <p className="break-all text-[10px] text-muted-foreground">
                Device ID: {getWorkstationDeviceId() ?? "—"}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {!wsLinked && (
                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new Event("crps-open-workstation-modal"))}
                  className="rounded-xl bg-gradient-cyber px-4 py-2 text-xs font-semibold text-black transition hover:brightness-110"
                >
                  Connect this PC
                </button>
              )}
              {wsLinked && (
                <button
                  type="button"
                  onClick={() => {
                    clearWorkstationLink();
                    setWsLinked(false);
                    window.dispatchEvent(new Event("crps-open-workstation-modal"));
                  }}
                  className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-4 py-2 text-xs font-medium text-[var(--danger)] transition hover:bg-[var(--danger)]/20"
                >
                  Unlink this computer
                </button>
              )}
            </div>
          </div>
        </GlassCard>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="space-y-4">

          {/* Security Policies */}
          <GlassCard
            title="Security Policies"
            subtitle="Toggle active protection rules"
            icon={<Shield className="h-4 w-4 text-[var(--mint)]" />}
          >
            <div className="space-y-2">
              {POLICY_LABELS.map(({ key, label, icon }) => (
                <button
                  key={key}
                  onClick={() => toggle(key)}
                  className={`glass-strong group flex w-full items-center gap-3 rounded-xl px-4 py-3 text-left text-sm transition-all hover:bg-white/[0.06] ${
                    policies[key] ? "ring-1 ring-[var(--mint)]/25" : ""
                  }`}
                >
                  {/* Toggle */}
                  <div
                    className={`relative flex h-5 w-9 shrink-0 items-center rounded-full transition-all ${
                      policies[key] ? "bg-[var(--mint)]" : "bg-white/15"
                    }`}
                  >
                    <span
                      className={`absolute h-3.5 w-3.5 rounded-full bg-white shadow transition-all ${
                        policies[key] ? "left-[18px]" : "left-[3px]"
                      }`}
                    />
                  </div>
                  {/* Icon */}
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-all ${
                      policies[key]
                        ? "bg-[var(--mint)]/15 text-[var(--mint)]"
                        : "bg-white/5 text-muted-foreground"
                    }`}
                  >
                    {icon}
                  </span>
                  {/* Label */}
                  <span className={`flex-1 font-medium ${policies[key] ? "text-foreground" : "text-muted-foreground"}`}>
                    {label}
                  </span>
                  {/* Badge */}
                  <span
                    className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1 transition-all ${
                      policies[key]
                        ? "bg-[var(--mint)]/15 text-[var(--mint)] ring-[var(--mint)]/30"
                        : "bg-white/5 text-muted-foreground ring-white/10"
                    }`}
                  >
                    {policies[key] ? "ON" : "OFF"}
                  </span>
                </button>
              ))}
            </div>
          </GlassCard>

          {/* Backup Schedule */}
          <GlassCard
            title="Backup Schedule"
            subtitle="Configure automated backup timing"
            icon={<Clock className="h-4 w-4 text-[var(--cyan)]" />}
          >
            <div className="grid gap-4 sm:grid-cols-3">
              {/* Daily Backup Time */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Daily Backup Time
                </label>
                <input
                  type="time"
                  value={backupTime}
                  onChange={(e) => setBackupTime(e.target.value)}
                  className="h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20"
                />
              </div>

              {/* Weekly Full Backup */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Weekly Full Backup
                </label>
                <div className="relative">
                  <select
                    value={weeklyDay}
                    onChange={(e) => setWeeklyDay(e.target.value)}
                    className="h-10 w-full appearance-none rounded-xl border border-white/10 bg-white/5 px-3 pr-8 text-sm focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20"
                  >
                    {DAYS_OF_WEEK.map((d) => (
                      <option key={d} value={d} className="bg-[#111]">{d}</option>
                    ))}
                  </select>
                  <Clock className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>

              {/* Storage Type */}
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Storage Type
                </label>
                <div className="relative">
                  <select
                    value={storageType}
                    onChange={(e) => setStorageType(e.target.value)}
                    className="h-10 w-full appearance-none rounded-xl border border-white/10 bg-white/5 px-3 pr-8 text-sm focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20"
                  >
                    {STORAGE_OPTIONS.map((s) => (
                      <option key={s} value={s} className="bg-[#111]">{s}</option>
                    ))}
                  </select>
                  <HardDrive className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                </div>
              </div>
            </div>
          </GlassCard>

          {/* Save / Reset */}
          <div className="glass rounded-2xl px-5 py-4 flex flex-wrap items-center gap-3">
            <button
              onClick={handleSave}
              className="flex items-center gap-2 rounded-xl bg-gradient-cyber px-6 py-2.5 text-sm font-semibold text-black transition hover:brightness-110"
            >
              <Save className="h-4 w-4" /> Save Settings
            </button>
            <button
              onClick={handleReset}
              className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-6 py-2.5 text-sm font-medium text-muted-foreground transition hover:bg-white/10 hover:text-foreground"
            >
              <RotateCcw className="h-4 w-4" /> Reset
            </button>
            {saved && (
              <span className="flex items-center gap-1.5 text-xs text-[var(--success)]">
                <CheckCircle2 className="h-4 w-4" /> Settings saved successfully
              </span>
            )}
          </div>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          {/* Account */}
          <GlassCard
            title="Account"
            subtitle="Signed-in identity"
            icon={<Shield className="h-4 w-4 text-[var(--mint)]" />}
          >
            <div className="space-y-2.5 text-sm">
              <InfoRow label="Display name" value={cachedUser.full_name || "—"} />
              <InfoRow label="Email"        value={cachedUser.email    || "—"} />
              <InfoRow label="Role"         value={cachedUser.role     || "operator"} tone="mint" />
              <div className="border-t border-white/5 pt-2" />
              <p className="text-xs text-muted-foreground">
                JWT-protected access · rotate credentials via the admin backend.
              </p>
            </div>
          </GlassCard>

          {cachedUser.role === "admin" && (
            <GlassCard
              title="Create account"
              subtitle="Adds a Firestore user (password stored hashed)"
              icon={<UserPlus className="h-4 w-4 text-[var(--cyan)]" />}
            >
              <form onSubmit={submitInvite} className="space-y-3 text-sm">
                <p className="text-xs text-muted-foreground">
                  Self-sign-up is disabled after the first admin exists. Only admins can create additional users here.
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Email</span>
                    <input
                      type="email"
                      required
                      autoComplete="off"
                      value={invite.email}
                      onChange={(e) => setInvite((x) => ({ ...x, email: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20"
                      placeholder="user@company.com"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Full name</span>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={invite.full_name}
                      onChange={(e) => setInvite((x) => ({ ...x, full_name: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20"
                      placeholder="Jane Doe"
                    />
                  </label>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="space-y-1">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Password</span>
                    <input
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={invite.password}
                      onChange={(e) => setInvite((x) => ({ ...x, password: e.target.value }))}
                      className="h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20"
                      placeholder="Min. 8 characters"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] uppercase tracking-wider text-muted-foreground">Role</span>
                    <select
                      value={invite.role}
                      onChange={(e) =>
                        setInvite((x) => ({ ...x, role: e.target.value as "user" | "admin" }))
                      }
                      className="h-10 w-full appearance-none rounded-xl border border-white/10 bg-white/5 px-3 text-sm focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20"
                    >
                      <option value="user" className="bg-[#111]">User</option>
                      <option value="admin" className="bg-[#111]">Admin</option>
                    </select>
                  </label>
                </div>
                {inviteErr && (
                  <p className="text-xs text-[var(--danger)]">{inviteErr}</p>
                )}
                {inviteMsg && (
                  <p className="text-xs text-[var(--success)]">{inviteMsg}</p>
                )}
                <button
                  type="submit"
                  disabled={inviteBusy}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-cyber px-4 py-2.5 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-50 sm:w-auto"
                >
                  <UserPlus className="h-4 w-4" />
                  {inviteBusy ? "Creating…" : "Create account"}
                </button>
              </form>
            </GlassCard>
          )}

          {/* Connectivity */}
          <GlassCard
            title="Connectivity"
            subtitle="Network & offline queue"
            icon={online
              ? <Wifi className="h-4 w-4 text-[var(--success)]" />
              : <WifiOff className="h-4 w-4 text-[var(--danger)]" />}
          >
            <div className="space-y-2.5 text-sm">
              <InfoRow label="Status"             value={online ? "Online" : "Offline"} tone={online ? "mint" : "danger"} />
              <InfoRow label="Queued log entries" value={String(pending)} />
              <div className="border-t border-white/5 pt-2" />
              <p className="text-xs text-muted-foreground">
                Offline events are queued locally and synced when the connection is restored.
              </p>
            </div>
          </GlassCard>

          {/* Security hardening checklist */}
          <GlassCard
            title="Security Hardening"
            subtitle="Production checklist"
            icon={<KeyRound className="h-4 w-4 text-[var(--purple)]" />}
          >
            <ul className="space-y-2 text-xs">
              {[
                "Rotate JWT secret before promotion",
                "Restrict CORS origins to known UIs",
                "Enable TLS termination at the edge",
                "Configure database backups + immutable vault",
              ].map((item) => (
                <li key={item} className="glass-strong flex items-center gap-2 rounded-lg px-3 py-2">
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--mint)] animate-pulse-glow" />
                  {item}
                </li>
              ))}
            </ul>
          </GlassCard>

          {/* About */}
          <GlassCard
            title="About"
            subtitle="Build information"
            icon={<SettingsIcon className="h-4 w-4 text-muted-foreground" />}
          >
            <div className="space-y-2 text-xs">
              <AboutRow label="Product" value="Cyber Resilience Protection System" />
              <AboutRow label="Runtime" value="Vite + React + FastAPI" />
              <AboutRow label="Cloud"   value={<span className="inline-flex items-center gap-1"><Cloud className="h-3 w-3" /> Self-hosted</span>} />
            </div>
          </GlassCard>
        </div>
      </div>
    </div>
  );
}

/* ── sub-components ─────────────────────────────────── */

function InfoRow({ label, value, tone }: { label: string; value: string; tone?: "mint" | "danger" }) {
  const color =
    tone === "mint"   ? "text-[var(--mint)]"
    : tone === "danger" ? "text-[var(--danger)]"
    : "";
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className={`font-medium ${color}`}>{value}</span>
    </div>
  );
}

function AboutRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="glass-strong flex items-center justify-between gap-3 rounded-xl px-3 py-2">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
      <span className="text-foreground text-right">{value}</span>
    </div>
  );
}
