// Fakes the ops-hub-backend REST API entirely in the browser so this build can run as a
// static site (GitHub Pages) with no server, no real Gmail access, and no Anthropic key.
// App.jsx is untouched — this just intercepts window.fetch for any URL containing "/api/".
import { seedState, uid, today, daysFrom } from "./mockData";

const state = seedState();
let scanUsed = false;

const delay = (ms) => new Promise((r) => setTimeout(r, ms));
const json = (data, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => data,
});

function getAircraft(id) { return state.aircraft.find((a) => a.id === id) || null; }
function getPilot(id) { return state.pilots.find((p) => p.id === id) || null; }

function withJoins(f) {
  const a = getAircraft(f.aircraft_id);
  const pic = getPilot(f.pic_id);
  const sic = getPilot(f.sic_id);
  return {
    ...f,
    tail_number: a?.tail_number || null,
    aircraft_type: a?.type || null,
    pic_name: pic?.name || null,
    pic_email: pic?.email || null,
    sic_name: sic?.name || null,
  };
}

function withDashboardFields(f) {
  const frats = state.frat_reports.filter((r) => r.flight_id === f.id).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const wbs = state.wb_records.filter((r) => r.flight_id === f.id).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const release = state.dispatch_releases.find((r) => r.flight_id === f.id) || null;
  return {
    ...withJoins(f),
    frat_count: frats.filter((r) => r.status === "submitted").length,
    frat_score: frats[0]?.total_score ?? null,
    frat_risk: frats[0]?.risk_level ?? null,
    frat_status: frats[0]?.status ?? null,
    wb_count: wbs.length,
    wb_within_limits: wbs[0]?.within_limits ?? null,
    release_status: release?.status || "not_sent",
    release_signed_at: release?.signed_at || null,
  };
}

function buildDashboard() {
  const flights = state.flights.map(withDashboardFields).sort((a, b) => (a.date < b.date ? -1 : 1));

  const alerts = [];
  const currWithPilot = state.pilot_currencies.map((c) => ({ ...c, pilot: getPilot(c.pilot_id) }));
  currWithPilot.forEach((row) => {
    if (row.expiry_date) {
      const daysLeft = Math.ceil((new Date(row.expiry_date) - new Date()) / 86400000);
      if (daysLeft <= 60) alerts.push({ pilot_id: row.pilot_id, pilot_name: row.pilot?.name, currency_type: row.currency_type, expiry_date: row.expiry_date, days_remaining: daysLeft, expired: daysLeft < 0 });
    }
    if (row.rolling_count !== null && row.rolling_count !== undefined) {
      const required = { landings_day: 3, landings_night: 3, approaches: 6, holds: 1 }[row.currency_type] || 0;
      if (required && row.rolling_count < required) alerts.push({ pilot_id: row.pilot_id, pilot_name: row.pilot?.name, currency_type: row.currency_type, count: row.rolling_count, required, expired: true });
    }
  });
  alerts.sort((a, b) => (a.days_remaining ?? -999) - (b.days_remaining ?? -999));

  const openMaint = state.maintenance_items.filter((i) => i.status === "open" || i.status === "deferred");
  const overdueInsp = state.inspections.filter((i) => i.status === "overdue" || i.status === "due_soon");

  return {
    flights,
    alerts: alerts.slice(0, 10),
    maintenance: {
      open_items: openMaint.map((i) => ({ ...i, tail_number: getAircraft(i.aircraft_id)?.tail_number, aircraft_type: getAircraft(i.aircraft_id)?.type })),
      overdue_inspections: overdueInsp,
      total_open: openMaint.length,
      total_overdue: overdueInsp.filter((i) => i.status === "overdue").length,
      aog_count: openMaint.filter((i) => i.priority === "aog").length,
      urgent_count: openMaint.filter((i) => i.priority === "urgent").length,
      total_due_soon: overdueInsp.filter((i) => i.status === "due_soon").length,
    },
    summary: {
      total: flights.length,
      today: flights.filter((f) => f.date === today).length,
      pending_releases: flights.filter((f) => !f.release_status || f.release_status === "not_sent" || f.release_status === "pending").length,
      frat_missing: flights.filter((f) => !f.frat_count).length,
      wb_missing: flights.filter((f) => !f.wb_count).length,
      maintenance_open: openMaint.length,
      alerts_count: alerts.filter((a) => a.expired).length,
    },
    gmail_authorized: true,
  };
}

