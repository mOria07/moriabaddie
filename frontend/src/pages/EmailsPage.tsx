import { useState } from "react";
import {
  Search,
  ChevronDown,
  Inbox,
  ShieldAlert,
  ShieldCheck,
  ShieldX,
  Eye,
  AlertTriangle,
  Link2,
  Paperclip,
  User2,
  Zap,
  Trash2,
} from "lucide-react";
import { GlassCard } from "@/components/defendra/Card";
import { useServiceConnected } from "@/hooks/useServiceConnected";

type RiskLevel = "High" | "Medium" | "Low";
type EmailStatus = "Quarantined" | "Allowed" | "Blocked";

type EmailEvent = {
  id: number;
  sender: string;
  subject: string;
  risk: RiskLevel;
  attachment: string;
  status: EmailStatus;
  details: {
    senderReputation: string;
    nlpScore: number;
    linkAnalysis: string;
    attachmentAnalysis: string;
    suggestedAction: string;
  };
};


const RISK_OPTIONS   = ["All", "High", "Medium", "Low"] as const;
const STATUS_OPTIONS = ["All", "Quarantined", "Allowed", "Blocked"] as const;

function riskColor(risk: string) {
  if (risk === "High")   return "var(--danger)";
  if (risk === "Medium") return "var(--warning)";
  return "var(--success)";
}

function statusColor(status: string) {
  if (status === "Quarantined") return "var(--warning)";
  if (status === "Blocked")     return "var(--danger)";
  return "var(--success)";
}

