// Sample fleet for the marketing demo. Fictional operator, pilots, and tail numbers —
// nothing here is a real person's contact info or a real aircraft registration.
const uid = () => "id-" + Math.random().toString(36).slice(2, 10);

const today = new Date().toISOString().split("T")[0];
const daysFrom = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
};

export function seedState() {
  const acftCJ3 = uid(), acftKA = uid(), acftPC12 = uid();
  const aircraft = [
    { id: acftCJ3, tail_number: "N512AC", type: "Citation CJ3", home_airport: "KTEB", empty_weight_lbs: 10420, max_gross_weight_lbs: 13870, cg_fwd_limit: 207.0, cg_aft_limit: 216.5 },
    { id: acftKA, tail_number: "N88CJ", type: "King Air 350", home_airport: "KASE", empty_weight_lbs: 9700, max_gross_weight_lbs: 15000, cg_fwd_limit: 180.0, cg_aft_limit: 195.0 },
    { id: acftPC12, tail_number: "N204RH", type: "Pilatus PC-12", home_airport: "KJAC", empty_weight_lbs: 6400, max_gross_weight_lbs: 10450, cg_fwd_limit: 175.0, cg_aft_limit: 185.0 },
  ];

  const pAlex = uid(), pMorgan = uid();
  const pilots = [
    { id: pAlex, name: "Alex Rivera", email: "alex.rivera@acmeaircharter.com", phone: "5551230100", certificates: "ATP / CMEL / IR", base_airport: "KTEB" },
    { id: pMorgan, name: "Morgan Chen", email: "morgan.chen@acmeaircharter.com", phone: "5551230177", certificates: "ATP / CMEL / IR", base_airport: "KASE" },
  ];

  const pilot_currencies = [
    { id: uid(), pilot_id: pAlex, currency_type: "medical", expiry_date: daysFrom(140), rolling_count: null, last_event_date: null, source: "manual" },
    { id: uid(), pilot_id: pAlex, currency_type: "bfr", expiry_date: daysFrom(210), rolling_count: null, last_event_date: null, source: "manual" },
    { id: uid(), pilot_id: pAlex, currency_type: "ipc", expiry_date: daysFrom(95), rolling_count: null, last_event_date: null, source: "manual" },
    { id: uid(), pilot_id: pAlex, currency_type: "checkride_135", expiry_date: daysFrom(160), rolling_count: null, last_event_date: null, source: "manual" },
    { id: uid(), pilot_id: pAlex, currency_type: "landings_day", expiry_date: null, rolling_count: 9, last_event_date: daysFrom(-4), source: "email_scan" },
    { id: uid(), pilot_id: pAlex, currency_type: "landings_night", expiry_date: null, rolling_count: 2, last_event_date: daysFrom(-30), source: "email_scan" },
    { id: uid(), pilot_id: pAlex, currency_type: "approaches", expiry_date: null, rolling_count: 8, last_event_date: daysFrom(-10), source: "email_scan" },
    { id: uid(), pilot_id: pAlex, currency_type: "holds", expiry_date: null, rolling_count: 2, last_event_date: daysFrom(-10), source: "email_scan" },
    { id: uid(), pilot_id: pAlex, currency_type: "total_time_90", expiry_date: null, rolling_count: 62.4, last_event_date: daysFrom(-4), source: "email_scan" },

    { id: uid(), pilot_id: pMorgan, currency_type: "medical", expiry_date: daysFrom(-6), rolling_count: null, last_event_date: null, source: "manual" },
    { id: uid(), pilot_id: pMorgan, currency_type: "bfr", expiry_date: daysFrom(300), rolling_count: null, last_event_date: null, source: "manual" },
    { id: uid(), pilot_id: pMorgan, currency_type: "ipc", expiry_date: daysFrom(250), rolling_count: null, last_event_date: null, source: "manual" },
    { id: uid(), pilot_id: pMorgan, currency_type: "checkride_135", expiry_date: daysFrom(300), rolling_count: null, last_event_date: null, source: "manual" },
    { id: uid(), pilot_id: pMorgan, currency_type: "landings_day", expiry_date: null, rolling_count: 5, last_event_date: daysFrom(-8), source: "email_scan" },
    { id: uid(), pilot_id: pMorgan, currency_type: "landings_night", expiry_date: null, rolling_count: 3, last_event_date: daysFrom(-15), source: "email_scan" },
    { id: uid(), pilot_id: pMorgan, currency_type: "approaches", expiry_date: null, rolling_count: 4, last_event_date: daysFrom(-20), source: "email_scan" },
    { id: uid(), pilot_id: pMorgan, currency_type: "holds", expiry_date: null, rolling_count: 1, last_event_date: daysFrom(-20), source: "email_scan" },
    { id: uid(), pilot_id: pMorgan, currency_type: "total_time_90", expiry_date: null, rolling_count: 48.1, last_event_date: daysFrom(-8), source: "email_scan" },
  ];

  const f1 = uid(), f2 = uid(), f3 = uid();
  const flights = [
    { id: f1, flight_number: "F-1001", aircraft_id: acftCJ3, pic_id: pAlex, sic_id: null, departure: "KTEB", destination: "KPBI", route: "KTEB DCT KPBI", date: daysFrom(-1), etd: "1300Z", ete: "2:35", altitude: "FL410", souls: 6, status: "planned" },
    { id: f2, flight_number: "F-1002", aircraft_id: acftKA, pic_id: pMorgan, sic_id: null, departure: "KASE", destination: "KJAC", route: "KASE DCT KJAC", date: today, etd: "1600Z", ete: "0:55", altitude: "17000", souls: 4, status: "planned" },
    { id: f3, flight_number: "F-1003", aircraft_id: acftPC12, pic_id: pAlex, sic_id: null, departure: "KJAC", destination: "KTEB", route: "KJAC DCT KTEB", date: daysFrom(1), etd: "1400Z", ete: "3:20", altitude: "FL280", souls: 5, status: "planned" },
  ];

  const frat_reports = [
    { id: uid(), flight_id: f1, pilot_id: pAlex, scores_json: JSON.stringify({ pilot_hours: 0, hours_type: 0, recent_90: 0, fatigue: 0, acft_suit: 0, perf_margin: 0, maint_status: 0, wx_ceiling: 1, wx_vis: 0, wx_wind: 1, wx_icing: 0, terrain: 0, airspace: 1, airport_fam: 0, night: 0 }), notes_json: "{}", total_score: 3, risk_level: "LOW RISK — Go", source_email: "auto_scan", status: "submitted", created_at: daysFrom(-1) + "T12:05:00Z" },
  ];

  const wb_records = [
    { id: uid(), flight_id: f1, aircraft_tail: "N512AC", aircraft_type: "Citation CJ3", wb_date: daysFrom(-1), within_limits: 1, takeoff_weight_lbs: 12980, max_gross_weight_lbs: 13870, zero_fuel_weight_lbs: 11400, fuel_weight_lbs: 1580, payload_lbs: 980, baggage_lbs: 120, cg_takeoff_inches: 211.2, cg_fwd_limit_inches: 207.0, cg_aft_limit_inches: 216.5, cg_within_envelope: 1, passengers_json: JSON.stringify([{ name: "Passenger 1", weight_lbs: 180 }, { name: "Passenger 2", weight_lbs: 165 }]), prepared_by_email: "alex.rivera@acmeaircharter.com", source_email: "imap_scan", created_at: daysFrom(-1) + "T12:00:00Z" },
    // Deliberately over gross — this is the record that shows the safety catch working
    { id: uid(), flight_id: f3, aircraft_tail: "N204RH", aircraft_type: "Pilatus PC-12", wb_date: daysFrom(1), within_limits: 0, takeoff_weight_lbs: 10680, max_gross_weight_lbs: 10450, zero_fuel_weight_lbs: 9200, fuel_weight_lbs: 1480, payload_lbs: 1600, baggage_lbs: 210, cg_takeoff_inches: 181.4, cg_fwd_limit_inches: 175.0, cg_aft_limit_inches: 185.0, cg_within_envelope: 1, passengers_json: JSON.stringify([{ name: "Passenger 1", weight_lbs: 190 }, { name: "Passenger 2", weight_lbs: 175 }, { name: "Passenger 3", weight_lbs: 205 }]), prepared_by_email: "alex.rivera@acmeaircharter.com", source_email: "imap_scan", created_at: daysFrom(1) + "T09:40:00Z" },
    // Unlinked — scanned but not yet matched to a flight, to show the manual-match flow
    { id: uid(), flight_id: null, aircraft_tail: "N88CJ", aircraft_type: "King Air 350", wb_date: daysFrom(2), within_limits: 1, takeoff_weight_lbs: 14200, max_gross_weight_lbs: 15000, zero_fuel_weight_lbs: 12800, fuel_weight_lbs: 1400, payload_lbs: 1150, baggage_lbs: 90, cg_takeoff_inches: 188.0, cg_fwd_limit_inches: 180.0, cg_aft_limit_inches: 195.0, cg_within_envelope: 1, passengers_json: JSON.stringify([]), prepared_by_email: null, source_email: "imap_scan", created_at: daysFrom(2) + "T08:15:00Z" },
  ];

  const maintenance_items = [
    { id: uid(), aircraft_id: acftKA, item_type: "squawk", title: "Left main gear position indicator inop", description: "Indicator light does not illuminate on gear extension. Grounding until repaired.", status: "open", priority: "aog", mel_reference: null, due_date: null, due_hours: null, completed_date: null, completed_by: null, source: "email_scan" },
    { id: uid(), aircraft_id: acftPC12, item_type: "squawk", title: "APU intermittent start fault", description: "Deferred per MEL — dispatch on external power only.", status: "deferred", priority: "urgent", mel_reference: "MEL 49-1", due_date: daysFrom(10), due_hours: null, completed_date: null, completed_by: null, source: "manual" },
    { id: uid(), aircraft_id: acftCJ3, item_type: "squawk", title: "Cabin door seal showing wear", description: null, status: "open", priority: "routine", mel_reference: null, due_date: null, due_hours: null, completed_date: null, completed_by: null, source: "manual" },
    { id: uid(), aircraft_id: acftKA, item_type: "ad", title: "AD 2025-14-06 — Fuel pump inspection", description: "Recurring inspection AD.", status: "open", priority: "routine", mel_reference: null, due_date: daysFrom(21), due_hours: null, completed_date: null, completed_by: null, source: "email_scan" },
  ];

  const inspections = [
    { id: uid(), aircraft_id: acftKA, inspection_type: "100hr", last_completed: daysFrom(-115), next_due_date: null, next_due_hours: 2450, current_hours: 2461, status: "overdue", source: "email_scan" },
    { id: uid(), aircraft_id: acftCJ3, inspection_type: "annual", last_completed: daysFrom(-350), next_due_date: daysFrom(15), next_due_hours: null, current_hours: null, status: "due_soon", source: "manual" },
    { id: uid(), aircraft_id: acftPC12, inspection_type: "phase", last_completed: daysFrom(-40), next_due_date: daysFrom(140), next_due_hours: null, current_hours: null, status: "current", source: "manual" },
  ];

  const dispatch_releases = [
    { id: uid(), flight_id: f1, envelope_id: "demo-env-001", status: "signed", sent_at: daysFrom(-1) + "T11:00:00Z", signed_at: daysFrom(-1) + "T11:20:00Z", declined_at: null, signer_email: "alex.rivera@acmeaircharter.com", signer_name: "Alex Rivera" },
    { id: uid(), flight_id: f2, envelope_id: "demo-env-002", status: "pending", sent_at: today + "T09:00:00Z", signed_at: null, declined_at: null, signer_email: "morgan.chen@acmeaircharter.com", signer_name: "Morgan Chen" },
    { id: uid(), flight_id: f3, envelope_id: null, status: "not_sent", sent_at: null, signed_at: null, declined_at: null, signer_email: null, signer_name: null },
  ];

  return { aircraft, pilots, pilot_currencies, flights, frat_reports, wb_records, maintenance_items, inspections, dispatch_releases };
}

export { uid, today, daysFrom };