function buildCrew() {
  return state.pilots.map((p) => ({
    ...p,
    currencies: state.pilot_currencies.filter((c) => c.pilot_id === p.id).map((c) => ({ currency_type: c.currency_type, expiry_date: c.expiry_date, rolling_count: c.rolling_count, last_event_date: c.last_event_date, source: c.source })),
  }));
}

function buildMaintenance() {
  const items = state.maintenance_items.map((i) => ({ ...i, tail_number: getAircraft(i.aircraft_id)?.tail_number, aircraft_type: getAircraft(i.aircraft_id)?.type }));
  const insp = state.inspections.map((i) => ({ ...i, tail_number: getAircraft(i.aircraft_id)?.tail_number, aircraft_type: getAircraft(i.aircraft_id)?.type }));
  const openItems = items.filter((i) => i.status === "open" || i.status === "deferred");
  const overdue = insp.filter((i) => i.status === "overdue" || i.status === "due_soon");
  return {
    items,
    inspections: insp,
    summary: {
      open_squawks: openItems.filter((i) => i.item_type === "squawk").length,
      open_ads: openItems.filter((i) => i.item_type === "ad").length,
      open_sbs: openItems.filter((i) => i.item_type === "sb").length,
      deferred: openItems.filter((i) => i.status === "deferred").length,
      overdue_inspections: overdue.filter((i) => i.status === "overdue").length,
      due_soon_inspections: overdue.filter((i) => i.status === "due_soon").length,
      total_open: openItems.length,
    },
  };
}

function buildReleases() {
  return state.flights.map((f) => {
    const release = state.dispatch_releases.find((r) => r.flight_id === f.id) || null;
    return {
      flight_id: f.id, flight_number: f.flight_number,
      route: `${f.departure} → ${f.destination}`, date: f.date, pic_name: getPilot(f.pic_id)?.name,
      release_status: release?.status || "not_sent", envelope_id: release?.envelope_id,
      signed_at: release?.signed_at, sent_at: release?.sent_at,
    };
  });
}

function buildTemplates() {
  return state.flights.map((f) => {
    const a = getAircraft(f.aircraft_id);
    const pic = getPilot(f.pic_id);
    return { departure: f.departure, destination: f.destination, route: f.route, altitude: f.altitude, tail_number: a?.tail_number, aircraft_type: a?.type, aircraft_id: f.aircraft_id, pic_name: pic?.name, pic_id: f.pic_id, souls: f.souls, ete: f.ete, last_flown: f.date, times_flown: 1 };
  });
}

const FRAT_ITEMS_AUTO = ["acft_suit", "perf_margin", "maint_status", "wx_ceiling", "wx_vis", "wx_wind", "wx_icing", "terrain", "airspace", "airport_fam", "night"];

function mockAnalyzeFrat() {
  const scores = { acft_suit: 0, perf_margin: 0, maint_status: 0, wx_ceiling: 1, wx_vis: 0, wx_wind: 1, wx_icing: 0, terrain: 0, airspace: 1, airport_fam: 0, night: 1 };
  const notes = { wx_ceiling: "2,200 ft AGL forecast at ETA", wx_wind: "16 kt gusting 24", airspace: "Class B transition", night: "Arrival after local sunset" };
  return {
    flight: { departure: "KTEB", destination: "KBED", aircraft: "Citation CJ3", tail: "N512AC", date: today, route: "KTEB DCT KBED", altitude: "FL390", ete: "0:45", souls: 4 },
    scores, notes,
  };
}

