import { useState } from "react";
import {
  DatabaseBackup,
  Server,
  RefreshCw,
  RotateCcw,
  Download,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Layers,
  HardDrive,
  CloudUpload,
  Trash2,
} from "lucide-react";
import { GlassCard } from "@/components/defendra/Card";
import { useServiceConnected } from "@/hooks/useServiceConnected";

type BackupStatus = "Success" | "Pending" | "Failed" | "Running";
type BackupType   = "Full Backup" | "Incremental" | "Differential";
type Location     = "Cloud Storage" | "Local Server" | "Offsite Vault";

type BackupJob = {
  id: number;
  deviceId: string;
  backupType: BackupType;
  location: Location;
  status: BackupStatus;
  lastUpdated: string;
};

const DEVICE_OPTIONS: string[] = [];

function statusColor(status: BackupStatus) {
  if (status === "Success") return "var(--success)";
  if (status === "Pending") return "var(--warning)";
  if (status === "Running") return "var(--cyan)";
  return "var(--danger)";
}

function locationIcon(loc: Location) {
  if (loc === "Cloud Storage")  return <CloudUpload className="h-3 w-3" />;
  if (loc === "Local Server")   return <Server className="h-3 w-3" />;
  return <HardDrive className="h-3 w-3" />;
}

export default function BackupsPage() {
  const { connected } = useServiceConnected();
  const [jobs, setJobs] = useState<BackupJob[]>([]);
  const [selectedDevice, setSelectedDevice] = useState("");
  const [selectedRestore, setSelectedRestore] = useState("");
  const [recovering, setRecovering] = useState(false);

  const clientLast   = jobs.filter((j) => j.status === "Success").at(-1)?.lastUpdated ?? "—";
  const restoreCount = 0;

  const handleRecover = () => {
    if (!connected) return;
    setRecovering(true);
    setTimeout(() => setRecovering(false), 2500);
  };

  const backupOps = connected && jobs.length > 0;

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Backups</h1>
          <p className="text-xs text-muted-foreground">
            Immutable vault · scheduled recovery points
          </p>
        </div>
        <button
          type="button"
          disabled={!backupOps}
          onClick={() => backupOps && setJobs([])}
          className="flex items-center gap-1.5 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-3 py-2 text-xs font-medium text-[var(--danger)] transition hover:bg-[var(--danger)]/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" /> Clear All
        </button>
      </header>

      {/* Stat cards — Client Backup Status | Server Backup Status | Restore Points */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={<HardDrive className="h-5 w-5" />}
          label="Client Backup Status"
          sub={`Last: ${clientLast}`}
          color="var(--success)"
        />
        <StatCard
          icon={<Server className="h-5 w-5" />}
          label="Server Backup Status"
          sub="Last: —"
          color="var(--cyan)"
        />
        <StatCard
          icon={<Layers className="h-5 w-5" />}
          label="Restore Points"
          sub={`${restoreCount} Available`}
          color="var(--mint)"
        />
      </div>

      {/* Backup Jobs table */}
      <GlassCard
        title="Backup Jobs"
          subtitle={`${jobs.length} scheduled jobs`}
        icon={<DatabaseBackup className="h-4 w-4 text-[var(--success)]" />}
      >
        <div className="overflow-hidden rounded-xl ring-1 ring-white/5">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/5 text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <Th>Device ID</Th>
                <Th>Backup Type</Th>
                <Th>Location</Th>
                <Th>Status</Th>
                <Th>Last Updated</Th>
                <Th>Action</Th>
              </tr>
            </thead>
            <tbody>
              {jobs.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-muted-foreground text-xs">
                    No backup jobs found.
                  </td>
                </tr>
              )}
              {jobs.map((j) => {
                const color = statusColor(j.status);
                return (
                  <tr key={j.id} className="border-t border-white/5 transition hover:bg-white/[0.03]">
                    <Td>
                      <div className="flex items-center gap-2 font-medium">
                        <HardDrive className="h-3.5 w-3.5 shrink-0 text-[var(--cyan)]" />
                        {j.deviceId}
                      </div>
                    </Td>
                    <Td className="text-muted-foreground">{j.backupType}</Td>
                    <Td>
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                        {locationIcon(j.location)}
                        {j.location}
                      </span>
                    </Td>
                    <Td>
                      <span
                        className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-medium ring-1"
                        style={{ color, background: `${color}1f`, borderColor: `${color}55` }}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${j.status === "Running" ? "animate-pulse" : ""}`}
                          style={{ background: color }} />
                        {j.status}
                      </span>
                    </Td>
                    <Td className="tabular-nums text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" /> {j.lastUpdated}
                      </span>
                    </Td>
                    <Td>
                      {j.status === "Success" && (
                        <button
                          type="button"
                          disabled={!connected}
                          className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-medium ring-1 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40"
                          style={{ color: "var(--success)", background: "oklch(0.86 0.2 165 / 0.1)", borderColor: "oklch(0.86 0.2 165 / 0.3)" }}
                        >
                          <RotateCcw className="h-3 w-3" /> Restore
                        </button>
                      )}
                      {(j.status === "Pending" || j.status === "Failed") && (
                        <button
                          type="button"
                          disabled={!connected}
                          className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-medium ring-1 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40"
                          style={{ color: "var(--warning)", background: "oklch(0.84 0.17 80 / 0.1)", borderColor: "oklch(0.84 0.17 80 / 0.3)" }}
                        >
                          <RefreshCw className="h-3 w-3" /> Retry
                        </button>
                      )}
                      {j.status === "Running" && (
                        <span className="flex items-center gap-1 text-[10px] text-[var(--cyan)]">
                          <RefreshCw className="h-3 w-3 animate-spin" /> In progress…
                        </span>
                      )}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </GlassCard>

      {/* Recovery Panel */}
      <GlassCard
        title="Recovery Panel"
        subtitle="Restore a device to a previous snapshot"
        icon={<RotateCcw className="h-4 w-4 text-[var(--cyan)]" />}
      >
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end">
          {/* Select Device */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Select Device
            </label>
            <div className="relative">
              <select
                value={selectedDevice}
                disabled={!connected}
                onChange={(e) => setSelectedDevice(e.target.value)}
                className="h-10 w-full appearance-none rounded-xl border border-white/10 bg-white/5 px-3 pr-8 text-sm focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {DEVICE_OPTIONS.map((d) => (
                  <option key={d} value={d} className="bg-[#111]">{d}</option>
                ))}
              </select>
              <HardDrive className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {/* Select Restore Point */}
          <div className="space-y-1.5 lg:col-span-2">
            <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wider">
              Select Restore Point
            </label>
            <div className="relative">
              <select
                value={selectedRestore}
                disabled={!connected}
                onChange={(e) => setSelectedRestore(e.target.value)}
                className="h-10 w-full appearance-none rounded-xl border border-white/10 bg-white/5 px-3 pr-8 text-sm focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {selectedRestore === "" && (
                  <option value="" className="bg-[#111]">No restore points</option>
                )}
              </select>
              <Clock className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={handleRecover}
              disabled={!connected || recovering}
              className="flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-cyber px-4 text-sm font-semibold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {recovering
                ? <><RefreshCw className="h-4 w-4 animate-spin" /> Recovering…</>
                : <><RotateCcw className="h-4 w-4" /> Start Recovery</>}
            </button>
          </div>
        </div>

        {/* Download report row */}
        <div className="mt-4 flex items-center justify-between rounded-xl border border-white/8 bg-white/[0.03] px-4 py-3">
          <div className="text-xs text-muted-foreground">
            Download a full backup activity report for compliance or audit purposes.
          </div>
          <button
            type="button"
            disabled={!connected}
            className="ml-4 flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold ring-1 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40"
            style={{ color: "var(--cyan)", background: "oklch(0.86 0.2 165 / 0.1)", borderColor: "oklch(0.86 0.2 165 / 0.3)" }}
          >
            <Download className="h-3.5 w-3.5" /> Download Backup Report
          </button>
        </div>

        {/* Recovery success toast */}
        {recovering && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--success)]/30 bg-[var(--success)]/10 px-4 py-2.5 text-xs text-[var(--success)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Initiating recovery for <strong>{selectedDevice}</strong> → restore point: {selectedRestore}
          </div>
        )}
      </GlassCard>
    </div>
  );
}

/* ── sub-components ─────────────────────────────────── */

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-3 py-2.5 font-medium">{children}</th>;
}

function Td({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-3 py-2.5 ${className}`}>{children}</td>;
}

function StatCard({
  icon, label, sub, color,
}: {
  icon: React.ReactNode; label: string; sub: string; color: string;
}) {
  return (
    <div className="glass relative overflow-hidden rounded-3xl p-5 shimmer-border">
      <div className="pointer-events-none absolute inset-x-6 -top-px h-px bg-gradient-to-r from-transparent via-[var(--mint)]/70 to-transparent" />
      <div className="flex items-start justify-between gap-3">
        <div
          className="flex h-10 w-10 items-center justify-center rounded-xl ring-1"
          style={{ background: `${color}18`, color, borderColor: `${color}40` }}
        >
          {icon}
        </div>
        <span
          className="flex h-2 w-2 items-center justify-center mt-1"
          style={{ color }}
        >
          <span className="h-2 w-2 rounded-full animate-pulse" style={{ background: color }} />
        </span>
      </div>
      <div className="mt-3 text-sm font-semibold">{label}</div>
      <div className="mt-0.5 text-xs tabular-nums" style={{ color }}>{sub}</div>
    </div>
  );
}
