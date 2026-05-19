import { useEffect, useState, type FormEvent } from "react";
import {
  Plus,
  Server,
  Search,
  Eye,
  ShieldOff,
  RefreshCw,
  Cpu,
  MemoryStick,
  MapPin,
  ChevronDown,
  Trash2,
} from "lucide-react";

import { GlassCard } from "@/components/defendra/Card";
import { api } from "@/services/api";
import { useServiceConnected } from "@/hooks/useServiceConnected";

type Device = {
  id: number | string;
  hostname: string;
  ip_address: string;
  os_name?: string;
  status?: string;
  cpu_usage?: number;
  ram_usage?: number;
  location?: string;
  last_seen?: string | null;
  user_name?: string;
};

const STATUS_OPTIONS = ["All", "Online", "Offline", "Isolated", "LimpMode"];


export default function DevicesPage() {
  const { connected } = useServiceConnected();
  const [devices, setDevices]       = useState<Device[]>([]);
  const [cleared, setCleared]       = useState(false);
  const [search, setSearch]         = useState("");
  const [statusFilter, setStatus]   = useState("All");
  const [showForm, setShowForm]     = useState(false);
  const [form, setForm]             = useState({ hostname: "", ip_address: "", os_name: "", location: "" });

  const load = async () => {
    try {
      const { data } = await api.get<Device[]>("/devices");
      setDevices(data);
      setCleared(false);
    } catch {
      setDevices([]);
    }
  };

  useEffect(() => { load(); }, []);

  useEffect(() => {
    if (!connected) return;
    load();
  }, [connected]);

  useEffect(() => {
    if (!connected) return;
    const id = setInterval(() => {
      load();
    }, 12_000);
    return () => clearInterval(id);
  }, [connected]);

  const create = async (e: FormEvent) => {
    e.preventDefault();
    if (!connected) return;
    await api.post("/devices", form);
    setForm({ hostname: "", ip_address: "", os_name: "", location: "" });
    setShowForm(false);
    load();
  };

  const displayDevices = cleared ? [] : devices;

  const filtered = displayDevices.filter((d) => {
    const matchSearch =
      search === "" ||
      d.hostname.toLowerCase().includes(search.toLowerCase()) ||
      (d.user_name || "").toLowerCase().includes(search.toLowerCase()) ||
      d.ip_address.includes(search);
    const matchStatus =
      statusFilter === "All" ||
      (d.status || "").toLowerCase() === statusFilter.toLowerCase();
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-4">
      {/* Page header */}
      <header className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Devices</h1>
          <p className="text-xs text-muted-foreground">
            Manage and monitor all protected endpoints in the fleet
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!connected || displayDevices.length === 0}
            onClick={() => {
              if (!connected || displayDevices.length === 0) return;
              setDevices([]);
              setCleared(true);
            }}
            className="flex items-center gap-1.5 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-3 py-2 text-xs font-medium text-[var(--danger)] transition hover:bg-[var(--danger)]/20 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear All
          </button>
          <button
            type="button"
            disabled={!connected}
            onClick={() => connected && setShowForm((v) => !v)}
            className="flex items-center gap-2 rounded-xl bg-gradient-cyber px-4 py-2 text-sm font-semibold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-4 w-4" />
            Register Device
          </button>
        </div>
      </header>

      {/* Register form (collapsible) */}
      {showForm && (
        <GlassCard
          title="Register Endpoint"
          subtitle="Add a new device to the protection fleet"
          icon={<Plus className="h-4 w-4 text-[var(--mint)]" />}
        >
          <form onSubmit={create} className="grid gap-3 md:grid-cols-5">
            {(["hostname", "ip_address", "os_name", "location"] as const).map((field) => (
              <input
                key={field}
                disabled={!connected}
                className="h-10 rounded-xl border border-white/10 bg-white/5 px-3 text-sm placeholder:text-muted-foreground/70 focus:border-[var(--electric)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--electric)]/20 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder={field.replace("_", " ")}
                value={form[field]}
                onChange={(e) => setForm({ ...form, [field]: e.target.value })}
              />
            ))}
            <button
              type="submit"
              disabled={!connected}
              className="h-10 rounded-xl bg-gradient-cyber px-4 text-sm font-semibold text-black transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Register
            </button>
          </form>
        </GlassCard>
      )}

      {/* Search + Filter bar */}
      <div className="glass rounded-2xl px-4 py-3 flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            disabled={!connected}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Device (hostname, user, IP…)"
            className="h-9 w-full rounded-xl border border-white/10 bg-white/5 pl-9 pr-3 text-sm placeholder:text-muted-foreground/60 focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>

        {/* Status filter */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span className="shrink-0 font-medium">Filter:</span>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                disabled={!connected}
                onClick={() => connected && setStatus(opt)}
                className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                  statusFilter === opt
                    ? "bg-[var(--mint)]/15 text-[var(--mint)] ring-1 ring-[var(--mint)]/30"
                    : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground"
                }`}
              >
                {opt}
                <ChevronDown className="h-3 w-3 opacity-50" />
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Device list table */}
      <GlassCard
        title="Device List"
        subtitle={`${filtered.length} device${filtered.length !== 1 ? "s" : ""} shown`}
        icon={<Server className="h-4 w-4 text-[var(--cyan)]" />}
      >
        <div className="overflow-hidden rounded-xl ring-1 ring-white/5">
          <table className="w-full text-left text-xs">
            <thead className="bg-white/5 text-[10px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <Th>Device ID</Th>
                <Th>User Name</Th>
                <Th>IP Address</Th>
                <Th>Status</Th>
                <Th>CPU</Th>
                <Th>RAM</Th>
                <Th>Location</Th>
                <Th>Last Seen</Th>
                <Th>Action</Th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-3 py-8 text-center text-muted-foreground">
                    No devices match the current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((d) => (
                  <tr key={d.id} className="border-t border-white/5 transition hover:bg-white/[0.03]">
                    <Td>
                      <div className="flex items-center gap-2 font-medium">
                        <Server className="h-3.5 w-3.5 shrink-0 text-[var(--cyan)]" />
                        {d.hostname}
                      </div>
                    </Td>
                    <Td className="text-muted-foreground">{d.user_name ?? "—"}</Td>
                    <Td className="tabular-nums">{d.ip_address}</Td>
                    <Td><StatusPill status={d.status} /></Td>
                    <Td><MeterCell icon={<Cpu className="h-3 w-3" />} value={d.cpu_usage} /></Td>
                    <Td><MeterCell icon={<MemoryStick className="h-3 w-3" />} value={d.ram_usage} /></Td>
                    <Td className="text-muted-foreground">
                      {d.location
                        ? <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{d.location}</span>
                        : "—"}
                    </Td>
                    <Td className="tabular-nums text-muted-foreground">
                      {d.last_seen ? new Date(d.last_seen).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "Never"}
                    </Td>
                    <Td>
                      <ActionButtons status={d.status} controlsEnabled={connected} />
                    </Td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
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

function StatusPill({ status }: { status?: string }) {
  const s = (status || "unknown").toLowerCase();
  const color =
    s === "online"   ? "var(--success)"  :
    s === "offline"  ? "var(--danger)"   :
    s === "isolated" ? "var(--warning)"  :
    s === "limpmode" ? "var(--purple)"   :
                       "var(--muted-foreground)";
  const label = status || "Unknown";
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[10px] font-medium ring-1"
      style={{ color, background: `${color}1f`, borderColor: `${color}55` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      {label}
    </span>
  );
}

function MeterCell({ icon, value }: { icon: React.ReactNode; value?: number }) {
  if (value == null) return <span className="text-muted-foreground">—</span>;
  const pct = Math.max(0, Math.min(100, value));
  const color = pct < 60 ? "var(--success)" : pct < 85 ? "var(--warning)" : "var(--danger)";
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-muted-foreground">{icon}</span>
      <span className="tabular-nums">{pct.toFixed(0)}%</span>
      <div className="hidden h-1 w-10 overflow-hidden rounded-full bg-white/5 sm:block">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

function ActionButtons({ status, controlsEnabled }: { status?: string; controlsEnabled: boolean }) {
  const s = (status || "").toLowerCase();

  return (
    <div className="flex items-center gap-1.5">
      {/* View — always shown */}
      <button
        type="button"
        disabled={!controlsEnabled}
        className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-medium ring-1 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40"
        style={{ color: "var(--cyan)", background: "oklch(0.86 0.2 165 / 0.1)", borderColor: "oklch(0.86 0.2 165 / 0.3)" }}
      >
        <Eye className="h-3 w-3" /> View
      </button>

      {/* Isolate — only for online devices */}
      {s === "online" && (
        <button
          type="button"
          disabled={!controlsEnabled}
          className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-medium ring-1 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40"
          style={{ color: "var(--warning)", background: "oklch(0.84 0.17 80 / 0.1)", borderColor: "oklch(0.84 0.17 80 / 0.3)" }}
        >
          <ShieldOff className="h-3 w-3" /> Isolate
        </button>
      )}

      {/* Recover — only for limp-mode or isolated */}
      {(s === "limpmode" || s === "isolated") && (
        <button
          type="button"
          disabled={!controlsEnabled}
          className="flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-medium ring-1 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40"
          style={{ color: "var(--success)", background: "oklch(0.86 0.2 165 / 0.1)", borderColor: "oklch(0.86 0.2 165 / 0.3)" }}
        >
          <RefreshCw className="h-3 w-3" /> Recover
        </button>
      )}
    </div>
  );
}