function mockAnalyzeWb() {
  return {
    aircraft_tail: "N512AC", aircraft_type: "Citation CJ3", wb_date: today,
    within_limits: true, takeoff_weight_lbs: 13210, max_gross_weight_lbs: 13870,
    zero_fuel_weight_lbs: 11550, fuel_weight_lbs: 1660, payload_lbs: 1130, baggage_lbs: 140,
    cg_takeoff_inches: 210.8, cg_fwd_limit_inches: 207.0, cg_aft_limit_inches: 216.5, cg_within_envelope: true,
    passengers: [{ name: "Passenger 1", weight_lbs: 175 }, { name: "Passenger 2", weight_lbs: 160 }, { name: "Passenger 3", weight_lbs: 190 }],
  };
}

async function handle(method, path, query, body) {
  // /dashboard
  if (method === "GET" && path === "/dashboard") return json(buildDashboard());

  // /scan
  if (method === "POST" && path === "/scan") {
    await delay(1400);
    if (scanUsed) {
      return json({ success: true, results: { new_flights: 0, new_wb: 0, new_frat: 0, currency_updates: 0, maintenance_updates: 0, updated: 0, errors: [], scanned_at: new Date().toISOString() } });
    }
    scanUsed = true;
    const newFlightId = uid();
    state.flights.push({ id: newFlightId, flight_number: "F-1004", aircraft_id: state.aircraft[0].id, pic_id: state.pilots[0].id, sic_id: null, departure: "KPBI", destination: "KTEB", route: "KPBI DCT KTEB", date: daysFrom(2), etd: "1830Z", ete: "2:30", altitude: "FL390", souls: 4, status: "planned" });
    state.frat_reports.push({ id: uid(), flight_id: newFlightId, pilot_id: state.pilots[0].id, scores_json: JSON.stringify({ acft_suit: 0, perf_margin: 1, maint_status: 0, wx_ceiling: 0, wx_vis: 0, wx_wind: 0, wx_icing: 0, terrain: 0, airspace: 0, airport_fam: 0, night: 0 }), notes_json: "{}", total_score: 1, risk_level: "LOW RISK — Go", source_email: "auto_scan", status: "draft", created_at: new Date().toISOString() });
    const currency = state.pilot_currencies.find((c) => c.pilot_id === state.pilots[0].id && c.currency_type === "landings_day");
    if (currency) { currency.rolling_count += 1; currency.last_event_date = today; }
    return json({ success: true, results: { new_flights: 1, new_wb: 0, new_frat: 1, currency_updates: 1, maintenance_updates: 0, updated: 0, errors: [], scanned_at: new Date().toISOString() } });
  }

  // /flights/templates
  if (method === "GET" && path === "/flights/templates") return json(buildTemplates());

  // /aircraft
  if (method === "GET" && path === "/aircraft") return json(state.aircraft);

  // /crew
  if (method === "GET" && path === "/crew") return json(buildCrew());

  // /flights/:id/wb
  let m = path.match(/^\/flights\/([^/]+)\/wb$/);
  if (m && method === "GET") return json(state.wb_records.filter((r) => r.flight_id === m[1]).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)));

  // /flights/:id/frat
  m = path.match(/^\/flights\/([^/]+)\/frat$/);
  if (m && method === "GET") return json(state.frat_reports.filter((r) => r.flight_id === m[1]).sort((a, b) => (a.created_at < b.created_at ? 1 : -1)));
  if (m && method === "POST") {
    const rec = { id: uid(), flight_id: m[1], pilot_id: body.pilot_id || null, scores_json: JSON.stringify(body.scores || {}), notes_json: JSON.stringify(body.notes || {}), total_score: body.total_score, risk_level: body.risk_level, source_email: body.source_email || "pilot_manual", status: "submitted", created_at: new Date().toISOString() };
    state.frat_reports.push(rec);
    return json(rec, 201);
  }

  // /flights/:id/frat/:fratId
  m = path.match(/^\/flights\/([^/]+)\/frat\/([^/]+)$/);
  if (m && method === "PUT") {
    const rec = state.frat_reports.find((r) => r.id === m[2]);
    if (!rec) return json({ error: "not found" }, 404);
    Object.assign(rec, { scores_json: JSON.stringify(body.scores || {}), notes_json: JSON.stringify(body.notes || {}), total_score: body.total_score, risk_level: body.risk_level, source_email: "pilot_edited", status: "submitted" });
    return json(rec);
  }

  // /flights (create), /flights/:id (delete)
  if (method === "POST" && path === "/flights") {
    if (!body.departure?.trim() || !body.destination?.trim()) return json({ error: "departure and destination are required" }, 400);
    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) return json({ error: "date is required in YYYY-MM-DD format" }, 400);
    const rec = { id: uid(), flight_number: null, sic_id: null, route: null, etd: null, ete: null, altitude: null, souls: null, status: "planned", ...body };
    state.flights.push(rec);
    return json(withJoins(rec), 201);
  }
  m = path.match(/^\/flights\/([^/]+)$/);
  if (m && method === "DELETE") {
    state.flights = state.flights.filter((f) => f.id !== m[1]);
    state.frat_reports = state.frat_reports.filter((r) => r.flight_id !== m[1]);
    state.wb_records = state.wb_records.filter((r) => r.flight_id !== m[1]);
    state.dispatch_releases = state.dispatch_releases.filter((r) => r.flight_id !== m[1]);
    return json({ success: true });
  }

  // /wb
  if (method === "GET" && path === "/wb") {
    if (query.get("unlinked") === "true") return json(state.wb_records.filter((r) => !r.flight_id));
    return json(state.wb_records);
  }
  m = path.match(/^\/wb\/([^/]+)$/);
  if (m && method === "PATCH") {
    const rec = state.wb_records.find((r) => r.id === m[1]);
    if (rec) Object.assign(rec, body);
    return json({ success: true });
  }
  if (m && method === "DELETE") {
    state.wb_records = state.wb_records.filter((r) => r.id !== m[1]);
    return json({ success: true });
  }

  // /analyze/*
  if (method === "POST" && path === "/analyze/frat") { await delay(1100); return json(mockAnalyzeFrat()); }
  if (method === "POST" && path === "/analyze/wb") { await delay(1100); return json(mockAnalyzeWb()); }

  // /maintenance
  if (method === "GET" && path === "/maintenance") return json(buildMaintenance());
  if (method === "POST" && path === "/maintenance") {
    const rec = { id: uid(), status: "open", source: "manual", ...body };
    state.maintenance_items.push(rec);
    return json(rec, 201);
  }
  m = path.match(/^\/maintenance\/inspections\/([^/]+)$/);
  if (m && method === "PATCH") {
    const rec = state.inspections.find((i) => i.id === m[1]);
    if (rec) Object.assign(rec, body);
    return json(rec || {});
  }
  if (m && method === "DELETE") {
    state.inspections = state.inspections.filter((i) => i.id !== m[1]);
    return json({ success: true });
  }
  m = path.match(/^\/maintenance\/([^/]+)$/);
  if (m && method === "PATCH") {
    const rec = state.maintenance_items.find((i) => i.id === m[1]);
    if (rec) Object.assign(rec, body);
    return json(rec || {});
  }
  if (m && method === "DELETE") {
    state.maintenance_items = state.maintenance_items.filter((i) => i.id !== m[1]);
    return json({ success: true });
  }

  // /docusign/releases
  if (method === "GET" && path === "/docusign/releases") return json(buildReleases());

  return json({ error: `mock: no handler for ${method} ${path}` }, 404);
}

export function installMockApi() {
  const realFetch = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = typeof input === "string" ? input : input.url;
    if (!url.includes("/api/")) return realFetch(input, init);

    const afterApi = url.split("/api")[1] || "/";
    const [pathPart, queryPart] = afterApi.split("?");
    const path = pathPart.replace(/\/+$/, "") || "/";
    const query = new URLSearchParams(queryPart || "");
    const method = (init.method || "GET").toUpperCase();
    let body = {};
    if (init.body) { try { body = JSON.parse(init.body); } catch { body = {}; } }

    await delay(120 + Math.random() * 180);
    return handle(method, path, query, body);
  };
}