export default function EmailsPage() {
  const { connected } = useServiceConnected();
  const [emails,       setEmails]   = useState<EmailEvent[]>([]);
  const [search,     setSearch]     = useState("");
  const [riskFilter, setRisk]       = useState<string>("All");
  const [statusFilter, setStatus]   = useState<string>("All");
  const [selected,   setSelected]   = useState<EmailEvent | null>(null);

  const mailLive = connected && emails.length > 0;

  const filtered = emails.filter((e) => {
    const matchSearch =
      search === "" ||
      e.sender.toLowerCase().includes(search.toLowerCase()) ||
      e.subject.toLowerCase().includes(search.toLowerCase());
    const matchRisk   = riskFilter   === "All" || e.risk   === riskFilter;
    const matchStatus = statusFilter === "All" || e.status === statusFilter;
    return matchSearch && matchRisk && matchStatus;
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3 px-1">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Email Security</h1>
          <p className="text-xs text-muted-foreground">
            AI-powered phishing detection · NLP email scan
          </p>
        </div>
        <button
          type="button"
          disabled={!mailLive}
          onClick={() => { if (mailLive) { setEmails([]); setSelected(null); } }}
          className="flex items-center gap-1.5 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger)]/10 px-3 py-2 text-xs font-medium text-[var(--danger)] transition hover:bg-[var(--danger)]/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Trash2 className="h-3.5 w-3.5" /> Clear All
        </button>
      </header>

      {/* Stat row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <MiniStat icon={<Inbox className="h-5 w-5" />}        label="Scanned Today"   value={emails.length.toString()} color="var(--cyan)"    />
        <MiniStat icon={<ShieldAlert className="h-5 w-5" />}  label="Quarantined"     value={emails.filter((e) => e.status === "Quarantined").length.toString()} color="var(--warning)" />
        <MiniStat icon={<ShieldCheck className="h-5 w-5" />}  label="Blocked"         value={emails.filter((e) => e.status === "Blocked").length.toString()}     color="var(--danger)"  />
      </div>

      {/* Email Threat Filter */}
      <GlassCard
        title="Email Threat Filter"
        subtitle="Search and filter incoming email scan results"
        icon={<Search className="h-4 w-4 text-[var(--mint)]" />}
      >
        <div className="flex flex-wrap items-center gap-4">
          {/* Search sender */}
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={search}
              disabled={!connected}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Sender or Subject…"
              className="h-9 w-full rounded-xl border border-white/10 bg-white/5 pl-9 pr-3 text-sm placeholder:text-muted-foreground/60 focus:border-[var(--mint)]/50 focus:outline-none focus:ring-1 focus:ring-[var(--mint)]/20 disabled:cursor-not-allowed disabled:opacity-50"
            />
          </div>

          {/* Risk level filter */}
          <div className="flex items-center gap-2 text-xs">
            <span className="shrink-0 text-muted-foreground font-medium">Risk Level:</span>
            <div className="flex gap-1">
              {RISK_OPTIONS.map((opt) => (
                <FilterBtn key={opt} label={opt} active={riskFilter === opt} disabled={!connected || emails.length === 0} onClick={() => setRisk(opt)} />
              ))}
            </div>
          </div>

          {/* Status filter */}
          <div className="flex items-center gap-2 text-xs">
            <span className="shrink-0 text-muted-foreground font-medium">Status:</span>
            <div className="flex gap-1">
              {STATUS_OPTIONS.map((opt) => (
                <FilterBtn key={opt} label={opt} active={statusFilter === opt} disabled={!connected || emails.length === 0} onClick={() => setStatus(opt)} />
              ))}
            </div>
          </div>
        </div>
      </GlassCard>

      {/* Main content: table + detail panel */}
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        {/* Incoming Email Scan Results */}
        <GlassCard
          title="Incoming Email Scan Results"
          subtitle={`${filtered.length} email${filtered.length !== 1 ? "s" : ""} shown`}
          icon={<ShieldAlert className="h-4 w-4 text-[var(--danger)]" />}
        >
          <div className="overflow-hidden rounded-xl ring-1 ring-white/5">
            <table className="w-full text-left text-xs">
              <thead className="bg-white/5 text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <Th>Sender</Th>
                  <Th>Subject</Th>
                  <Th>Risk</Th>
                  <Th>Attachment</Th>
                  <Th>Action</Th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-muted-foreground">
                      No emails match the current filter.
                    </td>
                  </tr>
                ) : (
                  filtered.map((e) => (
                    <tr
                      key={e.id}
                      onClick={() => connected && emails.length > 0 && setSelected(e)}
                      className={`border-t border-white/5 transition ${
                        connected && emails.length > 0 ? "cursor-pointer hover:bg-white/[0.04]" : "cursor-default opacity-80"
                      } ${
                        selected?.id === e.id ? "bg-white/[0.06] ring-inset ring-1 ring-[var(--mint)]/20" : ""
                      }`}
                    >
                      <Td className="text-muted-foreground">{e.sender}</Td>
                      <Td className="font-medium">{e.subject}</Td>
                      <Td>
                        <RiskPill risk={e.risk} />
                      </Td>
                      <Td className="text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Paperclip className="h-3 w-3 shrink-0" />
                          {e.attachment}
                        </span>
                      </Td>
                      <Td>
                        <ActionBtn status={e.status} />
                      </Td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </GlassCard>

        {/* Selected Email Details */}
        <GlassCard
          title="Selected Email Details"
          subtitle={selected ? selected.sender : "Click a row to inspect"}
          icon={<Eye className="h-4 w-4 text-[var(--cyan)]" />}
        >
          {selected ? (
            <div className="space-y-3">
              <DetailRow
                icon={<User2 className="h-3.5 w-3.5" />}
                label="Sender Reputation"
                value={selected.details.senderReputation}
                valueColor={
                  selected.details.senderReputation === "Trusted" ? "var(--success)"
                  : selected.details.senderReputation === "Suspicious" || selected.details.senderReputation === "Spoofed" ? "var(--danger)"
                  : "var(--warning)"
                }
              />
              <DetailRow
                icon={<Zap className="h-3.5 w-3.5" />}
                label="NLP Threat Score"
                value={`${selected.details.nlpScore}%`}
                valueColor={
                  selected.details.nlpScore >= 70 ? "var(--danger)"
                  : selected.details.nlpScore >= 40 ? "var(--warning)"
                  : "var(--success)"
                }
              >
                {/* Score bar */}
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/5">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: `${selected.details.nlpScore}%`,
                      background:
                        selected.details.nlpScore >= 70 ? "var(--danger)"
                        : selected.details.nlpScore >= 40 ? "var(--warning)"
                        : "var(--success)",
                    }}
                  />
                </div>
              </DetailRow>
              <DetailRow
                icon={<Link2 className="h-3.5 w-3.5" />}
                label="Link Analysis"
                value={selected.details.linkAnalysis}
                valueColor={
                  selected.details.linkAnalysis.toLowerCase().includes("malicious") ||
                  selected.details.linkAnalysis.toLowerCase().includes("phishing")
                    ? "var(--danger)"
                    : "var(--success)"
                }
              />
              <DetailRow
                icon={<Paperclip className="h-3.5 w-3.5" />}
                label="Attachment Analysis"
                value={selected.details.attachmentAnalysis}
                valueColor={
                  selected.details.attachmentAnalysis.toLowerCase().includes("macro") ||
                  selected.details.attachmentAnalysis.toLowerCase().includes("malicious")
                    ? "var(--danger)"
                    : "var(--success)"
                }
              />

              {/* Divider */}
              <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />

              <DetailRow
                icon={<AlertTriangle className="h-3.5 w-3.5" />}
                label="Suggested Action"
                value={selected.details.suggestedAction}
                valueColor={
                  selected.details.suggestedAction.toLowerCase().includes("block") ? "var(--danger)"
                  : selected.details.suggestedAction.toLowerCase().includes("quarantine") ? "var(--warning)"
                  : "var(--success)"
                }
              />

              {/* Quick-action buttons */}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  disabled={!mailLive || !selected}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold ring-1 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ color: "var(--danger)", background: "oklch(0.7 0.24 22 / 0.12)", borderColor: "oklch(0.7 0.24 22 / 0.4)" }}
                >
                  <ShieldX className="h-3.5 w-3.5" /> Block
                </button>
                <button
                  type="button"
                  disabled={!mailLive || !selected}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold ring-1 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ color: "var(--warning)", background: "oklch(0.84 0.17 80 / 0.12)", borderColor: "oklch(0.84 0.17 80 / 0.4)" }}
                >
                  <ShieldAlert className="h-3.5 w-3.5" /> Quarantine
                </button>
                <button
                  type="button"
                  disabled={!mailLive || !selected}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold ring-1 transition hover:brightness-125 disabled:cursor-not-allowed disabled:opacity-40"
                  style={{ color: "var(--success)", background: "oklch(0.86 0.2 165 / 0.12)", borderColor: "oklch(0.86 0.2 165 / 0.4)" }}
                >
                  <ShieldCheck className="h-3.5 w-3.5" /> Allow
                </button>
              </div>
            </div>
          ) : (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Select an email row to view threat analysis details.
            </p>
          )}
        </GlassCard>
      </div>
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

