import { useState, useEffect, useCallback } from "react";

// ═══════════════════════════════════════════════════════════════
// 135ops — Part 135 Operations Hub
// ═════════════════════════════════════════════════════��═════════

const API = window.location.hostname === "localhost"
  ? "http://localhost:3001/api"
  : `http://${window.location.hostname}:3001/api`;
const POLL_MS = 30_000;

// ── Theme (clean white) ─────────────────────────────────────
const T = {
  bg:         "#ffffff",
  surface:    "#f7f8fa",
  card:       "#ffffff",
  dark:       "#1a2332",
  border:     "#e2e5ea",
  borderGold: "#c9a84c44",
  gold:       "#b8860b",
  goldLight:  "#d4a017",
  goldDim:    "#8a6508",
  text:       "#1a2332",
  muted:      "#6b7280",
  dim:        "#9ca3af",
  red:        "#dc2626",
  redBg:      "#fef2f2",
  amber:      "#d97706",
  amberBg:    "#fffbeb",
  green:      "#16a34a",
  greenBg:    "#f0fdf4",
};

const mono = "'JetBrains Mono','Fira Code',monospace";
const sans = "'DM Sans','Inter','Helvetica Neue',system-ui,sans-serif";

// ── Base components ───────────────────────────────────────────
function Btn({ children, onClick, primary, ghost, small, disabled, full, style: s }) {
  return (
    <button onClick={onClick} disabled={disabled} style={{
      padding: small ? "6px 14px" : "10px 20px",
      background: primary ? T.gold : "transparent",
      color: primary ? "#fff" : ghost ? T.muted : T.gold,
      border: `1px solid ${primary ? T.gold : T.border}`,
      borderRadius: 6, cursor: disabled ? "not-allowed" : "pointer",
      fontSize: small ? 11 : 13, fontFamily: mono, fontWeight: 600,
      opacity: disabled ? 0.4 : 1, letterSpacing: "0.04em",
      width: full ? "100%" : "auto",
      transition: "all 0.15s", ...s
    }}>{children}</button>
  );
}

function Badge({ children, color }) {
  const bg = color === "green" ? T.greenBg : color === "red" ? T.redBg : color === "amber" ? T.amberBg : T.surface;
  const fg = color === "green" ? T.green : color === "red" ? T.red : color === "amber" ? T.amber : T.gold;
  return (
    <span style={{ display: "inline-block", padding: "3px 10px", background: bg, color: fg, border: `1px solid ${fg}22`, borderRadius: 4, fontSize: 10, fontFamily: mono, fontWeight: 700, letterSpacing: "0.06em" }}>
      {children}
    </span>
  );
}

function SourceBadge({ source }) {
  if (!source || source === "manual") return <Badge color="">MANUAL</Badge>;
  if (source === "email_scan") return <Badge color="amber">EMAIL</Badge>;
  if (source === "camp") return <Badge color="green">CAMP</Badge>;
  return <Badge color="">{source.toUpperCase()}</Badge>;
}

function Card({ children, style: s, onClick }) {
  return (
    <div onClick={onClick} style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 8, padding: 20, cursor: onClick ? "pointer" : "default", boxShadow: "0 1px 3px rgba(0,0,0,0.04)", ...s }}>
      {children}
    </div>
  );
}

function SectionHead({ children, action, onAction }) {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: T.goldDim, letterSpacing: "0.12em", fontFamily: mono, fontWeight: 700, marginBottom: 12, paddingBottom: 8, borderBottom: `1px solid ${T.border}` }}>
      <span>{children}</span>
      {action && <button onClick={onAction} style={{ background: "none", border: "none", color: T.gold, fontSize: 10, fontFamily: mono, cursor: "pointer", letterSpacing: "0.06em" }}>{action}</button>}
    </div>
  );
}

function Row({ label, value, ok, mono: useMono }) {
  const valColor = ok === true ? T.green : ok === false ? T.red : T.text;
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "7px 0", borderBottom: `1px solid ${T.border}44` }}>
      <span style={{ fontSize: 12, color: T.muted }}>{label}</span>
      <span style={{ fontSize: 12, color: valColor, fontFamily: useMono ? mono : sans, fontWeight: 500 }}>{value ?? "—"}</span>
    </div>
  );
}

function StatusDot({ status }) {
  const color = status === "done" || status === "signed" || status === "current" ? T.green
    : status === "pending" || status === "warning" ? T.amber
    : status === "expired" || status === "no-go" || status === "declined" || status === "overdue" ? T.red
    : T.dim;
  return <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: color, flexShrink: 0 }} />;
}

// ═══════════════════════════════════════════════════════════════
// NAVIGATION
// ═══════════════════════════════════════════════════════════════
const TABS = [
  { id: "dashboard",   label: "Dashboard" },
  { id: "frat",        label: "FRAT" },
  { id: "wb",          label: "Weight & Balance" },
  { id: "crew",        label: "Crew Currency" },
  { id: "maintenance", label: "Maintenance" },
  { id: "docusign",    label: "Dispatch Release" },
];