function FilterBtn({ label, active, onClick, disabled }: { label: string; active: boolean; disabled?: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
        active
          ? "bg-[var(--mint)]/15 text-[var(--mint)] ring-1 ring-[var(--mint)]/30"
          : "bg-white/5 text-muted-foreground hover:bg-white/10 hover:text-foreground"
      }`}
    >
      {label}
      <ChevronDown className="h-3 w-3 opacity-50" />
    </button>
  );
}

function RiskPill({ risk }: { risk: string }) {
  const color = riskColor(risk);
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold ring-1"
      style={{ color, background: `${color}1f`, borderColor: `${color}55` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} />
      {risk}
    </span>
  );
}

function ActionBtn({ status }: { status: EmailStatus }) {
  const color = statusColor(status);
  const Icon =
    status === "Quarantined" ? ShieldAlert :
    status === "Blocked"     ? ShieldX :
                               ShieldCheck;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-semibold ring-1"
      style={{ color, background: `${color}1f`, borderColor: `${color}55` }}
    >
      <Icon className="h-3 w-3" />
      {status}
    </span>
  );
}

function DetailRow({
  icon, label, value, valueColor, children,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  valueColor?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="glass-strong rounded-xl px-3 py-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground shrink-0">
          <span style={{ color: valueColor }}>{icon}</span>
          {label}
        </div>
        <span className="text-right text-[11px] font-semibold" style={{ color: valueColor }}>
          {value}
        </span>
      </div>
      {children}
    </div>
  );
}

function MiniStat({ icon, label, value, color }: {
  icon: React.ReactNode; label: string; value: string; color: string;
}) {
  return (
    <div className="glass relative overflow-hidden rounded-3xl p-5 shimmer-border">
      <div className="pointer-events-none absolute inset-x-6 -top-px h-px bg-gradient-to-r from-transparent via-[var(--mint)]/70 to-transparent" />
      <div className="flex h-10 w-10 items-center justify-center rounded-xl ring-1"
        style={{ background: `${color}18`, color, borderColor: `${color}40` }}>
        {icon}
      </div>
      <div className="mt-3 text-2xl font-bold tabular-nums" style={{ color }}>{value}</div>
      <div className="mt-0.5 text-xs text-muted-foreground">{label}</div>
    </div>
  );
}