function Nav({ active, setActive }) {
  return (
    <div style={{ display: "flex", gap: 2, padding: "0 32px", borderBottom: `1px solid ${T.border}`, background: T.bg }}>
      {TABS.map(t => (
        <button key={t.id} onClick={() => setActive(t.id)} style={{
          padding: "14px 18px", background: "none", border: "none",
          borderBottom: active === t.id ? `2px solid ${T.gold}` : "2px solid transparent",
          color: active === t.id ? T.gold : T.muted,
          fontSize: 13, fontFamily: sans, fontWeight: active === t.id ? 600 : 400,
          cursor: "pointer", letterSpacing: "0.02em",
          transition: "all 0.15s", marginBottom: -1
        }}>{t.label}</button>
      ))}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// GANTT-STYLE FLIGHT TIMELINE
// ═══════════════════════════════════════════════════════════════
function FlightGantt({ flights, onSelectFlight }) {
  if (!flights || flights.length === 0) return null;

  const items = [
    { key: "frat", label: "FRAT" },
    { key: "wb", label: "W&B" },
    { key: "release", label: "Release" },
  ];

  const getStatus = (f, key) => {
    if (key === "frat") return f.frat_count ? (f.frat_risk?.includes("HIGH") ? "no-go" : "done") : f.frat_status === "draft" ? "pending" : "pending";
    if (key === "wb") return f.wb_count ? (f.wb_within_limits ? "done" : "no-go") : "pending";
    if (key === "release") return f.release_status === "signed" ? "done" : f.release_status === "pending" ? "pending" : "not-started";
    return "pending";
  };

  const barColor = (status) => {
    if (status === "done") return T.green;
    if (status === "no-go") return T.red;
    if (status === "pending") return T.amber;
    return T.dim;
  };

  return (
    <Card style={{ padding: 0, overflow: "hidden" }}>
      <div style={{ padding: "16px 20px 8px", borderBottom: `1px solid ${T.border}` }}>
        <div style={{ fontSize: 11, color: T.goldDim, letterSpacing: "0.12em", fontFamily: mono, fontWeight: 700 }}>FLIGHT STATUS TIMELINE</div>
      </div>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
          <thead>
            <tr style={{ background: T.surface }}>
              <th style={{ padding: "10px 16px", textAlign: "left", fontFamily: mono, fontSize: 10, color: T.muted, letterSpacing: "0.08em", fontWeight: 600, borderBottom: `1px solid ${T.border}` }}>FLIGHT</th>
              <th style={{ padding: "10px 16px", textAlign: "left", fontFamily: mono, fontSize: 10, color: T.muted, letterSpacing: "0.08em", fontWeight: 600, borderBottom: `1px solid ${T.border}` }}>DATE</th>
              <th style={{ padding: "10px 16px", textAlign: "left", fontFamily: mono, fontSize: 10, color: T.muted, letterSpacing: "0.08em", fontWeight: 600, borderBottom: `1px solid ${T.border}` }}>PIC</th>
              <th style={{ padding: "10px 16px", textAlign: "left", fontFamily: mono, fontSize: 10, color: T.muted, letterSpacing: "0.08em", fontWeight: 600, borderBottom: `1px solid ${T.border}` }}>AIRCRAFT</th>
              <th style={{ padding: "10px 16px", textAlign: "left", fontFamily: mono, fontSize: 10, color: T.muted, letterSpacing: "0.08em", fontWeight: 600, borderBottom: `1px solid ${T.border}`, minWidth: 240 }}>STATUS</th>
            </tr>
          </thead>
          <tbody>
            {flights.map(f => (
              <tr key={f.id} onClick={() => onSelectFlight(f)} style={{ cursor: "pointer", borderBottom: `1px solid ${T.border}44` }}>
                <td style={{ padding: "12px 16px", fontWeight: 600, color: T.text }}>
                  {f.departure} — {f.destination}
                </td>
                <td style={{ padding: "12px 16px", fontFamily: mono, color: T.muted, fontSize: 11 }}>{f.date}</td>
                <td style={{ padding: "12px 16px", color: T.text }}>{f.pic_name || "—"}</td>
                <td style={{ padding: "12px 16px", fontFamily: mono, color: T.muted, fontSize: 11 }}>{f.tail_number || "—"}</td>
                <td style={{ padding: "12px 16px" }}>
                  <div style={{ display: "flex", gap: 4, alignItems: "center" }}>
                    {items.map(item => {
                      const status = getStatus(f, item.key);
                      return (
                        <div key={item.key} style={{ display: "flex", alignItems: "center", gap: 4, flex: 1 }}>
                          <div style={{ height: 20, flex: 1, borderRadius: 4, background: barColor(status) + "22", position: "relative", overflow: "hidden" }}>
                            <div style={{ position: "absolute", inset: 0, width: status === "done" ? "100%" : status === "pending" ? "50%" : "0%", background: barColor(status), borderRadius: 4, transition: "width 0.3s" }} />
                            <span style={{ position: "relative", zIndex: 1, fontSize: 9, fontFamily: mono, fontWeight: 700, color: status === "done" ? "#fff" : barColor(status), padding: "0 6px", lineHeight: "20px", letterSpacing: "0.04em" }}>{item.label}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ═══════════════════════════════════════════════════════════════
// FOREFLIGHT DEEP LINK
// ═══════════════════════════════════════════════════════════════
function foreflightLink(flight) {
  const parts = [flight.departure];
  if (flight.route) {
    const wpts = flight.route.split(/[\s,]+/).filter(w => w && w !== 'DCT' && w !== flight.departure && w !== flight.destination);
    parts.push(...wpts);
  }
  parts.push(flight.destination);
  if (flight.altitude) {
    const alt = flight.altitude.replace(/^FL/i, '');
    const feet = alt.length <= 3 ? Number(alt) * 100 : Number(alt);
    if (feet) parts.push(feet + 'ft');
  }
  if (flight.tail_number) parts.push(flight.tail_number);
  return 'foreflightmobile://maps/search?q=' + parts.join('+');
}

// ═══════════════════════════════════════════════════════════════
// NEW FLIGHT FORM
// ═══════════════════════════════════════════════════════════════
function NewFlightForm({ onCreated, onCancel }) {
  const [templates, setTemplates] = useState([]);
  const [aircraftList, setAircraftList] = useState([]);
  const [crewList, setCrewList] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(null);
  const today = new Date().toISOString().split("T")[0];
  const [form, setForm] = useState({
    departure: "", destination: "", date: today, aircraft_id: "", pic_id: "", sic_id: "",
    route: "", etd: "", ete: "", altitude: "", souls: ""
  });

  useEffect(() => {
    fetch(`${API}/flights/templates`).then(r => r.json()).then(setTemplates).catch(() => {});
    fetch(`${API}/aircraft`).then(r => r.json()).then(setAircraftList).catch(() => {});
    fetch(`${API}/crew`).then(r => r.json()).then(setCrewList).catch(() => {});
  }, []);

  useEffect(() => {
    if (success) {
      const t = setTimeout(() => { setSuccess(null); }, 8000);
      return () => clearTimeout(t);
    }
  }, [success]);

  const applyTemplate = (idx) => {
    if (idx === "") return;
    const t = templates[idx];
    setForm(f => ({
      ...f,
      departure: t.departure || "",
      destination: t.destination || "",
      route: t.route || "",
      altitude: t.altitude || "",
      aircraft_id: t.aircraft_id || "",
      pic_id: t.pic_id || "",
      souls: t.souls || "",
      ete: t.ete || ""
    }));
  };

  const submit = async () => {
    if (!form.departure.trim() || !form.destination.trim() || !form.date) return;
    setSubmitting(true);
    try {
      const res = await fetch(`${API}/flights`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          departure: form.departure.toUpperCase().trim(),
          destination: form.destination.toUpperCase().trim(),
          date: form.date,
          aircraft_id: form.aircraft_id || null,
          pic_id: form.pic_id || null,
          sic_id: form.sic_id || null,
          route: form.route.trim() || null,
          etd: form.etd.trim() || null,
          ete: form.ete.trim() || null,
          altitude: form.altitude.trim() || null,
          souls: form.souls ? Number(form.souls) : null,
          status: "planned"
        })
      });
      const created = await res.json();
      if (!res.ok) throw new Error(created.error || "Failed to create flight");
      const ac = aircraftList.find(a => a.id === form.aircraft_id);
      setSuccess({
        departure: form.departure.toUpperCase().trim(),
        destination: form.destination.toUpperCase().trim(),
        route: form.route.trim(),
        altitude: form.altitude.trim(),
        tail_number: ac?.tail_number || ""
      });
      setForm({ departure: "", destination: "", date: today, aircraft_id: "", pic_id: "", sic_id: "", route: "", etd: "", ete: "", altitude: "", souls: "" });
      if (onCreated) onCreated();
    } catch (e) {
      setSuccess({ error: e.message });
    }
    setSubmitting(false);
  };

  const inputStyle = { width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box", fontFamily: mono };
  const labelStyle = { fontSize: 11, color: T.muted, display: "block", marginBottom: 4 };

  return (
    <Card style={{ marginBottom: 20, border: `1px solid ${T.gold}33` }}>
      <SectionHead>NEW FLIGHT</SectionHead>

      {/* Success banner */}
      {success && !success.error && (
        <div onClick={() => setSuccess(null)} style={{ background: T.greenBg, border: `1px solid ${T.green}33`, borderRadius: 6, padding: "12px 16px", marginBottom: 16, cursor: "pointer" }}>
          <div style={{ fontSize: 12, color: T.green, fontWeight: 600, marginBottom: 6 }}>Flight created: {success.departure} → {success.destination}</div>
          <a href={foreflightLink(success)} style={{ display: "inline-block", padding: "6px 14px", background: T.gold, color: "#fff", borderRadius: 4, fontSize: 11, fontFamily: mono, fontWeight: 600, textDecoration: "none", letterSpacing: "0.04em" }}>
            Open in ForeFlight
          </a>
        </div>
      )}
      {success?.error && (
        <div style={{ background: T.redBg, border: `1px solid ${T.red}33`, borderRadius: 6, padding: "10px 14px", marginBottom: 16, fontSize: 12, color: T.red }}>{success.error}</div>
      )}

      {/* Template selector */}
      <div style={{ marginBottom: 16 }}>
        <label style={labelStyle}>From Template</label>
        <select onChange={e => applyTemplate(e.target.value)} defaultValue=""
          style={{ ...inputStyle, fontFamily: sans }}>
          <option value="">Start blank or select a past route...</option>
          {templates.map((t, i) => (
            <option key={i} value={i}>
              {t.departure} → {t.destination} ({t.tail_number || "no aircraft"}) — last flown {t.last_flown} ({t.times_flown}x)
            </option>
          ))}
        </select>
      </div>

      {/* Form fields */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
        <div>
          <label style={labelStyle}>Departure *</label>
          <input value={form.departure} onChange={e => setForm(f => ({ ...f, departure: e.target.value }))} placeholder="ICAO" style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>Destination *</label>
          <input value={form.destination} onChange={e => setForm(f => ({ ...f, destination: e.target.value }))} placeholder="ICAO" style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>Date *</label>
          <input type="date" value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} style={inputStyle} />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
        <div>
          <label style={labelStyle}>Aircraft</label>
          <select value={form.aircraft_id} onChange={e => setForm(f => ({ ...f, aircraft_id: e.target.value }))}
            style={{ ...inputStyle, fontFamily: sans }}>
            <option value="">Select...</option>
            {aircraftList.map(a => <option key={a.id} value={a.id}>{a.tail_number} — {a.type}</option>)}
          </select>
        </div>
        <div>
          <label style={labelStyle}>PIC</label>
          <select value={form.pic_id} onChange={e => setForm(f => ({ ...f, pic_id: e.target.value }))}
            style={{ ...inputStyle, fontFamily: sans }}>
            <option value="">Select...</option>
            {crewList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <div>
          <label style={labelStyle}>SIC</label>
          <select value={form.sic_id} onChange={e => setForm(f => ({ ...f, sic_id: e.target.value }))}
            style={{ ...inputStyle, fontFamily: sans }}>
            <option value="">None</option>
            {crewList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: 12, marginBottom: 12 }}>
        <div>
          <label style={labelStyle}>Route</label>
          <input value={form.route} onChange={e => setForm(f => ({ ...f, route: e.target.value }))} placeholder="Waypoints" style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>ETD</label>
          <input value={form.etd} onChange={e => setForm(f => ({ ...f, etd: e.target.value }))} placeholder="1200Z" style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>ETE</label>
          <input value={form.ete} onChange={e => setForm(f => ({ ...f, ete: e.target.value }))} placeholder="2:45" style={inputStyle} />
        </div>
        <div>
          <label style={labelStyle}>Altitude</label>
          <input value={form.altitude} onChange={e => setForm(f => ({ ...f, altitude: e.target.value }))} placeholder="FL350" style={inputStyle} />
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 3fr", gap: 12, marginBottom: 16 }}>
        <div>
          <label style={labelStyle}>Souls</label>
          <input type="number" min="0" value={form.souls} onChange={e => setForm(f => ({ ...f, souls: e.target.value }))} style={inputStyle} />
        </div>
        <div />
      </div>

      <div style={{ display: "flex", gap: 8 }}>
        <Btn primary small onClick={submit} disabled={submitting || !form.departure.trim() || !form.destination.trim() || !form.date}>
          {submitting ? "Creating..." : "Create Flight"}
        </Btn>
        <Btn ghost small onClick={onCancel}>Cancel</Btn>
      </div>
    </Card>
  );
}

// ═══════════════════════════════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════════════════════════════
function Dashboard({ dashboard, onScan, scanning, scanResult, onSelectFlight, onNavigate, onRefresh }) {
  const flights = dashboard?.flights || [];
  const maint = dashboard?.maintenance || {};
  const [showNewFlight, setShowNewFlight] = useState(false);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
      {/* New Flight button row */}
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <Btn primary small onClick={() => setShowNewFlight(!showNewFlight)}>
          {showNewFlight ? "Cancel" : "New Flight"}
        </Btn>
      </div>

      {/* New Flight form */}
      {showNewFlight && (
        <NewFlightForm
          onCreated={() => { if (onRefresh) onRefresh(); }}
          onCancel={() => setShowNewFlight(false)}
        />
      )}
      {/* Summary cards — full width row */}
      {dashboard?.summary && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 16 }}>
          {[
            { label: "Total Flights", val: dashboard.summary.total, nav: null },
            { label: "Today", val: dashboard.summary.today, nav: null },
            { label: "Releases Pending", val: dashboard.summary.pending_releases, warn: dashboard.summary.pending_releases > 0, nav: "docusign" },
            { label: "FRAT Missing", val: dashboard.summary.frat_missing, warn: dashboard.summary.frat_missing > 0, nav: "frat" },
            { label: "Maintenance Open", val: dashboard.summary.maintenance_open || 0, warn: (dashboard.summary.maintenance_open || 0) > 0, nav: "maintenance" },
          ].map(s => (
            <div key={s.label} onClick={s.nav ? () => onNavigate(s.nav) : undefined}
              style={{ background: T.card, border: `1px solid ${s.warn ? T.amber + "44" : T.border}`, borderRadius: 8, padding: "18px 20px", cursor: s.nav ? "pointer" : "default", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
              <div style={{ fontSize: 32, fontWeight: 700, color: s.warn ? T.amber : T.gold, fontFamily: mono }}>{s.val}</div>
              <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Gantt-style flight timeline — full width */}
      <FlightGantt flights={flights} onSelectFlight={onSelectFlight} />

      {/* Full-width widget row */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 16 }}>
        {/* Gmail sync */}
        <Card>
          <SectionHead>GMAIL SYNC</SectionHead>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
            <StatusDot status={dashboard?.gmail_authorized ? "done" : "pending"} />
            <span style={{ fontSize: 12, color: dashboard?.gmail_authorized ? T.green : T.amber }}>
              {dashboard?.gmail_authorized ? "Connected" : "Not connected"}
            </span>
          </div>
          <Btn primary full small onClick={onScan} disabled={scanning || !dashboard?.gmail_authorized}>
            {scanning ? "Scanning..." : "Scan Gmail Now"}
          </Btn>
          {scanResult && (
            <div style={{ marginTop: 10, padding: "8px 10px", background: scanResult.error ? T.redBg : T.greenBg, borderRadius: 4, fontSize: 11, fontFamily: mono, color: scanResult.error ? T.red : T.green }}>
              {scanResult.error ? `Error: ${scanResult.error}` : `+${scanResult.results?.new_flights} flights  +${scanResult.results?.new_wb} W&B  ${scanResult.results?.updated} updated`}
              {!scanResult.error && scanResult.results?.errors?.length > 0 && (
                <div style={{ marginTop: 4, color: T.amber }} title={scanResult.results.errors.join("\n")}>
                  {scanResult.results.errors.length} email{scanResult.results.errors.length > 1 ? "s" : ""} could not be processed
                </div>
              )}
            </div>
          )}
        </Card>

        {/* Dispatch Releases */}
        <Card onClick={() => onNavigate("docusign")}>
          <SectionHead action="View All" onAction={() => onNavigate("docusign")}>DISPATCH RELEASES</SectionHead>
          {(() => {
            const signed = flights.filter(f => f.release_status === "signed").length;
            const pending = flights.filter(f => f.release_status === "pending").length;
            const notSent = flights.length - signed - pending;
            return (
              <div style={{ display: "flex", gap: 12 }}>
                <div style={{ flex: 1, textAlign: "center", padding: "8px 0" }}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: T.green, fontFamily: mono }}>{signed}</div>
                  <div style={{ fontSize: 10, color: T.muted }}>Signed</div>
                </div>
                <div style={{ flex: 1, textAlign: "center", padding: "8px 0" }}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: T.amber, fontFamily: mono }}>{pending}</div>
                  <div style={{ fontSize: 10, color: T.muted }}>Pending</div>
                </div>
                <div style={{ flex: 1, textAlign: "center", padding: "8px 0" }}>
                  <div style={{ fontSize: 22, fontWeight: 700, color: T.dim, fontFamily: mono }}>{notSent}</div>
                  <div style={{ fontSize: 10, color: T.muted }}>Not Sent</div>
                </div>
              </div>
            );
          })()}
        </Card>

        {/* Crew Currency */}
        <Card onClick={() => onNavigate("crew")}>
          <SectionHead action="View All" onAction={() => onNavigate("crew")}>CREW CURRENCY</SectionHead>
          {!dashboard?.alerts?.length ? (
            <div style={{ fontSize: 12, color: T.green, padding: "8px 0" }}>All currencies current</div>
          ) : dashboard.alerts.slice(0, 4).map((a, i) => {
            const labels = { medical: "Medical", bfr: "BFR", ipc: "IPC", checkride_135: "135 Check", landings_day: "Day Ldg", landings_night: "Night Ldg", approaches: "Approaches" };
            return (
              <div key={i} style={{ display: "flex", gap: 8, alignItems: "center", padding: "5px 0", borderBottom: `1px solid ${T.border}44` }}>
                <StatusDot status={a.expired ? "expired" : "warning"} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, color: T.text }}>{a.pilot_name}</div>
                  <div style={{ fontSize: 10, color: T.muted }}>{labels[a.currency_type] || a.currency_type}</div>
                </div>
                <Badge color={a.expired ? "red" : "amber"}>{a.expired ? "EXP" : `${a.days_remaining}d`}</Badge>
              </div>
            );
          })}
        </Card>

        {/* Maintenance */}
        <Card onClick={() => onNavigate("maintenance")}>
          <SectionHead action="View All" onAction={() => onNavigate("maintenance")}>MAINTENANCE</SectionHead>
          {maint.total_open === 0 && maint.total_overdue === 0 && !maint.aog_count && !maint.total_due_soon ? (
            <div style={{ fontSize: 12, color: T.green, padding: "8px 0" }}>All aircraft current</div>
          ) : (
            <div>
              {maint.aog_count > 0 && (
                <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "5px 0" }}>
                  <StatusDot status="expired" />
                  <span style={{ fontSize: 11, color: T.red, fontWeight: 600 }}>{maint.aog_count} AOG</span>
                </div>
              )}
              {maint.total_overdue > 0 && (
                <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "5px 0" }}>
                  <StatusDot status="overdue" />
                  <span style={{ fontSize: 11, color: T.red }}>{maint.total_overdue} overdue inspections</span>
                </div>
              )}
              {maint.urgent_count > 0 && (
                <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "5px 0" }}>
                  <StatusDot status="warning" />
                  <span style={{ fontSize: 11, color: T.amber }}>{maint.urgent_count} urgent</span>
                </div>
              )}
              {maint.total_open > 0 && (
                <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "5px 0" }}>
                  <StatusDot status="warning" />
                  <span style={{ fontSize: 11, color: T.amber }}>{maint.total_open} open items</span>
                </div>
              )}
              {maint.total_due_soon > 0 && (
                <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "5px 0" }}>
                  <StatusDot status="warning" />
                  <span style={{ fontSize: 11, color: T.amber }}>{maint.total_due_soon} due soon</span>
                </div>
              )}
              {(maint.open_items || []).slice(0, 3).map(item => (
                <div key={item.id} style={{ fontSize: 10, color: T.muted, padding: "3px 0 3px 16px", fontFamily: mono }}>
                  {item.tail_number} — {item.title}
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* No flights message */}
      {flights.length === 0 && (
        <Card style={{ textAlign: "center", padding: "40px 20px" }}>
          <div style={{ fontSize: 18, color: T.dim, marginBottom: 8 }}>No flights yet</div>
          <div style={{ fontSize: 13, color: T.muted }}>Click "New Flight" above to create one, or scan Gmail to import from ForeFlight</div>
        </Card>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// FLIGHT DETAIL PANEL
// ═══════════════════════════════════════════════════════════════
function FlightDetail({ flight, onClose, onNavigate, onDeleted }) {
  const [wbData, setWbData] = useState(null);
  const [fratData, setFratData] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetch(`${API}/flights/${flight.id}/wb`).then(r => r.json()).then(d => setWbData(d[0] || null)).catch(() => {});
    fetch(`${API}/flights/${flight.id}/frat`).then(r => r.json()).then(d => setFratData(d[0] || null)).catch(() => {});
  }, [flight.id]);

  const deleteFlight = async () => {
    setDeleting(true);
    try {
      await fetch(`${API}/flights/${flight.id}`, { method: "DELETE" });
      onClose();
      if (onDeleted) onDeleted();
    } catch {}
    setDeleting(false);
  };

  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.3)", zIndex: 50, display: "flex", justifyContent: "flex-end" }} onClick={onClose}>
      <div style={{ width: 480, background: T.bg, borderLeft: `1px solid ${T.border}`, height: "100%", overflow: "auto", padding: 28, boxShadow: "-4px 0 20px rgba(0,0,0,0.08)" }}
        onClick={e => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>{flight.departure} — {flight.destination}</div>
            <div style={{ fontSize: 12, color: T.muted, fontFamily: mono, marginTop: 4 }}>{flight.date} &nbsp; {flight.tail_number || ""}</div>
          </div>
          <Btn ghost small onClick={onClose}>Close</Btn>
        </div>

        <div style={{ marginBottom: 24 }}>
          <SectionHead>FLIGHT INFO</SectionHead>
          <Row label="PIC" value={flight.pic_name} />
          <Row label="SIC" value={flight.sic_name} />
          <Row label="Aircraft" value={flight.aircraft_type} />
          <Row label="Route" value={flight.route} />
          <Row label="ETD" value={flight.etd} mono />
          <Row label="ETE" value={flight.ete} mono />
          <Row label="Altitude" value={flight.altitude} mono />
          <Row label="Souls on Board" value={flight.souls} mono />
        </div>

        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 24 }}>
          {flight.departure && flight.destination && (
            <a href={foreflightLink(flight)} style={{ padding: "6px 14px", background: T.gold, color: "#fff", border: `1px solid ${T.gold}`, borderRadius: 6, fontSize: 11, fontFamily: mono, fontWeight: 600, textDecoration: "none", letterSpacing: "0.04em", display: "inline-block" }}>
              Open in ForeFlight
            </a>
          )}
          {flight.pic_name && <Btn ghost small onClick={() => { onClose(); onNavigate("crew"); }}>View Crew</Btn>}
          {flight.tail_number && <Btn ghost small onClick={() => { onClose(); onNavigate("maintenance"); }}>View Maintenance</Btn>}
          <Btn ghost small onClick={() => { onClose(); onNavigate("docusign"); }}>View Release</Btn>
        </div>

        <div style={{ marginBottom: 24 }}>
          <SectionHead>FRAT</SectionHead>
          {fratData ? (
            <>
              <Row label="Risk Level" value={fratData.risk_level} ok={fratData.risk_level?.includes("LOW") ? true : fratData.risk_level?.includes("HIGH") ? false : null} />
              <Row label="Score" value={fratData.total_score} mono />
              <Row label="Completed" value={fratData.created_at?.split("T")[0]} mono />
            </>
          ) : <div style={{ fontSize: 12, color: T.amber, padding: "6px 0" }}>Not completed</div>}
        </div>

        <div style={{ marginBottom: 24 }}>
          <SectionHead>WEIGHT & BALANCE</SectionHead>
          {wbData ? (
            <>
              <Row label="Status" value={wbData.within_limits ? "Within limits" : "EXCEEDS LIMITS"} ok={!!wbData.within_limits} />
              <Row label="Takeoff Weight" value={wbData.takeoff_weight_lbs ? `${wbData.takeoff_weight_lbs.toLocaleString()} lbs` : null} mono />
              <Row label="Max Gross" value={wbData.max_gross_weight_lbs ? `${wbData.max_gross_weight_lbs.toLocaleString()} lbs` : null} mono />
              <Row label="CG at Takeoff" value={wbData.cg_takeoff_inches ? `${wbData.cg_takeoff_inches} in` : null} mono />
              <Row label="CG Envelope" value={wbData.cg_within_envelope ? "Within" : "OUTSIDE"} ok={!!wbData.cg_within_envelope} />
            </>
          ) : <div style={{ fontSize: 12, color: T.amber, padding: "6px 0" }}>Not submitted</div>}
        </div>

        <div>
          <SectionHead>DISPATCH RELEASE</SectionHead>
          <Row label="Status" value={flight.release_status || "Not sent"} ok={flight.release_status === "signed" ? true : null} />
          {flight.release_signed_at && <Row label="Signed" value={flight.release_signed_at} mono />}
        </div>

        <div style={{ marginTop: 32, borderTop: `1px solid ${T.border}`, paddingTop: 20 }}>
          {!confirmDelete ? (
            <Btn small onClick={() => setConfirmDelete(true)} style={{ color: T.red, borderColor: T.red + "44" }}>Delete Flight</Btn>
          ) : (
            <div style={{ background: T.redBg, border: `1px solid ${T.red}33`, borderRadius: 6, padding: 14 }}>
              <div style={{ fontSize: 12, color: T.red, marginBottom: 10 }}>This will permanently delete this flight and all associated FRAT, W&B, and dispatch release records.</div>
              <div style={{ display: "flex", gap: 8 }}>
                <Btn small onClick={deleteFlight} disabled={deleting} style={{ background: T.red, color: "#fff", borderColor: T.red }}>{deleting ? "Deleting..." : "Confirm Delete"}</Btn>
                <Btn ghost small onClick={() => setConfirmDelete(false)}>Cancel</Btn>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// FRAT MODULE — Data-driven view of existing reports
// ═══════════════════════════════════════════════════════════════
const FRAT_ITEMS = [
  { id:"pilot_hours",    cat:"Pilot",       label:"Total Flight Hours",        pilotOnly:true, opts:["500+ hrs","200–500 hrs","50–200 hrs","< 50 hrs"] },
  { id:"hours_type",     cat:"Pilot",       label:"Hours in Type",             pilotOnly:true, opts:["50+ hrs","25–50 hrs","10–25 hrs","< 10 hrs"] },
  { id:"recent_90",      cat:"Pilot",       label:"Hours Last 90 Days",        pilotOnly:true, opts:["10+ hrs","5–10 hrs","2–5 hrs","< 2 hrs"] },
  { id:"fatigue",        cat:"Pilot",       label:"Fatigue / Condition",       pilotOnly:true, opts:["Well rested","Slight fatigue","Fatigued","Impaired"] },
  { id:"acft_suit",      cat:"Aircraft",    label:"Aircraft for Mission",      opts:["Ideal","Adequate","Marginal","Poor"] },
  { id:"perf_margin",    cat:"Aircraft",    label:"Performance Margin",        opts:["30%+","20–30%","10–20%","< 10%"] },
  { id:"maint_status",   cat:"Aircraft",    label:"Maintenance Status",        opts:["All current","Minor deferred","MEL item","Overdue"] },
  { id:"wx_ceiling",     cat:"Weather",     label:"Ceiling",                   opts:["3000+ AGL","1500–3000","1000–1500","< 1000"] },
  { id:"wx_vis",         cat:"Weather",     label:"Visibility",                opts:["5+ SM","3–5 SM","1–3 SM","< 1 SM"] },
  { id:"wx_wind",        cat:"Weather",     label:"Wind / Gusts",              opts:["< 10 kt","10–20 kt","20–30 kt","30+ kt"] },
  { id:"wx_icing",       cat:"Weather",     label:"Icing / Convection",        opts:["None","Light","Moderate","Severe / TS"] },
  { id:"terrain",        cat:"Environment", label:"Terrain",                   opts:["Flat","Rolling","Mountainous","High mtn / canyon"] },
  { id:"airspace",       cat:"Environment", label:"Airspace Complexity",       opts:["Class G","Class E","Class D/C","Class B / TFR"] },
  { id:"airport_fam",    cat:"Environment", label:"Airport Familiarity",       opts:["Home base","Visited 3+","Visited once","Never"] },
  { id:"night",          cat:"Environment", label:"Night Operations",          opts:["Day only","Dusk/dawn","Night, lighted","Night, unlit"] },
];

const riskBg = v => v === 0 ? T.green : v === 1 ? "#6b8a30" : v === 2 ? T.amber : T.red;

function totalRisk(scores) {
  const vals = Object.values(scores).filter(v => v !== null && v !== undefined);
  const total = vals.reduce((a, b) => a + b, 0);
  if (vals.length === 0) return { label: "Incomplete", color: T.muted, total: 0 };
  if (total <= 10) return { label: "LOW RISK — Go", color: T.green, total };
  if (total <= 20) return { label: "MODERATE — Mitigate", color: T.amber, total };
  return { label: "HIGH RISK — No Go", color: T.red, total };
}

function FRATEditor({ flight, fratData, onBack, onSaved }) {
  const parsedScores = (() => { try { return JSON.parse(fratData?.scores_json || "{}"); } catch { return {}; } })();
  const parsedNotes = (() => { try { return JSON.parse(fratData?.notes_json || "{}"); } catch { return {}; } })();
  const [editScores, setEditScores] = useState({ ...parsedScores });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const risk = totalRisk(editScores);
  const hasChanges = JSON.stringify(editScores) !== JSON.stringify(parsedScores);

  const saveFrat = async () => {
    setSaving(true);
    const total = Object.values(editScores).filter(v => v !== null && v !== undefined).reduce((a, b) => a + b, 0);
    const riskLevel = total <= 10 ? "LOW RISK — Go" : total <= 20 ? "MODERATE — Mitigate" : "HIGH RISK — No Go";
    try {
      if (fratData?.id) {
        await fetch(`${API}/flights/${flight.id}/frat/${fratData.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scores: editScores, notes: parsedNotes, total_score: total, risk_level: riskLevel })
        });
      } else {
        await fetch(`${API}/flights/${flight.id}/frat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scores: editScores, notes: parsedNotes, total_score: total, risk_level: riskLevel, source_email: "pilot_manual" })
        });
      }
      setSaved(true);
      if (onSaved) onSaved();
      setTimeout(() => setSaved(false), 2000);
    } catch {}
    setSaving(false);
  };

  return (
    <div style={{ maxWidth: 760 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div>
          <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>{flight.departure} — {flight.destination}</div>
          <div style={{ fontSize: 12, color: T.muted, fontFamily: mono, marginTop: 4 }}>{flight.date} &nbsp; {flight.tail_number}</div>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {(hasChanges || !fratData) && <Btn primary small onClick={saveFrat} disabled={saving}>{saving ? "Saving..." : saved ? "Saved!" : fratData?.status === "draft" ? "Submit FRAT" : "Save FRAT"}</Btn>}
          {saved && <Badge color="green">SAVED</Badge>}
          <Btn ghost small onClick={onBack}>Back</Btn>
        </div>
      </div>

      {fratData?.source_email === "auto_scan" && (
        <div style={{ background: T.amberBg, border: `1px solid ${T.amber}33`, borderRadius: 6, padding: "10px 14px", marginBottom: 16, fontSize: 12, color: T.amber }}>
          Auto-generated from email scan. Review scores and click Save when ready.
        </div>
      )}

      <Card style={{ marginBottom: 20, border: `1px solid ${risk.color}33` }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ fontSize: 11, color: T.muted }}>OVERALL RISK</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: risk.color }}>{risk.label}</div>
          </div>
          <div style={{ fontSize: 32, fontWeight: 700, color: risk.color, fontFamily: mono }}>{risk.total}<span style={{ fontSize: 14, color: T.muted }}>/{FRAT_ITEMS.length * 3}</span></div>
        </div>
      </Card>

      {[...new Set(FRAT_ITEMS.map(i => i.cat))].map(cat => (
        <div key={cat} style={{ marginBottom: 24 }}>
          <SectionHead>{cat.toUpperCase()}</SectionHead>
          {FRAT_ITEMS.filter(i => i.cat === cat).map(item => (
            <div key={item.id} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "10px 0", borderBottom: `1px solid ${T.border}44` }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13, color: T.text }}>{item.label} {item.pilotOnly && <span style={{ fontSize: 9, color: T.gold, letterSpacing: "0.08em", fontWeight: 700 }}>PILOT</span>}</div>
                {parsedNotes[item.id] && <div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>{parsedNotes[item.id]}</div>}
              </div>
              <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                {[0,1,2,3].map(v => (
                  <button key={v} onClick={() => setEditScores(s => ({ ...s, [item.id]: v }))} title={item.opts[v]}
                    style={{ width: 32, height: 28, border: `1px solid ${editScores[item.id] === v ? riskBg(v) : T.border}`, borderRadius: 4, cursor: "pointer", fontFamily: mono, fontSize: 12, fontWeight: 700,
                      background: editScores[item.id] === v ? riskBg(v) : T.bg,
                      color: editScores[item.id] === v ? "#fff" : T.dim,
                      transition: "all 0.15s" }}>{v}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function FRATModule({ onDashboardRefresh }) {
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFlight, setSelectedFlight] = useState(null);
  const [fratData, setFratData] = useState(null);
  const [mode, setMode] = useState("list"); // list, view, analyze
  const [emailText, setEmailText] = useState("");
  const [scores, setScores] = useState({});
  const [notes, setNotes] = useState({});
  const [flightInfo, setFlightInfo] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");

  const refreshFlights = () => {
    fetch(`${API}/dashboard`).then(r => r.json())
      .then(d => setFlights(d.flights || []))
      .catch(() => setFlights([]));
  };

  useEffect(() => {
    refreshFlights();
    setLoading(false);
  }, []);

  const viewFrat = async (flight) => {
    setSelectedFlight(flight);
    const data = await fetch(`${API}/flights/${flight.id}/frat`).then(r => r.json()).catch(() => []);
    const report = data[0] || null;
    setFratData(report);
    setMode(report ? "view" : "view_empty");
  };

  const analyze = async () => {
    if (!emailText.trim()) return;
    setAnalyzing(true); setError("");
    try {
      const resp = await fetch(`${API}/analyze/frat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailText })
      });
      const data = await resp.json();
      if (data.error) throw new Error(data.error);
      setFlightInfo(data.flight);
      setScores(data.scores || {});
      setNotes(data.notes || {});
      setMode("scored");
    } catch (e) { setError("Analysis failed — " + e.message); }
    setAnalyzing(false);
  };

  if (loading) return <div style={{ color: T.muted, fontSize: 13 }}>Loading...</div>;

  // Analyze mode
  if (mode === "analyze") {
    return (
      <div style={{ maxWidth: 700 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>New FRAT Analysis</div>
          <Btn ghost small onClick={() => setMode("list")}>Back to List</Btn>
        </div>
        <div style={{ fontSize: 13, color: T.muted, marginBottom: 16 }}>Paste a ForeFlight flight plan email. Claude scores weather, terrain, and aircraft items. You complete the pilot items.</div>
        <textarea value={emailText} onChange={e => setEmailText(e.target.value)}
          placeholder="Paste ForeFlight flight plan email here..."
          style={{ width: "100%", minHeight: 160, background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, padding: 14, fontFamily: mono, fontSize: 12, resize: "vertical", boxSizing: "border-box" }} />
        {error && <div style={{ color: T.red, fontSize: 12, marginTop: 8 }}>{error}</div>}
        <div style={{ marginTop: 14 }}>
          <Btn primary onClick={analyze} disabled={analyzing || !emailText.trim()}>{analyzing ? "Analyzing..." : "Run Analysis"}</Btn>
        </div>
      </div>
    );
  }

  // Scored mode (after analysis)
  if (mode === "scored") {
    const risk = totalRisk(scores);
    const cats = [...new Set(FRAT_ITEMS.map(i => i.cat))];
    return (
      <div style={{ maxWidth: 760 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>FRAT Report</div>
            {flightInfo && <div style={{ fontSize: 12, color: T.muted, fontFamily: mono, marginTop: 4 }}>{flightInfo.departure} — {flightInfo.destination} &nbsp; {flightInfo.tail} &nbsp; {flightInfo.date}</div>}
          </div>
          <Btn ghost small onClick={() => { setMode("list"); setScores({}); setNotes({}); setFlightInfo(null); setEmailText(""); }}>Back to List</Btn>
        </div>
        <Card style={{ marginBottom: 20, border: `1px solid ${risk.color}33` }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <div style={{ fontSize: 11, color: T.muted, letterSpacing: "0.1em", marginBottom: 4 }}>OVERALL RISK</div>
              <div style={{ fontSize: 22, fontWeight: 700, color: risk.color }}>{risk.label}</div>
            </div>
            <div style={{ fontSize: 36, fontWeight: 700, color: risk.color, fontFamily: mono }}>{risk.total}<span style={{ fontSize: 14, color: T.muted }}>/{FRAT_ITEMS.length * 3}</span></div>
          </div>
        </Card>
        {cats.map(cat => (
          <div key={cat} style={{ marginBottom: 24 }}>
            <SectionHead>{cat.toUpperCase()}</SectionHead>
            {FRAT_ITEMS.filter(i => i.cat === cat).map(item => (
              <div key={item.id} style={{ display: "flex", alignItems: "flex-start", gap: 12, padding: "10px 0", borderBottom: `1px solid ${T.border}44` }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, color: T.text }}>{item.label} {item.pilotOnly && <span style={{ fontSize: 9, color: T.gold, letterSpacing: "0.08em", fontWeight: 700 }}>PILOT</span>}</div>
                  {notes[item.id] && <div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>{notes[item.id]}</div>}
                </div>
                <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                  {[0,1,2,3].map(v => (
                    <button key={v} onClick={() => setScores(s => ({ ...s, [item.id]: v }))} title={item.opts[v]}
                      style={{ width: 32, height: 28, border: `1px solid ${scores[item.id] === v ? riskBg(v) : T.border}`, borderRadius: 4, cursor: "pointer", fontFamily: mono, fontSize: 12, fontWeight: 700,
                        background: scores[item.id] === v ? riskBg(v) : T.bg,
                        color: scores[item.id] === v ? "#fff" : T.dim,
                        transition: "all 0.15s" }}>{v}</button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  // View/Edit single report
  if (mode === "view" && selectedFlight) {
    return <FRATEditor flight={selectedFlight} fratData={fratData} onBack={() => { setMode("list"); setSelectedFlight(null); setFratData(null); refreshFlights(); }} onSaved={() => { refreshFlights(); if (onDashboardRefresh) onDashboardRefresh(); }} />;
  }

  // No FRAT exists for selected flight
  if (mode === "view_empty" && selectedFlight) {
    return (
      <div style={{ maxWidth: 700 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>{selectedFlight.departure} — {selectedFlight.destination}</div>
            <div style={{ fontSize: 12, color: T.muted, fontFamily: mono, marginTop: 4 }}>{selectedFlight.date}</div>
          </div>
          <Btn ghost small onClick={() => { setMode("list"); setSelectedFlight(null); }}>Back</Btn>
        </div>
        <Card style={{ textAlign: "center", padding: 40 }}>
          <div style={{ fontSize: 14, color: T.muted }}>No FRAT report for this flight</div>
        </Card>
      </div>
    );
  }

  // List view (default)
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>Flight Risk Assessment</div>
        <Btn primary small onClick={() => setMode("analyze")}>New Analysis</Btn>
      </div>
      <div style={{ fontSize: 13, color: T.muted, marginBottom: 24 }}>FRAT reports for all flights. Click a flight to view its risk assessment.</div>

      {flights.length === 0 ? (
        <Card style={{ textAlign: "center", padding: 40 }}>
          <div style={{ color: T.muted }}>No flights. Scan Gmail to import flights.</div>
        </Card>
      ) : (
        <div>
          {flights.map(f => (
            <Card key={f.id} onClick={() => viewFrat(f)} style={{ marginBottom: 8, border: `1px solid ${!f.frat_count ? T.amber + "33" : f.frat_risk?.includes("HIGH") ? T.red + "33" : T.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: T.text }}>{f.departure} — {f.destination}</div>
                  <div style={{ fontSize: 11, color: T.muted, fontFamily: mono, marginTop: 2 }}>{f.date} &nbsp; PIC: {f.pic_name || "—"} &nbsp; {f.tail_number || ""}</div>
                </div>
                <div>
                  {f.frat_status === "draft" ? (
                    <Badge color="amber">DRAFT — Review Required</Badge>
                  ) : f.frat_count ? (
                    <Badge color={f.frat_risk?.includes("HIGH") ? "red" : f.frat_risk?.includes("MODERATE") ? "amber" : "green"}>
                      {f.frat_risk ? f.frat_risk.split("—")[0].trim() : "Complete"}
                    </Badge>
                  ) : (
                    <Badge color="amber">NOT COMPLETED</Badge>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// WEIGHT & BALANCE MODULE — Data-driven
// ═══════════════════════════════════════════════════════════════
function WBModule() {
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedFlight, setSelectedFlight] = useState(null);
  const [wbData, setWbData] = useState(null);
  const [mode, setMode] = useState("list");
  const [emailText, setEmailText] = useState("");
  const [result, setResult] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState("");
  const [unlinked, setUnlinked] = useState([]);
  const [matching, setMatching] = useState({});

  const fetchAll = () => {
    fetch(`${API}/dashboard`).then(r => r.json())
      .then(d => setFlights(d.flights || []))
      .catch(() => setFlights([]));
    fetch(`${API}/wb?unlinked=true`).then(r => r.json())
      .then(setUnlinked).catch(() => setUnlinked([]));
  };

  useEffect(() => {
    fetchAll();
    setLoading(false);
  }, []);

  const matchWb = async (wbId, flightId) => {
    if (!flightId) return;
    setMatching(m => ({ ...m, [wbId]: true }));
    await fetch(`${API}/wb/${wbId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ flight_id: flightId })
    });
    setMatching(m => ({ ...m, [wbId]: false }));
    fetchAll();
  };

  const viewWb = async (flight) => {
    setSelectedFlight(flight);
    const data = await fetch(`${API}/flights/${flight.id}/wb`).then(r => r.json()).catch(() => []);
    setWbData(data[0] || null);
    setMode("view");
  };

  const parse = async () => {
    if (!emailText.trim()) return;
    setParsing(true); setError("");
    try {
      const resp = await fetch(`${API}/analyze/wb`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailText })
      });
      const data = await resp.json();
      if (data.error) throw new Error(data.error);
      setResult(data);
      setMode("parsed");
    } catch (e) { setError("Parse failed — " + e.message); }
    setParsing(false);
  };

  if (loading) return <div style={{ color: T.muted, fontSize: 13 }}>Loading...</div>;

  // Parse mode
  if (mode === "parse") {
    return (
      <div style={{ maxWidth: 700 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>New W&B Entry</div>
          <Btn ghost small onClick={() => setMode("list")}>Back to List</Btn>
        </div>
        <div style={{ fontSize: 13, color: T.muted, marginBottom: 16 }}>Paste a ForeFlight W&B email to extract structured data.</div>
        <textarea value={emailText} onChange={e => setEmailText(e.target.value)}
          placeholder="Paste ForeFlight W&B email here..."
          style={{ width: "100%", minHeight: 160, background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, padding: 14, fontFamily: mono, fontSize: 12, resize: "vertical", boxSizing: "border-box" }} />
        {error && <div style={{ color: T.red, fontSize: 12, marginTop: 8 }}>{error}</div>}
        <div style={{ marginTop: 14 }}>
          <Btn primary onClick={parse} disabled={parsing || !emailText.trim()}>{parsing ? "Extracting..." : "Extract W&B"}</Btn>
        </div>
      </div>
    );
  }

  // Parsed result view
  if (mode === "parsed" && result) {
    return (
      <div style={{ maxWidth: 700 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>W&B — {result.aircraft_tail}</div>
            <div style={{ fontSize: 12, color: T.muted, fontFamily: mono }}>{result.aircraft_type} &nbsp; {result.wb_date}</div>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <Badge color={result.within_limits ? "green" : "red"}>{result.within_limits ? "Within Limits" : "Over Limits"}</Badge>
            <Badge color={result.cg_within_envelope ? "green" : "red"}>{result.cg_within_envelope ? "CG OK" : "CG Out"}</Badge>
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
          <Card>
            <SectionHead>WEIGHTS</SectionHead>
            <Row label="Takeoff Weight" value={result.takeoff_weight_lbs ? `${result.takeoff_weight_lbs.toLocaleString()} lbs` : null} mono ok={result.within_limits} />
            <Row label="Max Gross" value={result.max_gross_weight_lbs ? `${result.max_gross_weight_lbs.toLocaleString()} lbs` : null} mono />
            <Row label="Zero Fuel" value={result.zero_fuel_weight_lbs ? `${result.zero_fuel_weight_lbs.toLocaleString()} lbs` : null} mono />
            <Row label="Fuel" value={result.fuel_weight_lbs ? `${result.fuel_weight_lbs.toLocaleString()} lbs` : null} mono />
            <Row label="Payload" value={result.payload_lbs ? `${result.payload_lbs.toLocaleString()} lbs` : null} mono />
            <Row label="Baggage" value={result.baggage_lbs ? `${result.baggage_lbs.toLocaleString()} lbs` : null} mono />
          </Card>
          <Card>
            <SectionHead>CENTER OF GRAVITY</SectionHead>
            <Row label="CG at Takeoff" value={result.cg_takeoff_inches ? `${result.cg_takeoff_inches} in` : null} mono ok={result.cg_within_envelope} />
            <Row label="Fwd Limit" value={result.cg_fwd_limit_inches ? `${result.cg_fwd_limit_inches} in` : null} mono />
            <Row label="Aft Limit" value={result.cg_aft_limit_inches ? `${result.cg_aft_limit_inches} in` : null} mono />
            {result.passengers?.length > 0 && (
              <>
                <div style={{ marginTop: 14 }}><SectionHead>PASSENGERS</SectionHead></div>
                {result.passengers.map((p, i) => <Row key={i} label={p.name} value={`${p.weight_lbs} lbs`} mono />)}
              </>
            )}
          </Card>
        </div>
        <Btn ghost small onClick={() => { setMode("list"); setResult(null); setEmailText(""); }}>Back to List</Btn>
      </div>
    );
  }

  // View single W&B
  if (mode === "view" && selectedFlight) {
    const deleteWb = async () => {
      if (!wbData) return;
      if (!window.confirm("Permanently delete this W&B record?")) return;
      await fetch(`${API}/wb/${wbData.id}`, { method: "DELETE" });
      setWbData(null);
      fetchAll();
    };

    return (
      <div style={{ maxWidth: 700 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>{selectedFlight.departure} — {selectedFlight.destination}</div>
            <div style={{ fontSize: 12, color: T.muted, fontFamily: mono, marginTop: 4 }}>{selectedFlight.date} &nbsp; {selectedFlight.tail_number}</div>
          </div>
          <Btn ghost small onClick={() => { setMode("list"); setSelectedFlight(null); setWbData(null); }}>Back to List</Btn>
        </div>
        {wbData ? (
          <>
            <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
              <Badge color={wbData.within_limits ? "green" : "red"}>{wbData.within_limits ? "Within Limits" : "Over Limits"}</Badge>
              <Badge color={wbData.cg_within_envelope ? "green" : "red"}>{wbData.cg_within_envelope ? "CG OK" : "CG Out"}</Badge>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <Card>
                <SectionHead>WEIGHTS</SectionHead>
                <Row label="Takeoff Weight" value={wbData.takeoff_weight_lbs ? `${wbData.takeoff_weight_lbs.toLocaleString()} lbs` : null} mono ok={wbData.within_limits} />
                <Row label="Max Gross" value={wbData.max_gross_weight_lbs ? `${wbData.max_gross_weight_lbs.toLocaleString()} lbs` : null} mono />
                <Row label="Zero Fuel" value={wbData.zero_fuel_weight_lbs ? `${wbData.zero_fuel_weight_lbs.toLocaleString()} lbs` : null} mono />
                <Row label="Fuel" value={wbData.fuel_weight_lbs ? `${wbData.fuel_weight_lbs.toLocaleString()} lbs` : null} mono />
                <Row label="Payload" value={wbData.payload_lbs ? `${wbData.payload_lbs.toLocaleString()} lbs` : null} mono />
                <Row label="Baggage" value={wbData.baggage_lbs ? `${wbData.baggage_lbs.toLocaleString()} lbs` : null} mono />
              </Card>
              <Card>
                <SectionHead>CENTER OF GRAVITY</SectionHead>
                <Row label="CG at Takeoff" value={wbData.cg_takeoff_inches ? `${wbData.cg_takeoff_inches} in` : null} mono ok={wbData.cg_within_envelope} />
                <Row label="Fwd Limit" value={wbData.cg_fwd_limit_inches ? `${wbData.cg_fwd_limit_inches} in` : null} mono />
                <Row label="Aft Limit" value={wbData.cg_aft_limit_inches ? `${wbData.cg_aft_limit_inches} in` : null} mono />
              </Card>
            </div>
            <div style={{ marginTop: 16 }}>
              <Btn small onClick={deleteWb} style={{ color: T.red, borderColor: T.red + "44" }}>Delete W&B Record</Btn>
            </div>
          </>
        ) : (
          <Card style={{ textAlign: "center", padding: 40 }}>
            <div style={{ fontSize: 14, color: T.muted }}>No W&B record for this flight</div>
          </Card>
        )}
      </div>
    );
  }

  // List view (default)
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>Weight & Balance</div>
        <Btn primary small onClick={() => setMode("parse")}>New Entry</Btn>
      </div>
      <div style={{ fontSize: 13, color: T.muted, marginBottom: 24 }}>W&B records for all flights. Click a flight to view details.</div>

      {flights.length === 0 ? (
        <Card style={{ textAlign: "center", padding: 40 }}>
          <div style={{ color: T.muted }}>No flights. Scan Gmail to import flights.</div>
        </Card>
      ) : (
        <div>
          {flights.map(f => (
            <Card key={f.id} onClick={() => viewWb(f)} style={{ marginBottom: 8, border: `1px solid ${!f.wb_count ? T.amber + "33" : !f.wb_within_limits ? T.red + "33" : T.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: T.text }}>{f.departure} — {f.destination}</div>
                  <div style={{ fontSize: 11, color: T.muted, fontFamily: mono, marginTop: 2 }}>{f.date} &nbsp; {f.tail_number || ""} &nbsp; PIC: {f.pic_name || "—"}</div>
                </div>
                <div>
                  {f.wb_count ? (
                    <Badge color={f.wb_within_limits ? "green" : "red"}>
                      {f.wb_within_limits ? "WITHIN LIMITS" : "EXCEEDS"}
                    </Badge>
                  ) : (
                    <Badge color="amber">NOT SUBMITTED</Badge>
                  )}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Unmatched W&B Records */}
      {unlinked.length > 0 && (
        <div style={{ marginTop: 28 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: T.text, marginBottom: 12 }}>Unmatched W&B Records</div>
          <div style={{ fontSize: 12, color: T.muted, marginBottom: 14 }}>These W&B records were scanned but could not be auto-matched to a flight. Use the dropdown to match manually.</div>
          {unlinked.map(rec => (
            <Card key={rec.id} style={{ marginBottom: 8, border: `1px solid ${T.amber}33` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{rec.aircraft_tail || "Unknown"}</div>
                  <div style={{ fontSize: 11, color: T.muted, fontFamily: mono, marginTop: 2 }}>
                    {rec.wb_date} &nbsp;
                    TOW: {rec.takeoff_weight_lbs ? `${rec.takeoff_weight_lbs.toLocaleString()} lbs` : "—"} &nbsp;
                    <Badge color={rec.within_limits ? "green" : "red"}>{rec.within_limits ? "Within Limits" : "Over Limits"}</Badge>
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <select
                    onChange={e => matchWb(rec.id, e.target.value)}
                    defaultValue=""
                    disabled={matching[rec.id]}
                    style={{ padding: "6px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 11, fontFamily: mono }}
                  >
                    <option value="" disabled>Match to flight...</option>
                    {flights.filter(f => !f.wb_count).map(f => (
                      <option key={f.id} value={f.id}>{f.date} {f.departure}—{f.destination} {f.tail_number || ""}</option>
                    ))}
                  </select>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// CREW CURRENCY MODULE
// ═══════════════════════════════════════════════════════════════
const CURR_META = {
  // Date-based (expiry tracking)
  medical:        { label: "Medical Certificate",            type: "date",    section: "certs" },
  flight_review:  { label: "Flight Review (BFR)",            type: "date",    section: "certs" },
  bfr:            { label: "Flight Review (BFR)",            type: "date",    section: "certs" },
  ipc:            { label: "Instrument Proficiency Check",   type: "date",    section: "certs" },
  checkride_135:  { label: "135 Check Ride",                 type: "date",    section: "certs" },
  check_135_293:  { label: "135.293 Competency Check",       type: "date",    section: "certs", far: "135.293" },
  check_135_297:  { label: "135.297 Instrument Check",       type: "date",    section: "certs", far: "135.297" },
  check_135_299:  { label: "135.299 Line Check",             type: "date",    section: "certs", far: "135.299" },
  // FAR 61.57(a) — Passenger currency (day)
  landings_day:   { label: "Passenger Currency — Day",       type: "recency", required: 3, period: "90 days", section: "passenger", far: "61.57(a)" },
  // FAR 61.57(b) — Passenger currency (night)
  landings_night: { label: "Passenger Currency — Night",     type: "recency", required: 3, period: "90 days", section: "passenger", far: "61.57(b)" },
  // FAR 61.57(c) — Instrument currency
  approaches:     { label: "Instrument Approaches",          type: "recency", required: 6, period: "6 months", section: "instrument", far: "61.57(c)" },
  holds:          { label: "Holding Procedures",             type: "recency", required: 1, period: "6 months", section: "instrument", far: "61.57(c)" },
  // Info-only (no min requirement, just tracking)
  total_time_90:      { label: "Total Time (Last 90 Days)",      type: "info", unit: "hrs", section: "recency" },
  night_time_90:      { label: "Night Time (Last 90 Days)",      type: "info", unit: "hrs", section: "recency" },
  instrument_time_90: { label: "Instrument Time (Last 90 Days)", type: "info", unit: "hrs", section: "recency" },
  xc_time_12mo:       { label: "Cross-Country (Last 12 Mo)",     type: "info", unit: "hrs", section: "recency" },
};

function currStatus(c) {
  const meta = CURR_META[c.currency_type];
  if (!meta) return { status: "unknown", label: c.currency_type };
  if (meta.type === "date" && c.expiry_date) {
    const days = Math.ceil((new Date(c.expiry_date) - new Date()) / 86400000);
    if (days < 0) return { status: "expired", label: `Expired ${Math.abs(days)}d ago` };
    if (days <= 30) return { status: "warning", label: `${days} days left` };
    if (days <= 60) return { status: "warning", label: `${days} days` };
    return { status: "current", label: `${days} days` };
  }
  if (meta.type === "recency") {
    const count = c.rolling_count || 0;
    if (count >= meta.required) return { status: "current", label: `${count} / ${meta.required}` };
    return { status: "expired", label: `${count} / ${meta.required} — needs ${meta.required - count} more` };
  }
  if (meta.type === "info") {
    const val = c.rolling_count != null ? Number(c.rolling_count).toFixed(1) : "—";
    return { status: "current", label: `${val} ${meta.unit || ""}` };
  }
  return { status: "unknown", label: "Not set" };
}

function CrewModule() {
  const [pilots, setPilots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    fetch(`${API}/crew`).then(r => r.json())
      .then(setPilots).catch(() => setPilots([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ color: T.muted, fontSize: 13 }}>Loading crew...</div>;

  if (selected) {
    const pilot = pilots.find(p => p.id === selected);
    const allCurr = (pilot.currencies || []);
    const certCurr = allCurr.filter(c => CURR_META[c.currency_type]?.section === "certs");
    const passCurr = allCurr.filter(c => CURR_META[c.currency_type]?.section === "passenger");
    const instCurr = allCurr.filter(c => CURR_META[c.currency_type]?.section === "instrument");
    const recCurr  = allCurr.filter(c => CURR_META[c.currency_type]?.section === "recency");
    const unknownCurr = allCurr.filter(c => !CURR_META[c.currency_type]);

    const CurrRow = ({ c }) => {
      const { status, label } = currStatus(c);
      const meta = CURR_META[c.currency_type] || { label: c.currency_type };
      return (
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: `1px solid ${T.border}44` }}>
          <StatusDot status={status} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, color: T.text }}>
              {meta.label}
              {meta.far && <span style={{ fontSize: 10, color: T.muted, marginLeft: 6 }}>FAR {meta.far}</span>}
            </div>
            <div style={{ fontSize: 11, color: T.muted, fontFamily: mono }}>
              {meta.type === "date" ? `Expires ${c.expiry_date || "—"}` :
               meta.type === "recency" ? `${meta.period} rolling · Last: ${c.last_event_date || "—"}` :
               `Last updated: ${c.last_event_date || "—"}`}
            </div>
          </div>
          <span style={{ fontSize: 12, fontFamily: mono, fontWeight: 600, color: status === "current" ? T.green : status === "warning" ? T.amber : status === "expired" ? T.red : T.dim }}>{label}</span>
        </div>
      );
    };

    return (
      <div style={{ maxWidth: 650 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>{pilot.name}</div>
            <div style={{ fontSize: 12, color: T.muted, marginTop: 4 }}>{pilot.certificates} &nbsp; {pilot.base_airport}</div>
          </div>
          <Btn ghost small onClick={() => setSelected(null)}>All Pilots</Btn>
        </div>

        <Card style={{ marginBottom: 16 }}>
          <SectionHead>CERTIFICATES & CHECKS</SectionHead>
          {certCurr.length === 0 ? <div style={{ fontSize: 12, color: T.muted, padding: "6px 0" }}>No certificate data — will populate from logbook email scan</div> :
            certCurr.map(c => <CurrRow key={c.currency_type} c={c} />)}
        </Card>

        <Card style={{ marginBottom: 16 }}>
          <SectionHead>PASSENGER CURRENCY (FAR 61.57)</SectionHead>
          {passCurr.length === 0 ? <div style={{ fontSize: 12, color: T.muted, padding: "6px 0" }}>No landing data — will populate from logbook email scan</div> :
            passCurr.map(c => <CurrRow key={c.currency_type} c={c} />)}
        </Card>

        <Card style={{ marginBottom: 16 }}>
          <SectionHead>INSTRUMENT CURRENCY (FAR 61.57(c))</SectionHead>
          {instCurr.length === 0 ? <div style={{ fontSize: 12, color: T.muted, padding: "6px 0" }}>No instrument data — will populate from logbook email scan</div> :
            instCurr.map(c => <CurrRow key={c.currency_type} c={c} />)}
        </Card>

        {recCurr.length > 0 && (
          <Card style={{ marginBottom: 16 }}>
            <SectionHead>FLIGHT TIME SUMMARY</SectionHead>
            {recCurr.map(c => <CurrRow key={c.currency_type} c={c} />)}
          </Card>
        )}

        {unknownCurr.length > 0 && (
          <Card>
            <SectionHead>OTHER</SectionHead>
            {unknownCurr.map(c => <CurrRow key={c.currency_type} c={c} />)}
          </Card>
        )}
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 680 }}>
      <div style={{ fontSize: 22, fontWeight: 700, color: T.text, marginBottom: 6 }}>Crew Currency</div>
      <div style={{ fontSize: 13, color: T.muted, marginBottom: 24 }}>Click a pilot to see full currency details.</div>

      {pilots.length === 0 ? (
        <div style={{ color: T.muted, fontSize: 13 }}>No pilots in database. Add via POST /api/crew</div>
      ) : pilots.map(p => {
        const statuses = (p.currencies || []).map(c => currStatus(c).status);
        const worst = statuses.includes("expired") ? "expired" : statuses.includes("warning") ? "warning" : "current";
        return (
          <Card key={p.id} onClick={() => setSelected(p.id)} style={{ marginBottom: 10, border: `1px solid ${worst === "expired" ? T.red + "33" : worst === "warning" ? T.amber + "33" : T.border}` }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <div style={{ fontSize: 15, fontWeight: 600, color: T.text }}>{p.name}</div>
                <div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>{p.certificates} &nbsp; {p.base_airport}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ display: "flex", gap: 4 }}>
                  {(p.currencies || []).map(c => <StatusDot key={c.currency_type} status={currStatus(c).status} />)}
                </div>
                <Badge color={worst === "current" ? "green" : worst === "warning" ? "amber" : "red"}>
                  {worst === "current" ? "All Current" : worst === "warning" ? "Expiring Soon" : "Action Required"}
                </Badge>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MAINTENANCE MODULE
// ═══════════════════════════════════════════════════════════════
function MaintenanceModule() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("squawks");
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ item_type: "squawk", title: "", description: "", aircraft_id: "", priority: "routine", mel_reference: "", due_date: "" });
  const [aircraft, setAircraft] = useState([]);
  const [editingItem, setEditingItem] = useState(null);
  const [editingInsp, setEditingInsp] = useState(null);

  const fetchData = useCallback(() => {
    Promise.all([
      fetch(`${API}/maintenance`).then(r => r.json()),
      fetch(`${API}/aircraft`).then(r => r.json())
    ]).then(([maint, acft]) => {
      setData(maint);
      setAircraft(acft);
    }).catch(() => {}).finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const submitItem = async () => {
    if (!formData.title.trim() || !formData.aircraft_id) return;
    await fetch(`${API}/maintenance`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(formData)
    });
    setShowForm(false);
    setFormData({ item_type: "squawk", title: "", description: "", aircraft_id: "", priority: "routine", mel_reference: "", due_date: "" });
    fetchData();
  };

  const closeItem = async (id) => {
    await fetch(`${API}/maintenance/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "closed", completed_date: new Date().toISOString().split("T")[0] })
    });
    fetchData();
  };

  const reopenItem = async (id) => {
    await fetch(`${API}/maintenance/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "open", completed_date: null, completed_by: null })
    });
    fetchData();
  };

  const deleteItem = async (id) => {
    if (!window.confirm("Permanently delete this maintenance item?")) return;
    await fetch(`${API}/maintenance/${id}`, { method: "DELETE" });
    fetchData();
  };

  const deleteInspection = async (id) => {
    if (!window.confirm("Permanently delete this inspection record?")) return;
    await fetch(`${API}/maintenance/inspections/${id}`, { method: "DELETE" });
    fetchData();
  };

  const saveEditItem = async () => {
    if (!editingItem) return;
    const { id, ...fields } = editingItem;
    await fetch(`${API}/maintenance/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields)
    });
    setEditingItem(null);
    fetchData();
  };

  const saveEditInsp = async () => {
    if (!editingInsp) return;
    const { id, ...fields } = editingInsp;
    await fetch(`${API}/maintenance/inspections/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(fields)
    });
    setEditingInsp(null);
    fetchData();
  };

  if (loading) return <div style={{ color: T.muted, fontSize: 13 }}>Loading maintenance...</div>;

  const items = data?.items || [];
  const inspList = data?.inspections || [];
  const summary = data?.summary || {};
  const squawks = items.filter(i => i.item_type === "squawk");
  const ads = items.filter(i => i.item_type === "ad" || i.item_type === "sb");

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
        <div style={{ fontSize: 22, fontWeight: 700, color: T.text }}>Maintenance</div>
        <Btn primary small onClick={() => setShowForm(!showForm)}>{showForm ? "Cancel" : "Add Item"}</Btn>
      </div>
      <div style={{ fontSize: 13, color: T.muted, marginBottom: 20 }}>Track squawks, AD/SB compliance, and inspections across your fleet.</div>

      {/* Summary cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 16, marginBottom: 24 }}>
        {[
          { label: "Open Squawks", val: summary.open_squawks || 0, warn: summary.open_squawks > 0 },
          { label: "AD/SB Open", val: (summary.open_ads || 0) + (summary.open_sbs || 0), warn: (summary.open_ads || 0) + (summary.open_sbs || 0) > 0 },
          { label: "Deferred (MEL)", val: summary.deferred || 0, warn: summary.deferred > 0 },
          { label: "Overdue Inspections", val: summary.overdue_inspections || 0, warn: summary.overdue_inspections > 0 },
        ].map(s => (
          <div key={s.label} style={{ background: T.card, border: `1px solid ${s.warn ? T.amber + "33" : T.border}`, borderRadius: 8, padding: "16px 18px", boxShadow: "0 1px 3px rgba(0,0,0,0.04)" }}>
            <div style={{ fontSize: 24, fontWeight: 700, color: s.warn ? T.amber : T.gold, fontFamily: mono }}>{s.val}</div>
            <div style={{ fontSize: 11, color: T.muted, marginTop: 2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Add item form */}
      {showForm && (
        <Card style={{ marginBottom: 20, border: `1px solid ${T.gold}33` }}>
          <SectionHead>NEW MAINTENANCE ITEM</SectionHead>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Type</label>
              <select value={formData.item_type} onChange={e => setFormData(f => ({ ...f, item_type: e.target.value }))}
                style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12 }}>
                <option value="squawk">Squawk</option>
                <option value="ad">Airworthiness Directive</option>
                <option value="sb">Service Bulletin</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Aircraft</label>
              <select value={formData.aircraft_id} onChange={e => setFormData(f => ({ ...f, aircraft_id: e.target.value }))}
                style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12 }}>
                <option value="">Select aircraft...</option>
                {aircraft.map(a => <option key={a.id} value={a.id}>{a.tail_number} — {a.type}</option>)}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Priority</label>
              <select value={formData.priority} onChange={e => setFormData(f => ({ ...f, priority: e.target.value }))}
                style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12 }}>
                <option value="routine">Routine</option>
                <option value="urgent">Urgent</option>
                <option value="aog">AOG</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Due Date</label>
              <input type="date" value={formData.due_date} onChange={e => setFormData(f => ({ ...f, due_date: e.target.value }))}
                style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
            </div>
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Title</label>
            <input value={formData.title} onChange={e => setFormData(f => ({ ...f, title: e.target.value }))} placeholder="Brief description..."
              style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Description</label>
            <textarea value={formData.description} onChange={e => setFormData(f => ({ ...f, description: e.target.value }))} rows={2}
              style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, resize: "vertical", boxSizing: "border-box" }} />
          </div>
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>MEL Reference</label>
            <input value={formData.mel_reference} onChange={e => setFormData(f => ({ ...f, mel_reference: e.target.value }))} placeholder="e.g. MEL 28-01"
              style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
          </div>
          <Btn primary small onClick={submitItem} disabled={!formData.title.trim() || !formData.aircraft_id}>Save Item</Btn>
        </Card>
      )}

      {/* Sub-tabs */}
      <div style={{ display: "flex", gap: 6, marginBottom: 20, borderBottom: `1px solid ${T.border}` }}>
        {[["squawks","Squawks"],["adsb","AD / SB"],["inspections","Inspections"]].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            padding: "8px 16px", background: "none", border: "none",
            borderBottom: tab === id ? `2px solid ${T.gold}` : "2px solid transparent",
            color: tab === id ? T.gold : T.muted, fontSize: 12, fontFamily: sans,
            cursor: "pointer", marginBottom: -1, fontWeight: tab === id ? 600 : 400
          }}>{label}</button>
        ))}
      </div>

      {tab === "squawks" && (
        <div>
          {/* Edit form for squawk */}
          {editingItem && editingItem._type === "squawk" && (
            <Card style={{ marginBottom: 16, border: `1px solid ${T.gold}33` }}>
              <SectionHead>EDIT SQUAWK</SectionHead>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Title</label>
                  <input value={editingItem.title || ""} onChange={e => setEditingItem(p => ({ ...p, title: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Priority</label>
                  <select value={editingItem.priority || "routine"} onChange={e => setEditingItem(p => ({ ...p, priority: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12 }}>
                    <option value="routine">Routine</option><option value="urgent">Urgent</option><option value="aog">AOG</option>
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Due Date</label>
                  <input type="date" value={editingItem.due_date || ""} onChange={e => setEditingItem(p => ({ ...p, due_date: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>MEL Reference</label>
                  <input value={editingItem.mel_reference || ""} onChange={e => setEditingItem(p => ({ ...p, mel_reference: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Description</label>
                <textarea value={editingItem.description || ""} onChange={e => setEditingItem(p => ({ ...p, description: e.target.value }))} rows={2}
                  style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, resize: "vertical", boxSizing: "border-box" }} />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Btn primary small onClick={saveEditItem}>Save</Btn>
                <Btn ghost small onClick={() => setEditingItem(null)}>Cancel</Btn>
              </div>
            </Card>
          )}
          {squawks.length === 0 ? <div style={{ color: T.muted, fontSize: 13, padding: "20px 0" }}>No squawks recorded.</div> :
            squawks.map(item => (
              <Card key={item.id} style={{ marginBottom: 8, border: `1px solid ${item.status === "open" && item.priority !== "routine" ? (item.priority === "aog" ? T.red : T.amber) + "33" : T.border}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <StatusDot status={item.status === "closed" ? "done" : item.priority === "aog" ? "expired" : item.priority === "urgent" ? "warning" : "pending"} />
                      <span style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{item.title}</span>
                      <Badge color={item.priority === "aog" ? "red" : item.priority === "urgent" ? "amber" : "green"}>{item.priority.toUpperCase()}</Badge>
                      <SourceBadge source={item.source} />
                    </div>
                    <div style={{ fontSize: 11, color: T.muted, fontFamily: mono, marginLeft: 16 }}>
                      {item.tail_number} &nbsp; {item.status.toUpperCase()}
                      {item.mel_reference && <> &nbsp; {item.mel_reference}</>}
                      {item.due_date && <> &nbsp; Due: {item.due_date}</>}
                    </div>
                    {item.description && <div style={{ fontSize: 12, color: T.muted, marginTop: 6, marginLeft: 16 }}>{item.description}</div>}
                  </div>
                  <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                    <Btn ghost small onClick={() => setEditingItem({ id: item.id, title: item.title, description: item.description, priority: item.priority, mel_reference: item.mel_reference, due_date: item.due_date, _type: "squawk" })}>Edit</Btn>
                    {item.status === "closed" ? (
                      <Btn ghost small onClick={() => reopenItem(item.id)}>Reopen</Btn>
                    ) : (
                      <Btn ghost small onClick={() => closeItem(item.id)}>Close</Btn>
                    )}
                    <Btn ghost small onClick={() => deleteItem(item.id)} style={{ color: T.red }}>Delete</Btn>
                  </div>
                </div>
              </Card>
            ))}
        </div>
      )}

      {tab === "adsb" && (
        <div>
          {/* Edit form for AD/SB */}
          {editingItem && editingItem._type === "adsb" && (
            <Card style={{ marginBottom: 16, border: `1px solid ${T.gold}33` }}>
              <SectionHead>EDIT AD/SB</SectionHead>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Title</label>
                  <input value={editingItem.title || ""} onChange={e => setEditingItem(p => ({ ...p, title: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Due Date</label>
                  <input type="date" value={editingItem.due_date || ""} onChange={e => setEditingItem(p => ({ ...p, due_date: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
                </div>
              </div>
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Description</label>
                <textarea value={editingItem.description || ""} onChange={e => setEditingItem(p => ({ ...p, description: e.target.value }))} rows={2}
                  style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, resize: "vertical", boxSizing: "border-box" }} />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Btn primary small onClick={saveEditItem}>Save</Btn>
                <Btn ghost small onClick={() => setEditingItem(null)}>Cancel</Btn>
              </div>
            </Card>
          )}
          {ads.length === 0 ? <div style={{ color: T.muted, fontSize: 13, padding: "20px 0" }}>No AD/SB items tracked.</div> :
            ads.map(item => (
              <Card key={item.id} style={{ marginBottom: 8 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <StatusDot status={item.status === "complied" || item.status === "closed" ? "done" : "warning"} />
                      <span style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{item.title}</span>
                      <Badge color={item.item_type === "ad" ? "amber" : "green"}>{item.item_type.toUpperCase()}</Badge>
                      <SourceBadge source={item.source} />
                    </div>
                    <div style={{ fontSize: 11, color: T.muted, fontFamily: mono, marginLeft: 16 }}>
                      {item.tail_number} &nbsp; {item.status.toUpperCase()}
                      {item.due_date && <> &nbsp; Due: {item.due_date}</>}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                    <Btn ghost small onClick={() => setEditingItem({ id: item.id, title: item.title, description: item.description, due_date: item.due_date, _type: "adsb" })}>Edit</Btn>
                    {item.status === "complied" || item.status === "closed" ? (
                      <Btn ghost small onClick={() => reopenItem(item.id)}>Reopen</Btn>
                    ) : (
                      <Btn ghost small onClick={() => closeItem(item.id)}>Mark Complied</Btn>
                    )}
                    <Btn ghost small onClick={() => deleteItem(item.id)} style={{ color: T.red }}>Delete</Btn>
                  </div>
                </div>
              </Card>
            ))}
        </div>
      )}

      {tab === "inspections" && (
        <div>
          {/* Edit form for inspection */}
          {editingInsp && (
            <Card style={{ marginBottom: 16, border: `1px solid ${T.gold}33` }}>
              <SectionHead>EDIT INSPECTION</SectionHead>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Last Completed</label>
                  <input type="date" value={editingInsp.last_completed || ""} onChange={e => setEditingInsp(p => ({ ...p, last_completed: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Next Due Date</label>
                  <input type="date" value={editingInsp.next_due_date || ""} onChange={e => setEditingInsp(p => ({ ...p, next_due_date: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Next Due Hours</label>
                  <input type="number" value={editingInsp.next_due_hours || ""} onChange={e => setEditingInsp(p => ({ ...p, next_due_hours: e.target.value ? Number(e.target.value) : null }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Current Hours</label>
                  <input type="number" value={editingInsp.current_hours || ""} onChange={e => setEditingInsp(p => ({ ...p, current_hours: e.target.value ? Number(e.target.value) : null }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12, boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize: 11, color: T.muted, display: "block", marginBottom: 4 }}>Status</label>
                  <select value={editingInsp.status || "current"} onChange={e => setEditingInsp(p => ({ ...p, status: e.target.value }))}
                    style={{ width: "100%", padding: "8px 10px", background: T.surface, color: T.text, border: `1px solid ${T.border}`, borderRadius: 6, fontSize: 12 }}>
                    <option value="current">Current</option><option value="due_soon">Due Soon</option><option value="overdue">Overdue</option>
                  </select>
                </div>
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <Btn primary small onClick={saveEditInsp}>Save</Btn>
                <Btn ghost small onClick={() => setEditingInsp(null)}>Cancel</Btn>
              </div>
            </Card>
          )}
          {inspList.length === 0 ? <div style={{ color: T.muted, fontSize: 13, padding: "20px 0" }}>No inspections tracked.</div> :
            inspList.map(insp => (
              <Card key={insp.id} style={{ marginBottom: 8, border: `1px solid ${insp.status === "overdue" ? T.red + "33" : insp.status === "due_soon" ? T.amber + "33" : T.border}` }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <StatusDot status={insp.status === "current" ? "done" : insp.status === "due_soon" ? "warning" : "overdue"} />
                      <span style={{ fontSize: 14, fontWeight: 600, color: T.text }}>{insp.inspection_type.replace(/_/g, " ").toUpperCase()}</span>
                      <SourceBadge source={insp.source} />
                    </div>
                    <div style={{ fontSize: 11, color: T.muted, fontFamily: mono, marginTop: 4, marginLeft: 16 }}>
                      {insp.tail_number} &nbsp; Last: {insp.last_completed || "—"}
                      {insp.next_due_date && <> &nbsp; Next: {insp.next_due_date}</>}
                      {insp.next_due_hours && <> &nbsp; Due at {insp.next_due_hours}hrs</>}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <Btn ghost small onClick={() => setEditingInsp({ id: insp.id, last_completed: insp.last_completed, next_due_date: insp.next_due_date, next_due_hours: insp.next_due_hours, current_hours: insp.current_hours, status: insp.status })}>Edit</Btn>
                    <Badge color={insp.status === "current" ? "green" : insp.status === "due_soon" ? "amber" : "red"}>
                      {insp.status === "current" ? "CURRENT" : insp.status === "due_soon" ? "DUE SOON" : "OVERDUE"}
                    </Badge>
                    <Btn ghost small onClick={() => deleteInspection(insp.id)} style={{ color: T.red }}>Delete</Btn>
                  </div>
                </div>
              </Card>
            ))}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// DOCUSIGN MODULE
// ═══════════════════════════════════════════════════════════════
function DocuSignModule() {
  const [releases, setReleases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("status");

  useEffect(() => {
    fetch(`${API}/docusign/releases`).then(r => r.json())
      .then(setReleases).catch(() => setReleases([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div style={{ fontSize: 22, fontWeight: 700, color: T.text, marginBottom: 6 }}>Dispatch Release</div>
      <div style={{ fontSize: 13, color: T.muted, marginBottom: 20 }}>Track pilot signatures on dispatch releases via DocuSign.</div>

      <div style={{ display: "flex", gap: 6, marginBottom: 20, borderBottom: `1px solid ${T.border}` }}>
        {[["status","Release Status"],["setup","Setup Guide"],["code","Integration Code"]].map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} style={{
            padding: "8px 16px", background: "none", border: "none",
            borderBottom: tab === id ? `2px solid ${T.gold}` : "2px solid transparent",
            color: tab === id ? T.gold : T.muted, fontSize: 12, fontFamily: sans,
            cursor: "pointer", marginBottom: -1, fontWeight: tab === id ? 600 : 400
          }}>{label}</button>
        ))}
      </div>

      {tab === "status" && (
        <div>
          {loading ? <div style={{ color: T.muted, fontSize: 13 }}>Loading...</div> :
           releases.length === 0 ? <div style={{ color: T.muted, fontSize: 13 }}>No flights found.</div> :
           releases.map(r => (
            <Card key={r.flight_id} style={{ marginBottom: 8, border: `1px solid ${r.release_status === "signed" ? T.green + "33" : r.release_status === "pending" ? T.amber + "33" : T.border}` }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 600, color: T.text }}>{r.route}</div>
                  <div style={{ fontSize: 11, color: T.muted, marginTop: 2, fontFamily: mono }}>{r.date} &nbsp; PIC: {r.pic_name}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <Badge color={r.release_status === "signed" ? "green" : r.release_status === "pending" ? "amber" : "red"}>
                    {r.release_status === "signed" ? "Signed" : r.release_status === "pending" ? "Awaiting" : "Not Sent"}
                  </Badge>
                  {r.signed_at && <div style={{ fontSize: 10, color: T.muted, marginTop: 4, fontFamily: mono }}>{r.signed_at}</div>}
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === "setup" && (
        <Card>
          <SectionHead>SETUP — 5 STEPS</SectionHead>
          {[
            { n:1, title:"Create DocuSign Developer Account", body:"Sign up at developers.docusign.com. Create an Integration Key under Settings > Apps and Keys. Select JWT grant type." },
            { n:2, title:"Create Dispatch Release Template", body:'Create an envelope template. Add a Custom Text Field named "flight_id" to link signed envelopes back to flights.' },
            { n:3, title:"Register Connect Webhook", body:"Settings > Connect > Add Configuration > Custom. URL: your-server/api/docusign/webhook. Events: Completed, Declined, Voided. Enable HMAC." },
            { n:4, title:"Configure Environment Variables", body:"Add DOCUSIGN_INTEGRATION_KEY, DOCUSIGN_ACCOUNT_ID, DOCUSIGN_USER_ID, DOCUSIGN_WEBHOOK_SECRET to .env" },
            { n:5, title:"Test End to End", body:"Send a test envelope, sign it, check Connect logs for 200, verify status updates in the hub." },
          ].map(s => (
            <div key={s.n} style={{ display: "flex", gap: 14, padding: "12px 0", borderBottom: `1px solid ${T.border}44` }}>
              <span style={{ background: T.gold, color: "#fff", width: 24, height: 24, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 700, flexShrink: 0, fontFamily: mono }}>{s.n}</span>
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: T.text, marginBottom: 4 }}>{s.title}</div>
                <div style={{ fontSize: 12, color: T.muted, lineHeight: 1.6 }}>{s.body}</div>
              </div>
            </div>
          ))}
        </Card>
      )}

      {tab === "code" && (
        <Card style={{ background: T.dark }}>
          <SectionHead>NODE.JS WEBHOOK RECEIVER</SectionHead>
          <pre style={{ margin: 0, fontSize: 11, color: T.goldLight, fontFamily: mono, lineHeight: 1.7, overflowX: "auto" }}>{`// POST /api/docusign/webhook
router.post('/webhook',
  express.raw({ type: '*/*' }),
  requireDocuSignHMAC,
  async (req, res) => {
    const { envelopeId, status, completedDateTime }
      = req.parsedBody.data.envelopeSummary;
    const flightId = req.parsedBody.data.envelopeSummary
      .customFields.textCustomFields
      .find(f => f.name === 'flight_id').value;
    if (status === 'completed') {
      await releases.updateByEnvelope(envelopeId, {
        status: 'signed', signed_at: completedDateTime
      });
    }
    res.status(200).end();
  }
);`}</pre>
        </Card>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MAIN APP
// ═══════════════════════════════════════════════════════════════
export default function OpsHub() {
  const [tab, setTab] = useState("dashboard");
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [selectedFlight, setSelectedFlight] = useState(null);
  const [error, setError] = useState(null);

  const fetchDashboard = useCallback(async () => {
    try {
      const data = await fetch(`${API}/dashboard`).then(r => r.json());
      if (data.error) throw new Error(data.error);
      setDashboard(data);
      setError(null);
    } catch (e) {
      setError("Cannot reach backend at localhost:3001 — run npm start in the ops-hub-backend folder");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
    const t = setInterval(fetchDashboard, POLL_MS);
    return () => clearInterval(t);
  }, [fetchDashboard]);

  const scanGmail = async () => {
    setScanning(true); setScanResult(null);
    try {
      const data = await fetch(`${API}/scan`, { method: "POST" }).then(r => r.json());
      setScanResult(data);
      await fetchDashboard();
    } catch (e) { setScanResult({ error: e.message }); }
    setScanning(false);
  };

  const navigate = (tabId) => setTab(tabId);

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100vh", background: T.surface, color: T.text, fontFamily: sans }}>
      {/* Header */}
      <div style={{ background: T.dark, borderBottom: `1px solid ${T.border}`, padding: "0 32px", display: "flex", alignItems: "center", justifyContent: "space-between", height: 56, flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: T.gold, fontFamily: mono, letterSpacing: "-0.02em" }}>135ops</span>
          <span style={{ fontSize: 11, color: "#8a94a6", letterSpacing: "0.12em" }}>OPERATIONS HUB</span>
          <span style={{ fontSize: 10, color: T.gold, background: T.gold + "22", border: `1px solid ${T.gold}55`, borderRadius: 4, padding: "3px 8px", fontFamily: mono, letterSpacing: "0.08em", fontWeight: 700 }}>DEMO — SAMPLE DATA</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {error && <span style={{ fontSize: 11, color: T.red }}>Backend offline</span>}
          <Btn ghost small onClick={fetchDashboard} disabled={loading} style={{ color: "#ccc", borderColor: "#444" }}>Refresh</Btn>
        </div>
      </div>

      {/* Nav */}
      <Nav active={tab} setActive={setTab} />

      {/* Body */}
      <div style={{ flex: 1, overflow: "auto" }}>
        <div style={{ padding: "28px 32px", maxWidth: 1400, margin: "0 auto" }}>
          {error && tab === "dashboard" && (
            <div style={{ background: T.redBg, border: `1px solid ${T.red}33`, borderRadius: 8, padding: "14px 18px", marginBottom: 24, fontSize: 13, color: T.red }}>{error}</div>
          )}
          {loading && tab === "dashboard" ? (
            <div style={{ color: T.muted, fontSize: 13 }}>Loading...</div>
          ) : (
            <>
              {tab === "dashboard"    && <Dashboard dashboard={dashboard} onScan={scanGmail} scanning={scanning} scanResult={scanResult} onSelectFlight={setSelectedFlight} onNavigate={navigate} onRefresh={fetchDashboard} />}
              {tab === "frat"         && <FRATModule onDashboardRefresh={fetchDashboard} />}
              {tab === "wb"           && <WBModule />}
              {tab === "crew"         && <CrewModule />}
              {tab === "maintenance"  && <MaintenanceModule />}
              {tab === "docusign"     && <DocuSignModule />}
            </>
          )}
        </div>
      </div>

      {/* Flight detail panel */}
      {selectedFlight && <FlightDetail flight={selectedFlight} onClose={() => setSelectedFlight(null)} onNavigate={navigate} onDeleted={fetchDashboard} />}
    </div>
  );
}
