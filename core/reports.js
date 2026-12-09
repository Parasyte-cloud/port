// Compliance, operational and audit reports. Every report is computed live from the same records the
// workflow writes, is scoped to what the caller may see, and carries a SHA-256 digest of its content plus
// the audit-chain head at generation time, so an exported copy can be re-generated and verified later.
import * as R from './reference.js';
import { typeLabel, createEngine } from './engine.js';
import { sha256 } from './sha256.js';

const HOUR = 3600e3, DAY = 24 * HOUR;
const r1 = (n) => (n == null || !Number.isFinite(n) ? null : Math.round(n * 10) / 10);
const r2 = (n) => Math.round(n * 100) / 100;
const avg = (a) => (a.length ? r1(a.reduce((x, y) => x + y, 0) / a.length) : null);
const sum = (a) => r2(a.reduce((x, y) => x + (y || 0), 0));
const pct = (n, d) => (d ? Math.round((n / d) * 100) : null);
const ngn = (n) => `NGN ${Math.round(n || 0).toLocaleString('en-US')}`;

// Requirement references point at the synopsis (Synopsis.pdf): SYN-x are the stated objectives and
// capabilities in its text, FLW-xx the twelve steps of its process flow.
export const REPORTS = [
  { id: 'shipments', group: 'Operations', title: 'Shipment register and end-to-end times', refs: ['FLW-12', 'SYN-5'], access: 'all', purpose: 'Every bill of lading with its milestones and the time each stage took, from manifest to delivery.' },
  { id: 'clearance', group: 'Operations', title: 'Customs clearance register', refs: ['FLW-05', 'SYN-9'], access: 'all', purpose: 'Each declaration, its risk lane, queries, examination outcome, duty assessed and how long clearance took.' },
  { id: 'dwell', group: 'Operations', title: 'Container dwell, storage and overstay exposure', refs: ['FLW-06', 'FLW-10', 'SYN-5'], access: 'all', purpose: 'How long each container stayed in the port, days beyond the free period, storage billed and unbilled exposure for boxes still in the yard.' },
  { id: 'vessels', group: 'Operations', title: 'Vessel calls and berth performance', refs: ['FLW-02', 'FLW-04', 'FLW-06'], access: 'all', purpose: 'Arrival punctuality, time alongside, cargo volume and discharge progress for each vessel call.' },
  { id: 'sla', group: 'Compliance', title: 'Service-level compliance', refs: ['FLW-04', 'SYN-8'], access: 'all', purpose: 'Every service request (berth, permit, delivery order, exam positioning, trucks) against its SLA clock, by deciding organisation.' },
  { id: 'revenue', group: 'Finance', title: 'Charges, collection and settlement reconciliation', refs: ['FLW-07', 'SYN-10'], access: 'finance', purpose: 'Every invoice from issue to bank settlement, with ageing of unpaid items and a payment-to-invoice reconciliation check.' },
  { id: 'exceptions', group: 'Compliance', title: 'Exception register', refs: ['SYN-18', 'SYN-19'], access: 'all', purpose: 'One list of everything that went off the happy path: SLA breaches, queries, discrepancies, refusals, declines, overdue charges, overstays.' },
  { id: 'controls', group: 'Audit', title: 'Automated control tests', refs: ['SYN-17', 'SYN-18', 'SYN-19'], access: 'oversight', purpose: 'Continuous tests of the platform’s key controls over the full population of records, with every exception listed.' },
  { id: 'users', group: 'Audit', title: 'User access review', refs: ['SYN-12', 'SYN-17'], access: 'admins', purpose: 'Every account with its role, status, sign-in history, activity, privileged actions and refused attempts.' },
  { id: 'privileged', group: 'Audit', title: 'Privileged and configuration changes', refs: ['SYN-17', 'SYN-18'], access: 'oversight', purpose: 'Onboarding, approvals, suspensions, user administration, tariff and rule changes, exchange-rate postings and clock changes, with the stated reason.' },
  { id: 'security', group: 'Audit', title: 'Security events', refs: ['SYN-17', 'SYN-18'], access: 'oversight', purpose: 'Sign-ins, failed sign-ins and lockouts, refused actions and other security events from the sign-in service.' },
  { id: 'evidence', group: 'Audit', title: 'Evidence exports (chain of custody)', refs: ['SYN-18'], access: 'oversight', purpose: 'Every report export, who made it, and the digest of exactly what was exported.' },
  { id: 'traceability', group: 'Audit', title: 'Synopsis requirements traceability', refs: ['ALL'], access: 'all', purpose: 'Each objective, capability and process step of the synopsis, the feature that delivers it, and live evidence from the records.' },
];

export const SYNOPSIS = [
  ['SYN-1', 'Connect NPA with Customs, shipping lines and agents, terminal operators, cargo handlers, freight forwarders, transport operators, banks and other competent authorities'],
  ['SYN-2', 'Information, documents, approvals, cargo processes and payments submitted, processed, exchanged and monitored electronically'],
  ['SYN-3', 'Reduce paper-based processes'],
  ['SYN-4', 'Eliminate repetitive data entry'],
  ['SYN-5', 'Shorten processing and waiting times'],
  ['SYN-6', 'Improve transparency and end-to-end visibility of port transactions'],
  ['SYN-7', 'Common services: cargo and manifest information'],
  ['SYN-8', 'Common services: workflow and approvals'],
  ['SYN-9', 'Common services: Customs interactions'],
  ['SYN-10', 'Common services: electronic payments'],
  ['SYN-11', 'Common services: notifications'],
  ['SYN-12', 'Common services: user and access management'],
  ['SYN-13', 'Common services: real-time information exchange'],
  ['SYN-14', 'Integrate NPA with Customs, terminal systems and other authorities through secure APIs and messaging'],
  ['SYN-15', 'Modular, scalable architecture that accommodates future expansion'],
  ['SYN-16', 'Highly available, resilient infrastructure with disaster recovery'],
  ['SYN-17', 'Security-driven, role-based access'],
  ['SYN-18', 'Audit trails'],
  ['SYN-19', 'Transaction tracing'],
  ['SYN-20', 'Monitoring'],
];
export const FLOW = [
  ['FLW-01', 'Register and log in'], ['FLW-02', 'Submit shipment data (manifest, B/L)'], ['FLW-03', 'Reuse common data'], ['FLW-04', 'Request port and regulatory services'],
  ['FLW-05', 'Customs and authority processing'], ['FLW-06', 'Terminal operations'], ['FLW-07', 'Payments'], ['FLW-08', 'Consolidation and approvals'],
  ['FLW-09', 'Cargo release'], ['FLW-10', 'Gate and cargo movement'], ['FLW-11', 'Notifications to all parties'], ['FLW-12', 'Close and reporting'],
];

export function auditCategory(action) {
  if (/^(auth\.|security\.|apikey\.)/.test(action)) return 'Security';
  if (/^(org\.|user\.)/.test(action)) return 'Access';
  if (/^(settings\.|customs\.fx|clock\.|system\.)/.test(action)) return 'Configuration';
  if (/^report\./.test(action)) return 'Evidence';
  if (/^(vessel\.|voyage\.|manifest\.|cargo\.|bl\.)/.test(action)) return 'Vessel & cargo';
  if (/^(declaration\.|exam\.|customs\.)/.test(action)) return 'Customs';
  if (/^(service\.|do\.)/.test(action)) return 'Services';
  if (/^(invoice\.|payment\.|shipment\.settled)/.test(action)) return 'Finance';
  if (/^(terminal\.|release\.|gate\.|delivery\.|shipment\.)/.test(action)) return 'Release & gate';
  return 'Other';
}
export const AUDIT_CATEGORIES = ['Vessel & cargo', 'Customs', 'Services', 'Finance', 'Release & gate', 'Access', 'Configuration', 'Security', 'Evidence', 'Other'];
const NOTABLE = /denied|failed|rejected|suspended|deactivated|declined|held|queried|escalated|DISCREPANCY|SLA breached|locked/;
export const isNotable = (e) => NOTABLE.test(e.action) || NOTABLE.test(e.summary);

const PRIVILEGED = /^(org\.|user\.|settings\.updated|customs\.fx\.set|clock\.advanced|apikey\.rotated|system\.init)/;

export function makeReports(E, h) {
  const S = () => E.state;
  const { orgName, visibleBls, canSeeBl, sees } = h;
  const oversight = (a) => a && ['NPA', 'AUDIT'].includes(a.orgType);
  const canRun = (a, def) => def.access === 'all' || (def.access === 'finance' && a.admin) || (def.access === 'oversight' && oversight(a)) || (def.access === 'admins' && (oversight(a) || a.admin));
  const inRange = (t, p) => {
    if (t == null) return !p.from && !p.to;
    if (p.from && t < Date.parse(p.from + 'T00:00:00Z')) return false;
    if (p.to && t >= Date.parse(p.to + 'T00:00:00Z') + DAY) return false;
    return true;
  };
  const by = (e) => (e.by.system ? 'PCS rules engine' : e.by.name);

  const R_ = {};

  R_.shipments = (a, p) => {
    const st = S();
    const rows = visibleBls(a).filter((b) => inRange(b.milestones.manifested, p)).map((b) => {
      const v = st.voyages[b.voyageId], m = b.milestones, d = b.declarationId && st.declarations[b.declarationId];
      const invs = b.invoiceIds.map((i) => st.invoices[i]).filter((i) => sees.all(a) || i.payerOrgId === a.orgId || i.beneficiaryOrgId === a.orgId);
      const dis = b.containerIds.map((c) => st.containers[c].dischargedAt).filter(Boolean);
      return {
        blNo: b.blNo, consignee: b.consigneeName, forwarder: orgName(b.forwarderOrgId) || '', vessel: `${v.vesselName} ${v.voyageNo}`, port: v.port, stage: b.stage, lane: d ? d.lane : '',
        manifested: m.manifested, declared: m.declared || null, customsReleased: m.customsReleased || null, releaseOrdered: m.releaseOrdered || null, gateOutAll: m.gateOutAll || null, delivered: m.delivered || null,
        clearanceH: d && d.releasedAt ? r1((d.releasedAt - d.lodgedAt) / HOUR) : null, dwellH: dis.length && m.gateOutAll ? r1((m.gateOutAll - Math.min(...dis)) / HOUR) : null,
        e2eH: m.delivered ? r1((m.delivered - m.manifested) / HOUR) : null, charges: sum(invs.map((i) => i.total)), unpaid: sum(invs.filter((i) => i.status === 'UNPAID').map((i) => i.total)),
        _ref: { type: 'bl', id: b.id }, _at: m.manifested,
      };
    }).sort((x, y) => y._at - x._at);
    const closed = rows.filter((r) => r.delivered);
    return {
      columns: [['blNo', 'B/L', 'mono'], ['consignee', 'Consignee'], ['forwarder', 'Forwarder'], ['vessel', 'Vessel / voyage'], ['stage', 'Stage', 'stage'], ['lane', 'Lane', 'lane'], ['manifested', 'Manifested', 'date'], ['declared', 'Declared', 'date'], ['customsReleased', 'Customs released', 'date'], ['releaseOrdered', 'Release order', 'date'], ['gateOutAll', 'Left port', 'date'], ['delivered', 'Delivered', 'date'], ['clearanceH', 'Clearance h', 'hours'], ['dwellH', 'Dwell h', 'hours'], ['e2eH', 'End-to-end h', 'hours'], ['charges', 'Charges', 'money'], ['unpaid', 'Unpaid', 'money']],
      rows,
      summary: [['Bills of lading', rows.length], ['Closed / delivered', closed.length], ['In progress', rows.length - closed.length], ['Avg clearance', hoursTxt(avg(rows.filter((r) => r.clearanceH != null).map((r) => r.clearanceH)))], ['Avg port dwell', hoursTxt(avg(rows.filter((r) => r.dwellH != null).map((r) => r.dwellH)))], ['Avg manifest to delivery', hoursTxt(avg(closed.map((r) => r.e2eH)))]],
      breakdown: groupBy('By stage', rows, (r) => r.stage, (rs) => ({ shipments: rs.length, teu: null }), [['key', 'Stage', 'stage'], ['shipments', 'Shipments', 'num']]),
    };
  };

  R_.clearance = (a, p) => {
    const st = S(); const risk = sees.risk(a);
    const rows = Object.values(st.declarations).filter((d) => canSeeBl(a, st.bls[d.blId]) && inRange(d.lodgedAt, p)).map((d) => {
      const b = st.bls[d.blId];
      const supp = b.invoiceIds.map((i) => st.invoices[i]).filter((i) => i.type === 'CUSTOMS_SUPP');
      return {
        no: d.no, blNo: b.blNo, declarant: orgName(d.lodgedBy), consignee: d.consignee, hs: d.hsCode, lane: d.lane, score: risk ? d.risk.score : null, preArrival: d.preArrival ? 'Yes' : 'No',
        lodgedAt: d.lodgedAt, dutyPaid: b.milestones.dutyPaid || null, releasedAt: d.releasedAt || null, hours: d.releasedAt ? r1((d.releasedAt - d.lodgedAt) / HOUR) : null,
        queries: d.queries.length, exam: d.exam ? d.exam.finding : d.status === 'AWAITING_EXAM' ? 'Pending' : '', assessed: sum(d.valuation.lines.map((l) => l.amount)), supplementary: sum(supp.map((i) => i.total)), status: d.status,
        _ref: { type: 'bl', id: b.id }, _at: d.lodgedAt,
      };
    }).sort((x, y) => y._at - x._at);
    const byLane = (l) => avg(rows.filter((r) => r.lane === l && r.hours != null).map((r) => r.hours));
    return {
      columns: [['no', 'Declaration', 'mono'], ['blNo', 'B/L', 'mono'], ['declarant', 'Declarant'], ['consignee', 'Consignee'], ['hs', 'HS', 'mono'], ['lane', 'Lane', 'lane'], ...(risk ? [['score', 'Risk score', 'num']] : []), ['preArrival', 'Pre-arrival'], ['lodgedAt', 'Lodged', 'date'], ['dutyPaid', 'Duty paid', 'date'], ['releasedAt', 'Released', 'date'], ['hours', 'Clearance h', 'hours'], ['queries', 'Queries', 'num'], ['exam', 'Exam'], ['assessed', 'Duty & taxes assessed', 'money'], ['supplementary', 'Supplementary', 'money'], ['status', 'Status', 'status']],
      rows,
      summary: [['Declarations', rows.length], ['Released', rows.filter((r) => r.releasedAt).length], ['Avg clearance, green', hoursTxt(byLane('GREEN'))], ['Avg clearance, yellow', hoursTxt(byLane('YELLOW'))], ['Avg clearance, red', hoursTxt(byLane('RED'))], ['Lodged before arrival', `${pct(rows.filter((r) => r.preArrival === 'Yes').length, rows.length) ?? 0}%`], ['Queries raised', sum(rows.map((r) => r.queries))], ['Exam discrepancies', rows.filter((r) => r.exam === 'DISCREPANCY').length], ['Duty & taxes assessed', ngn(sum(rows.map((r) => r.assessed + r.supplementary)))]],
      breakdown: groupBy('By lane', rows, (r) => r.lane, (rs) => ({ declarations: rs.length, released: rs.filter((r) => r.releasedAt).length, avgHours: avg(rs.filter((r) => r.hours != null).map((r) => r.hours)), assessed: sum(rs.map((r) => r.assessed + r.supplementary)) }), [['key', 'Lane', 'lane'], ['declarations', 'Declarations', 'num'], ['released', 'Released', 'num'], ['avgHours', 'Avg clearance h', 'hours'], ['assessed', 'Assessed', 'money']]),
      notes: risk ? [] : ['Risk scores and reasons are confidential to Customs and Audit; other organisations see only the lane.'],
    };
  };

  R_.dwell = (a, p) => {
    const st = S(); const now = E.now(Date.now()); const free = st.settings.storageFreeDays; const rate = st.settings.storagePerTeuDay;
    const bls = new Set(visibleBls(a).map((b) => b.id));
    const rows = Object.values(st.containers).filter((c) => bls.has(c.blId) && c.dischargedAt && inRange(c.dischargedAt, p)).map((c) => {
      const b = st.bls[c.blId], v = st.voyages[c.voyageId]; const end = c.gateOutAt || now;
      const days = Math.ceil((end - c.dischargedAt) / DAY); const over = Math.max(0, days - free); const billed = c.storageBilledDays || 0;
      const inYard = !c.gateOutAt;
      return {
        no: c.no, size: `${c.size}ft`, blNo: b.blNo, consignee: b.consigneeName, terminal: orgName(v.terminalOrgId), dischargedAt: c.dischargedAt, gateOutAt: c.gateOutAt || null,
        dwellDays: r1((end - c.dischargedAt) / DAY), overFree: over, billedDays: billed, billed: billed * R.teu(c.size) * rate,
        unbilledDays: Math.max(0, over - billed), exposure: inYard ? Math.max(0, over - billed) * R.teu(c.size) * rate : 0, status: c.status,
        flag: inYard && over > 0 ? 'Overstay in yard' : !inYard && over > billed ? 'Under-billed' : '', _ref: { type: 'bl', id: b.id }, _at: c.dischargedAt,
      };
    }).sort((x, y) => y.dwellDays - x.dwellDays);
    const out = rows.filter((r) => r.gateOutAt); const yard = rows.filter((r) => !r.gateOutAt);
    return {
      columns: [['no', 'Container', 'mono'], ['size', 'Size'], ['blNo', 'B/L', 'mono'], ['consignee', 'Consignee'], ['terminal', 'Terminal'], ['dischargedAt', 'Discharged', 'date'], ['gateOutAt', 'Gated out', 'date'], ['dwellDays', 'Dwell days', 'num'], ['overFree', 'Days over free', 'num'], ['billedDays', 'Days billed', 'num'], ['billed', 'Storage billed', 'money'], ['exposure', 'Unbilled exposure', 'money'], ['status', 'Status', 'status'], ['flag', 'Flag', 'flag']],
      rows,
      summary: [['Containers', rows.length], ['Still in yard', yard.length], ['Avg dwell, gated out', `${avg(out.map((r) => r.dwellDays)) ?? '–'} d`], ['Avg dwell, in yard', `${avg(yard.map((r) => r.dwellDays)) ?? '–'} d`], ['Beyond free period', `${pct(rows.filter((r) => r.overFree > 0).length, rows.length) ?? 0}%`], ['Storage billed', ngn(sum(rows.map((r) => r.billed)))], ['Unbilled exposure in yard', ngn(sum(rows.map((r) => r.exposure)))]],
      notes: [`Free period ${free} days, storage NGN ${rate.toLocaleString('en-US')} per TEU per day (GUESS tariff values). Shipping-line demurrage (container hire) is not modelled in this build; this report covers terminal storage.`],
      breakdown: groupBy('By terminal', rows, (r) => r.terminal, (rs) => ({ containers: rs.length, inYard: rs.filter((r) => !r.gateOutAt).length, avgDwell: avg(rs.map((r) => r.dwellDays)), billed: sum(rs.map((r) => r.billed)), exposure: sum(rs.map((r) => r.exposure)) }), [['key', 'Terminal'], ['containers', 'Containers', 'num'], ['inYard', 'In yard', 'num'], ['avgDwell', 'Avg dwell days', 'num'], ['billed', 'Billed', 'money'], ['exposure', 'Exposure', 'money']]),
    };
  };

  R_.vessels = (a, p) => {
    const st = S();
    const rows = Object.values(st.voyages).filter((v) => (sees.all(a) || v.shippingOrgId === a.orgId || v.terminalOrgId === a.orgId || visibleBls(a).some((b) => b.voyageId === v.id)) && inRange(v.eta, p)).map((v) => {
      const cons = Object.values(st.containers).filter((c) => c.voyageId === v.id);
      const berth = Object.values(st.services).find((s) => s.voyageId === v.id && s.type === 'BERTH');
      return {
        vessel: v.vesselName, voyageNo: v.voyageNo, carrier: orgName(v.shippingOrgId), port: R.PORTS[v.port].name, terminal: orgName(v.terminalOrgId), berth: v.berth || '', eta: v.eta, ata: v.ata, delayH: v.ata ? r1((v.ata - v.eta) / HOUR) : null,
        atd: v.atd, alongsideH: v.ata && v.atd ? r1((v.atd - v.ata) / HOUR) : null, berthDecisionH: berth?.decidedAt ? r1((berth.decidedAt - berth.requestedAt) / HOUR) : null,
        bls: Object.values(st.bls).filter((b) => b.voyageId === v.id).length, containers: cons.length, teu: cons.reduce((x, c) => x + R.teu(c.size), 0), discharged: cons.filter((c) => c.dischargedAt).length, status: v.status,
        _ref: { type: 'voyage', id: v.id }, _at: v.eta,
      };
    }).sort((x, y) => y._at - x._at);
    const arrived = rows.filter((r) => r.ata);
    return {
      columns: [['vessel', 'Vessel'], ['voyageNo', 'Voyage', 'mono'], ['carrier', 'Carrier'], ['port', 'Port'], ['berth', 'Berth', 'mono'], ['eta', 'ETA', 'date'], ['ata', 'Arrived', 'date'], ['delayH', 'Arrival delay h', 'hours'], ['atd', 'Departed', 'date'], ['alongsideH', 'Alongside h', 'hours'], ['berthDecisionH', 'Berth decision h', 'hours'], ['bls', 'B/Ls', 'num'], ['containers', 'Containers', 'num'], ['teu', 'TEU', 'num'], ['discharged', 'Discharged', 'num'], ['status', 'Status', 'status']],
      rows,
      summary: [['Vessel calls', rows.length], ['Arrived', arrived.length], ['Avg arrival delay', hoursTxt(avg(arrived.map((r) => r.delayH)))], ['Avg time alongside', hoursTxt(avg(rows.filter((r) => r.alongsideH != null).map((r) => r.alongsideH)))], ['TEU manifested', sum(rows.map((r) => r.teu))]],
      breakdown: groupBy('By port', rows, (r) => r.port, (rs) => ({ calls: rs.length, teu: sum(rs.map((r) => r.teu)), avgAlongside: avg(rs.filter((r) => r.alongsideH != null).map((r) => r.alongsideH)) }), [['key', 'Port'], ['calls', 'Calls', 'num'], ['teu', 'TEU', 'num'], ['avgAlongside', 'Avg alongside h', 'hours']]),
    };
  };

  R_.sla = (a, p) => {
    const st = S(); const now = E.now(Date.now());
    const rows = Object.values(st.services).filter((s) => (sees.all(a) || s.deciderOrgId === a.orgId || s.requesterOrgId === a.orgId) && inRange(s.requestedAt, p)).map((s) => {
      const bl = s.blId && st.bls[s.blId]; const v = st.voyages[s.voyageId];
      const result = s.decidedAt ? (s.slaMet ? 'Met' : 'Breached') : now > s.slaDueAt ? 'Open, overdue' : 'Open';
      return {
        id: s.id, service: R.SERVICE_TYPES[s.type].label, subject: bl ? bl.blNo : `${v.vesselName} ${v.voyageNo}`, requester: orgName(s.requesterOrgId) || 'PCS rules engine', decider: orgName(s.deciderOrgId),
        requestedAt: s.requestedAt, slaH: R.SERVICE_TYPES[s.type].slaHours, dueAt: s.slaDueAt, decidedAt: s.decidedAt, hours: r1(((s.decidedAt || now) - s.requestedAt) / HOUR), outcome: s.status, result,
        _ref: bl ? { type: 'bl', id: bl.id } : { type: 'voyage', id: v.id }, _at: s.requestedAt,
      };
    }).sort((x, y) => y._at - x._at);
    const decided = rows.filter((r) => r.decidedAt);
    return {
      columns: [['id', 'Request', 'mono'], ['service', 'Service'], ['subject', 'For', 'mono'], ['requester', 'Requested by'], ['decider', 'Decided by'], ['requestedAt', 'Requested', 'date'], ['slaH', 'SLA h', 'num'], ['dueAt', 'Due', 'date'], ['decidedAt', 'Decided', 'date'], ['hours', 'Elapsed h', 'hours'], ['outcome', 'Outcome', 'status'], ['result', 'SLA', 'sla']],
      rows,
      summary: [['Requests', rows.length], ['Decided', decided.length], ['Met SLA', `${pct(decided.filter((r) => r.result === 'Met').length, decided.length) ?? '–'}%`], ['Breached', rows.filter((r) => r.result === 'Breached').length], ['Open and overdue', rows.filter((r) => r.result === 'Open, overdue').length], ['Rejected', rows.filter((r) => r.outcome === 'REJECTED').length]],
      breakdown: groupBy('By deciding organisation', rows, (r) => r.decider, (rs) => { const d = rs.filter((r) => r.decidedAt); return { requests: rs.length, metPct: pct(d.filter((r) => r.result === 'Met').length, d.length), avgH: avg(d.map((r) => r.hours)), breached: rs.filter((r) => r.result === 'Breached').length, overdue: rs.filter((r) => r.result === 'Open, overdue').length }; }, [['key', 'Organisation'], ['requests', 'Requests', 'num'], ['metPct', 'Met %', 'num'], ['avgH', 'Avg decision h', 'hours'], ['breached', 'Breached', 'num'], ['overdue', 'Open overdue', 'num']]),
      notes: ['SLA hours per service type are GUESS values (see Configuration); replace with the agreed service charter.'],
    };
  };

  R_.revenue = (a, p) => {
    const st = S(); const now = E.now(Date.now());
    const vis = (i) => sees.all(a) || i.payerOrgId === a.orgId || i.beneficiaryOrgId === a.orgId || (i.paymentId && st.payments[i.paymentId].bankOrgId === a.orgId);
    const rows = Object.values(st.invoices).filter((i) => vis(i) && inRange(i.issuedAt, p)).map((i) => {
      const pay = i.paymentId && st.payments[i.paymentId];
      return {
        no: i.no, type: typeLabel(i.type), blNo: st.bls[i.blId].blNo, payer: orgName(i.payerOrgId), beneficiary: orgName(i.beneficiaryOrgId), issuedAt: i.issuedAt, dueAt: i.dueAt, total: i.total, status: i.status,
        paidAt: i.paidAt || null, payRef: pay ? pay.ref : '', bank: pay ? orgName(pay.bankOrgId) : '', reconciledAt: pay?.reconciledAt || null, settlement: pay?.settlementRef || '',
        daysToSettle: pay?.reconciledAt ? r1((pay.reconciledAt - pay.paidAt) / DAY) : null, overdueDays: i.status === 'UNPAID' && now > i.dueAt ? Math.floor((now - i.dueAt) / DAY) : null,
        _ref: { type: 'bl', id: i.blId }, _at: i.issuedAt,
      };
    }).sort((x, y) => y._at - x._at);
    // Reconciliation: each payment must equal the sum of the invoices it settled.
    const pays = Object.values(st.payments).filter((pp) => sees.all(a) || pp.payerOrgId === a.orgId || pp.bankOrgId === a.orgId || pp.invoiceIds.some((i) => st.invoices[i].beneficiaryOrgId === a.orgId));
    const mismatched = pays.filter((pp) => Math.abs(sum(pp.invoiceIds.map((i) => st.invoices[i].total)) - pp.total) > 0.01);
    const unpaid = rows.filter((r) => r.status === 'UNPAID');
    return {
      columns: [['no', 'Invoice', 'mono'], ['type', 'Charge'], ['blNo', 'B/L', 'mono'], ['payer', 'Payer'], ['beneficiary', 'Beneficiary'], ['issuedAt', 'Issued', 'date'], ['dueAt', 'Due', 'date'], ['total', 'Amount', 'money'], ['status', 'Status', 'status'], ['paidAt', 'Paid', 'date'], ['payRef', 'Payment ref', 'mono'], ['bank', 'Bank'], ['reconciledAt', 'Settled', 'date'], ['settlement', 'Settlement ref', 'mono'], ['daysToSettle', 'Days to settle', 'num'], ['overdueDays', 'Days overdue', 'num']],
      rows,
      summary: [['Invoices', rows.length], ['Issued', ngn(sum(rows.map((r) => r.total)))], ['Collected', ngn(sum(rows.filter((r) => r.status !== 'UNPAID').map((r) => r.total)))], ['Settled to beneficiaries', ngn(sum(rows.filter((r) => r.status === 'RECONCILED').map((r) => r.total)))], ['Outstanding', ngn(sum(unpaid.map((r) => r.total)))], ['Overdue', `${unpaid.filter((r) => r.overdueDays != null).length} (${ngn(sum(unpaid.filter((r) => r.overdueDays != null).map((r) => r.total)))})`], ['Payments reconciled to invoices', mismatched.length ? `${mismatched.length} mismatch(es)` : `${pays.length} of ${pays.length}`]],
      breakdown: groupBy('By beneficiary', rows, (r) => r.beneficiary, (rs) => ({ issued: sum(rs.map((r) => r.total)), collected: sum(rs.filter((r) => r.status !== 'UNPAID').map((r) => r.total)), settled: sum(rs.filter((r) => r.status === 'RECONCILED').map((r) => r.total)), outstanding: sum(rs.filter((r) => r.status === 'UNPAID').map((r) => r.total)) }), [['key', 'Beneficiary'], ['issued', 'Issued', 'money'], ['collected', 'Collected', 'money'], ['settled', 'Settled', 'money'], ['outstanding', 'Outstanding', 'money']]),
      notes: ['Charges are computed from GUESS tariff values. Payments go through a simulated gateway; settlement is the bank’s reconciliation in the platform.'],
    };
  };

  R_.exceptions = (a, p) => {
    const st = S(); const now = E.now(Date.now());
    const blIds = new Set(visibleBls(a).map((b) => b.id)); const traces = new Set([...blIds].map((id) => `TRC-${st.bls[id].blNo}`));
    const rows = [];
    const add = (at, category, severity, ref, description, owner, status, link) => { if (inRange(at, p)) rows.push({ at, category, severity, ref, description, owner: owner || '', status, _ref: link || null, _at: at }); };
    for (const s of Object.values(st.services)) {
      if (!(sees.all(a) || s.deciderOrgId === a.orgId || s.requesterOrgId === a.orgId)) continue;
      const bl = s.blId && st.bls[s.blId]; const v = st.voyages[s.voyageId]; const subj = bl ? bl.blNo : `${v.vesselName} ${v.voyageNo}`; const link = bl ? { type: 'bl', id: bl.id } : { type: 'voyage', id: v.id };
      const label = R.SERVICE_TYPES[s.type].label;
      if (s.decidedAt && !s.slaMet) add(s.slaDueAt, 'SLA breach', 'Medium', subj, `${label} ${s.id} decided ${r1((s.decidedAt - s.slaDueAt) / HOUR)}h after its ${R.SERVICE_TYPES[s.type].slaHours}h SLA`, orgName(s.deciderOrgId), 'Closed', link);
      if (!s.decidedAt && now > s.slaDueAt) add(s.slaDueAt, 'SLA breach', 'High', subj, `${label} ${s.id} still open, ${r1((now - s.slaDueAt) / HOUR)}h past due`, orgName(s.deciderOrgId), 'Open', link);
      if (s.status === 'REJECTED') add(s.decidedAt, 'Request rejected', 'Low', subj, `${label} rejected: ${s.decision?.note || ''}`, orgName(s.deciderOrgId), 'Closed', link);
    }
    for (const d of Object.values(st.declarations)) {
      const b = st.bls[d.blId]; if (!blIds.has(b.id)) continue; const link = { type: 'bl', id: b.id };
      d.queries.forEach((q) => add(q.at, 'Customs query', 'Medium', d.no, `Query on ${b.blNo}: ${q.question}`, orgName(d.lodgedBy), q.answer ? 'Answered' : 'Open', link));
      if (d.exam && d.exam.finding === 'DISCREPANCY') add(d.exam.at, 'Exam discrepancy', 'High', d.no, `Discrepancy on ${b.blNo}: ${d.exam.note}`, orgName(d.lodgedBy), d.status === 'RELEASED' ? 'Closed' : 'Open', link);
    }
    for (const i of Object.values(st.invoices)) {
      if (!blIds.has(i.blId) || !(sees.all(a) || i.payerOrgId === a.orgId || i.beneficiaryOrgId === a.orgId)) continue;
      if (i.status === 'UNPAID' && now > i.dueAt) add(i.dueAt, 'Overdue charge', 'Medium', i.no, `${typeLabel(i.type)} for ${st.bls[i.blId].blNo}, ${ngn(i.total)}, ${Math.floor((now - i.dueAt) / DAY)} day(s) overdue`, orgName(i.payerOrgId), 'Open', { type: 'bl', id: i.blId });
    }
    for (const c of Object.values(st.containers)) {
      if (!blIds.has(c.blId) || !c.dischargedAt || c.gateOutAt) continue;
      const days = Math.ceil((now - c.dischargedAt) / DAY);
      if (days > st.settings.storageFreeDays + 7) add(c.dischargedAt + (st.settings.storageFreeDays + 7) * DAY, 'Overstay', 'Medium', c.no, `${c.no} (${st.bls[c.blId].blNo}) in the yard for ${days} days`, orgName(st.voyages[c.voyageId].terminalOrgId), 'Open', { type: 'bl', id: c.blId });
    }
    for (const gp of Object.values(st.gatePasses)) if (blIds.has(gp.blId) && (gp.status === 'EXPIRED' || (gp.status === 'ACTIVE' && now > gp.expiresAt))) add(gp.expiresAt, 'Gate pass expired', 'Medium', gp.containerNo, `Gate pass for ${gp.containerNo} (${st.bls[gp.blId].blNo}) expired unused`, orgName(st.bls[gp.blId].forwarderOrgId), 'Open', { type: 'bl', id: gp.blId });
    for (const b of visibleBls(a)) if (b.milestones.closed && b.kpi?.unsettledPayments && !b.milestones.settled) add(b.milestones.closed, 'Unsettled at close', 'Medium', b.blNo, `Shipment closed with ${b.kpi.unsettledPayments} payment(s) awaiting bank settlement`, 'Banks', 'Open', { type: 'bl', id: b.id });
    for (const e of st.audit) {
      const vis = sees.all(a) || e.by.orgId === a.orgId || traces.has(e.trace);
      if (!vis) continue;
      const blId = e.trace && [...blIds].find((id) => `TRC-${st.bls[id].blNo}` === e.trace); const link = blId ? { type: 'bl', id: blId } : null;
      if (e.action === 'gate.denied') add(e.at, 'Gate refusal', 'High', e.trace?.slice(4) || '', e.summary, e.by.orgName, 'Closed', link);
      if (e.action === 'payment.declined') add(e.at, 'Payment declined', 'Low', e.trace?.slice(4) || '', e.summary, e.by.orgName, 'Closed', link);
      if (oversightOrSelf(a, e) && e.action === 'security.denied') add(e.at, 'Refused action', 'High', e.by.name, e.summary, e.by.orgName, 'Logged', null);
      if (oversightOrSelf(a, e) && e.action === 'auth.failed' && /locked/.test(e.summary)) add(e.at, 'Account lockout', 'High', e.entity.id, e.summary, '', 'Logged', null);
    }
    rows.sort((x, y) => y._at - x._at);
    const open = rows.filter((r) => r.status === 'Open');
    return {
      columns: [['at', 'When', 'date'], ['category', 'Category'], ['severity', 'Severity', 'sev'], ['ref', 'Reference', 'mono'], ['description', 'What happened'], ['owner', 'Owner'], ['status', 'Status', 'status']],
      rows,
      summary: [['Exceptions', rows.length], ['Open', open.length], ['High severity', rows.filter((r) => r.severity === 'High').length], ['SLA breaches', rows.filter((r) => r.category === 'SLA breach').length], ['Refused actions', rows.filter((r) => r.category === 'Refused action').length]],
      breakdown: groupBy('By category', rows, (r) => r.category, (rs) => ({ total: rs.length, open: rs.filter((r) => r.status === 'Open').length, high: rs.filter((r) => r.severity === 'High').length }), [['key', 'Category'], ['total', 'Total', 'num'], ['open', 'Open', 'num'], ['high', 'High', 'num']]),
    };
  };
  const oversightOrSelf = (a, e) => oversight(a) || e.by.orgId === a.orgId;

  R_.users = (a, p) => {
    const st = S(); const now = E.now(Date.now());
    const acts = {}; const priv = {}; const denied = {}; const last = {};
    for (const e of st.audit) { const u = e.by.userId; if (!u) continue; acts[u] = (acts[u] || 0) + 1; last[u] = Math.max(last[u] || 0, e.at); if (PRIVILEGED.test(e.action)) priv[u] = (priv[u] || 0) + 1; if (e.action === 'security.denied') denied[u] = (denied[u] || 0) + 1; }
    const fails = {}; for (const e of st.audit) if (e.action === 'auth.failed') fails[e.entity.id] = (fails[e.entity.id] || 0) + 1;
    const rows = Object.values(st.users).filter((u) => oversight(a) || u.orgId === a.orgId).map((u) => {
      const o = st.orgs[u.orgId]; const lastAct = Math.max(last[u.id] || 0, u.lastLoginAt || 0) || null;
      const flags = [];
      if (!u.active) flags.push('Deactivated');
      else if (!lastAct) flags.push('Never active');
      else if (now - lastAct > 30 * DAY) flags.push('Dormant 30d+');
      if (o.status !== 'ACTIVE') flags.push(`Org ${o.status.toLowerCase()}`);
      if ((denied[u.id] || 0) > 0) flags.push('Refused actions');
      if ((fails[u.email] || 0) >= 5) flags.push('Locked out');
      return { name: u.name, email: u.email, org: o.name, type: R.ORG_TYPES[o.type].short, title: u.title, role: u.admin ? 'Admin' : 'Officer', status: u.active ? 'ACTIVE' : 'DEACTIVATED', createdAt: u.createdAt, lastLogin: u.lastLoginAt || null, lastActivity: lastAct, actions: acts[u.id] || 0, privileged: priv[u.id] || 0, failed: fails[u.email] || 0, denied: denied[u.id] || 0, flag: flags.join(', '), _at: u.createdAt };
    }).sort((x, y) => x.org.localeCompare(y.org) || x.name.localeCompare(y.name));
    return {
      columns: [['name', 'User'], ['email', 'Email', 'mono'], ['org', 'Organisation'], ['type', 'Type'], ['title', 'Title'], ['role', 'Role'], ['status', 'Status', 'status'], ['createdAt', 'Created', 'date'], ['lastLogin', 'Last sign-in', 'date'], ['lastActivity', 'Last activity', 'date'], ['actions', 'Actions', 'num'], ['privileged', 'Privileged', 'num'], ['failed', 'Failed sign-ins', 'num'], ['denied', 'Refused', 'num'], ['flag', 'Review flags', 'flag']],
      rows,
      summary: [['Accounts', rows.length], ['Active', rows.filter((r) => r.status === 'ACTIVE').length], ['Administrators', rows.filter((r) => r.role === 'Admin').length], ['Flagged for review', rows.filter((r) => r.flag).length], ['Refused attempts', sum(rows.map((r) => r.denied))], ['Failed sign-ins', sum(rows.map((r) => r.failed))]],
      breakdown: groupBy('By organisation type', rows, (r) => r.type, (rs) => ({ users: rs.length, admins: rs.filter((r) => r.role === 'Admin').length, active: rs.filter((r) => r.status === 'ACTIVE').length, flagged: rs.filter((r) => r.flag).length }), [['key', 'Type'], ['users', 'Users', 'num'], ['admins', 'Admins', 'num'], ['active', 'Active', 'num'], ['flagged', 'Flagged', 'num']]),
      notes: [oversight(a) ? 'All organisations.' : `Your organisation only (${a.orgName}).`, 'Hosted-server sign-in events (password set, 2-step changes, invitations) are written to the same trail by the sign-in service.'],
    };
  };

  const auditRows = (a, p, test) => S().audit.filter((e) => test(e) && inRange(e.at, p)).map((e) => ({ n: e.n, at: e.at, actor: by(e), org: e.by.orgName || '', action: e.action, target: e.entity ? `${e.entity.type} ${e.entity.id}` : '', summary: e.summary, reason: e.data?.reason || e.data?.source || '', hash: e.hash.slice(0, 16), _at: e.at, _n: e.n })).reverse();
  R_.privileged = (a, p) => {
    const rows = auditRows(a, p, (e) => PRIVILEGED.test(e.action));
    return {
      columns: [['n', '#', 'num'], ['at', 'When', 'date'], ['actor', 'Actor'], ['org', 'Organisation'], ['action', 'Action', 'mono'], ['target', 'Target', 'mono'], ['summary', 'Summary'], ['reason', 'Reason / source'], ['hash', 'Entry hash', 'mono']],
      rows,
      summary: [['Privileged changes', rows.length], ['Configuration changes', rows.filter((r) => /^(settings|customs\.fx|clock)/.test(r.action)).length], ['Access changes', rows.filter((r) => /^(org|user)\./.test(r.action)).length], ['Rule changes without a reason', rows.filter((r) => r.action === 'settings.updated' && !r.reason).length]],
      breakdown: groupBy('By action', rows, (r) => r.action, (rs) => ({ count: rs.length }), [['key', 'Action', 'mono'], ['count', 'Count', 'num']]),
    };
  };
  R_.security = (a, p) => {
    const rows = auditRows(a, p, (e) => /^(auth\.|security\.|apikey\.)/.test(e.action));
    return {
      columns: [['n', '#', 'num'], ['at', 'When', 'date'], ['action', 'Event', 'mono'], ['actor', 'Actor'], ['org', 'Organisation'], ['target', 'Subject', 'mono'], ['summary', 'Detail'], ['hash', 'Entry hash', 'mono']],
      rows,
      summary: [['Security events', rows.length], ['Sign-ins', rows.filter((r) => r.action === 'auth.login').length], ['Failed sign-ins', rows.filter((r) => r.action === 'auth.failed').length], ['Lockouts', rows.filter((r) => /locked/.test(r.summary)).length], ['Refused actions', rows.filter((r) => r.action === 'security.denied').length]],
      breakdown: groupBy('By event', rows, (r) => r.action, (rs) => ({ count: rs.length }), [['key', 'Event', 'mono'], ['count', 'Count', 'num']]),
    };
  };
  R_.evidence = (a, p) => {
    const rows = S().audit.filter((e) => e.action === 'report.exported' && inRange(e.at, p)).map((e) => ({ n: e.n, at: e.at, actor: e.by.name, org: e.by.orgName, report: e.data.title, format: e.data.format.toUpperCase(), rows: e.data.rows, period: e.data.from || e.data.to ? `${e.data.from || '…'} to ${e.data.to || '…'}` : 'All', digest: e.data.digest, auditHead: (e.data.auditHead || '').slice(0, 16), _at: e.at })).reverse();
    return { columns: [['n', '#', 'num'], ['at', 'When', 'date'], ['actor', 'Exported by'], ['org', 'Organisation'], ['report', 'Report'], ['format', 'Format'], ['rows', 'Rows', 'num'], ['period', 'Period'], ['digest', 'Content digest (SHA-256)', 'mono'], ['auditHead', 'Audit head at export', 'mono']], rows, summary: [['Exports', rows.length], ['Distinct reports', new Set(rows.map((r) => r.report)).size]], notes: ['To verify an exported copy, regenerate the same report for the same period: if the records are unchanged the digest is identical.'] };
  };

  // ------------------------------------------------------------ continuous control tests
  function controls(p) {
    const st = S(); const now = E.now(Date.now()); const C = [];
    const ctl = (id, name, ref, population, exceptions, warnOnly = false) => C.push({ id, name, ref, population, exceptions: exceptions.length, result: exceptions.length ? (warnOnly ? 'WARN' : 'FAIL') : 'PASS', evidence: exceptions.length ? exceptions.slice(0, 6).join('; ') + (exceptions.length > 6 ? `; +${exceptions.length - 6} more` : '') : 'No exceptions' });
    const v = E.verifyAudit();
    ctl('C01', 'Audit trail is complete and unaltered (SHA-256 chain re-computed end to end)', 'SYN-18', st.audit.length, v.ok ? [] : [`Broken at entry #${v.brokenAt}: ${v.reason}`]);
    if (p.deep) { const E2 = createEngine(); E2.load(E.log); const same = E2.state.lastHash === st.lastHash; ctl('C02', 'Replaying the command log rebuilds an identical state (disaster recovery)', 'SYN-16', E.log.length, same ? [] : ['Replayed audit head differs from live state']); }
    else C.push({ id: 'C02', name: 'Replaying the command log rebuilds an identical state (disaster recovery)', ref: 'SYN-16', population: E.log.length, exceptions: 0, result: 'NOT RUN', evidence: 'Run on demand with “Run full replay test”' });
    const pays = Object.values(st.payments); const invs = Object.values(st.invoices);
    ctl('C03', 'Every paid invoice is linked to one captured payment, and each payment equals the sum of its invoices', 'SYN-10', invs.length + pays.length, [
      ...invs.filter((i) => i.status !== 'UNPAID' && (!i.paymentId || !st.payments[i.paymentId] || !st.payments[i.paymentId].invoiceIds.includes(i.id))).map((i) => `${i.no} paid without a linked payment`),
      ...pays.filter((pp) => Math.abs(sum(pp.invoiceIds.map((i) => st.invoices[i].total)) - pp.total) > 0.01).map((pp) => `${pp.ref} total differs from its invoices`)]);
    ctl('C04', 'Every settled payment carries a settlement reference and settled after capture', 'SYN-10', pays.filter((pp) => pp.status === 'RECONCILED').length,
      pays.filter((pp) => pp.status === 'RECONCILED' && (!pp.settlementRef || pp.reconciledAt < pp.paidAt || pp.invoiceIds.some((i) => st.invoices[i].status !== 'RECONCILED'))).map((pp) => pp.ref));
    const ros = Object.values(st.releaseOrders);
    ctl('C05', 'No release order was issued before all seven release conditions were met', 'FLW-08', ros.length, ros.flatMap((ro) => {
      const b = st.bls[ro.blId]; const m = b.milestones; const miss = [];
      if (!(m.discharged <= ro.at)) miss.push('discharge'); if (!(m.customsReleased <= ro.at)) miss.push('Customs release'); if (!(m.doIssued <= ro.at)) miss.push('delivery order'); if (!(m.terminalReleased <= ro.at)) miss.push('terminal release');
      for (const c of b.permitsRequired) if (!(b.permits[c]?.status === 'APPROVED' && b.permits[c].at <= ro.at)) miss.push(`${c} permit`);
      for (const i of b.invoiceIds.map((x) => st.invoices[x])) if (i.issuedAt <= ro.at && !(i.paidAt && i.paidAt <= ro.at)) miss.push(`${i.no} unpaid`);
      return miss.length ? [`${ro.no} (${b.blNo}): ${miss.join(', ')}`] : [];
    }));
    const used = Object.values(st.gatePasses).filter((g) => g.status === 'USED');
    const gateEntries = st.audit.filter((e) => e.action === 'gate.out').length;
    ctl('C06', 'Every gate-out used a valid, unexpired gate pass for the booked truck', 'FLW-10', used.length, [
      ...used.filter((g) => !(g.usedAt <= g.expiresAt && g.usedAt >= g.issuedAt && g.truck)).map((g) => `${g.containerNo}`),
      ...(gateEntries !== used.length ? [`${gateEntries} gate-out audit entries vs ${used.length} used passes`] : [])]);
    const rel = Object.values(st.declarations).filter((d) => d.status === 'RELEASED');
    ctl('C07', 'Customs released goods only after duty and taxes were paid', 'FLW-05', rel.length, rel.filter((d) => { const inv = st.bls[d.blId].invoiceIds.map((i) => st.invoices[i]).find((i) => i.type === 'CUSTOMS_DUTY'); return !inv || !inv.paidAt || inv.paidAt > d.releasedAt; }).map((d) => d.no));
    const red = rel.filter((d) => d.lane === 'RED');
    ctl('C08', 'Every red-lane declaration was physically examined before release', 'FLW-05', red.length, red.filter((d) => !d.exam || d.exam.at > d.releasedAt).map((d) => d.no));
    // Segregation of duties: nobody who acted for the cargo interest also decided for an authority on the same shipment.
    const SIDE_A = /^(declaration\.lodged|declaration\.responded|payment\.captured|delivery\.confirmed)$/;
    const SIDE_B = /^(declaration\.reviewed|declaration\.queried|declaration\.escalated|exam\.recorded|service\.approved|service\.rejected|release\.ordered|gate\.out|terminal\.released|payment\.reconciled)$/;
    const sod = []; const byTrace = {};
    for (const e of st.audit) { if (!e.trace || !e.by.userId) continue; const t = byTrace[e.trace] || (byTrace[e.trace] = { a: new Set(), b: new Set() }); if (SIDE_A.test(e.action)) t.a.add(e.by.userId); if (SIDE_B.test(e.action)) t.b.add(e.by.userId); }
    for (const [tr, t] of Object.entries(byTrace)) for (const u of t.a) if (t.b.has(u)) sod.push(`${st.users[u]?.name} on ${tr.slice(4)}`);
    ctl('C09', 'Segregation of duties: no user acted both for the cargo interest and as approver on the same shipment', 'SYN-17', Object.keys(byTrace).length, sod);
    const closed = Object.values(st.bls).filter((b) => b.milestones.closed);
    ctl('C10', 'Closed shipments have every payment settled by the bank', 'FLW-12', closed.length, closed.filter((b) => !b.milestones.settled).map((b) => b.blNo), true);
    const open = Object.values(st.services).filter((s) => s.status === 'PENDING');
    ctl('C11', 'No service request is open past its SLA', 'FLW-04', open.length, open.filter((s) => now > s.slaDueAt).map((s) => `${s.id} ${R.SERVICE_TYPES[s.type].label}`), true);
    const settingsChanges = st.audit.filter((e) => e.action === 'settings.updated');
    ctl('C12', 'Every rule or tariff change records the reason for the change', 'SYN-18', settingsChanges.length, settingsChanges.filter((e) => !e.data?.reason && Object.keys(e.data?.diff || e.data || {}).length).map((e) => `entry #${e.n}`));
    const last = {}; for (const e of st.audit) if (e.by.userId) last[e.by.userId] = Math.max(last[e.by.userId] || 0, e.at);
    const activeUsers = Object.values(st.users).filter((u) => u.active);
    ctl('C13', 'Active accounts are in use (no sign-in or action for 30 days triggers an access review)', 'SYN-12', activeUsers.length, activeUsers.filter((u) => { const l = Math.max(last[u.id] || 0, u.lastLoginAt || 0); return !l || now - l > 30 * DAY; }).map((u) => `${u.name} (${st.orgs[u.orgId].name})`), true);
    const gated = Object.values(st.containers).filter((c) => c.gateOutAt && c.dischargedAt);
    ctl('C14', 'Storage was billed for every day a container stayed beyond the free period (revenue assurance)', 'SYN-10', gated.length, gated.filter((c) => Math.max(0, Math.ceil((c.gateOutAt - c.dischargedAt) / DAY) - st.settings.storageFreeDays) > (c.storageBilledDays || 0)).map((c) => `${c.no}: ${Math.max(0, Math.ceil((c.gateOutAt - c.dischargedAt) / DAY) - st.settings.storageFreeDays) - (c.storageBilledDays || 0)} day(s) unbilled`));
    const has = (action, id) => st.audit.some((e) => e.action === action && e.entity?.id === id);
    const coverage = [
      ...invs.filter((i) => !has('invoice.issued', i.id)).map((i) => `invoice ${i.no}`),
      ...pays.filter((pp) => !has('payment.captured', pp.id)).map((pp) => `payment ${pp.ref}`),
      ...ros.filter((ro) => !has('release.ordered', ro.id)).map((ro) => `release ${ro.no}`),
      ...Object.values(st.declarations).filter((d) => !has('declaration.lodged', d.id)).map((d) => `declaration ${d.no}`),
      ...Object.values(st.bls).filter((b) => !has('bl.manifested', b.id)).map((b) => `B/L ${b.blNo}`)];
    ctl('C15', 'Every financial and regulatory record has its originating audit entry (audit coverage)', 'SYN-18', invs.length + pays.length + ros.length + Object.keys(st.declarations).length + Object.keys(st.bls).length, coverage);
    return C;
  }
  R_.controls = (a, p) => {
    const rows = controls(p);
    return {
      columns: [['id', 'Control', 'mono'], ['name', 'Test'], ['ref', 'Synopsis ref', 'mono'], ['population', 'Population', 'num'], ['exceptions', 'Exceptions', 'num'], ['result', 'Result', 'result'], ['evidence', 'Evidence / exceptions']],
      rows,
      summary: [['Controls tested', rows.length], ['Pass', rows.filter((r) => r.result === 'PASS').length], ['Warn (needs follow-up)', rows.filter((r) => r.result === 'WARN').length], ['Fail', rows.filter((r) => r.result === 'FAIL').length], ['Not run', rows.filter((r) => r.result === 'NOT RUN').length]],
      notes: ['Each test runs over the full population of records, not a sample. FAIL means a control did not operate; WARN means an operational follow-up is needed (for example a payment the bank has not yet settled).'],
    };
  };

  // ------------------------------------------------------------ traceability to the synopsis
  R_.traceability = (a) => {
    const st = S();
    const count = (re) => st.audit.filter((e) => re.test(e.action)).length;
    const orgTypes = new Set(Object.values(st.orgs).filter((o) => o.status === 'ACTIVE').map((o) => o.type));
    const decls = Object.values(st.declarations); const reuseP = decls.reduce((x, d) => x + d.reuse.prefilled, 0), reuseE = decls.reduce((x, d) => x + d.reuse.entered, 0);
    const docs = Object.keys(st.manifests).length + decls.length + Object.values(st.bls).reduce((x, b) => x + Object.values(b.permits).filter((pp) => pp.status === 'APPROVED').length + (b.deliveryOrder?.status === 'ISSUED' ? 1 : 0), 0) + Object.keys(st.invoices).length + Object.keys(st.gatePasses).length;
    const dec = Object.values(st.services).filter((s) => s.decidedAt);
    const traces = new Set(st.audit.map((e) => e.trace).filter(Boolean)).size;
    const row = (id, req, feature, evidence, status) => ({ id, requirement: req, feature, evidence, status });
    const S_ = Object.fromEntries(SYNOPSIS);
    const rows = [
      row('SYN-1', S_['SYN-1'], 'Ten participant types with their own roles: Port Authority, Customs, shipping lines/agents, terminals, forwarders, cargo owners, government agencies, banks, hauliers, audit', `${orgTypes.size} participant types active, ${Object.keys(st.orgs).length} organisations, ${Object.keys(st.users).length} users`, 'Partial: cargo handlers / bonded warehouses are not a separate role yet'),
      row('SYN-2', S_['SYN-2'], 'Manifests, declarations, permits, delivery orders, invoices, payments and gate passes are all electronic records on one shipment', `${docs} electronic documents; ${count(/^service\.(approved|rejected)$/)} approvals; ${Object.keys(st.payments).length} payments`, 'Demonstrated'),
      row('SYN-3', S_['SYN-3'], 'No paper step in the flow; documents are generated and exchanged on the platform', `${docs} documents exchanged without paper`, 'Demonstrated (document upload storage still to come)'),
      row('SYN-4', S_['SYN-4'], 'Common data repository; declarations pre-filled from the manifest; consignees matched by TIN', `${pct(reuseP, reuseP + reuseE) ?? 0}% of declaration fields reused; ${Object.keys(st.parties).length} trading parties reused`, 'Demonstrated'),
      row('SYN-5', S_['SYN-5'], 'Pre-arrival declaration, parallel approvals, SLA clocks, bottleneck analysis', `${pct(decls.filter((d) => d.preArrival).length, decls.length) ?? 0}% declared before arrival; ${pct(dec.filter((s) => s.slaMet).length, dec.length) ?? '–'}% of requests within SLA`, 'Demonstrated (times are simulated)'),
      row('SYN-6', S_['SYN-6'], 'Shipment timeline per trace ID, public tracker, work queues, live hand-over', `${traces} traced transactions; ${st.notifications.length} notifications`, 'Demonstrated'),
      row('SYN-7', S_['SYN-7'], 'Vessel call notice, manifest by form/CSV/API with ISO 6346 and IMO validation, controlled amendments', `${count(/^manifest\.submitted$/)} manifests, ${Object.keys(st.bls).length} B/Ls, ${count(/^bl\.amended$/)} amendments`, 'Demonstrated'),
      row('SYN-8', S_['SYN-8'], 'Service requests routed to the deciding organisation; seven-condition release checklist', `${dec.length} decisions; ${Object.keys(st.releaseOrders).length} consolidated release orders`, 'Demonstrated'),
      row('SYN-9', S_['SYN-9'], 'Declaration, explainable risk lanes, documentary review, queries, joint examination, supplementary assessment', `${decls.length} declarations; ${count(/^declaration\.queried$/)} queries; ${count(/^exam\.recorded$/)} examinations`, 'Simulated Customs: no live link to the Customs system'),
      row('SYN-10', S_['SYN-10'], 'Automatic invoices per beneficiary, one consolidated payment, bank reconciliation and settlement', `${Object.keys(st.payments).length} payments; ${Object.values(st.payments).filter((pp) => pp.status === 'RECONCILED').length} settled`, 'Simulated gateway and banks'),
      row('SYN-11', S_['SYN-11'], 'Event notices to every concerned organisation; e-mail, SMS and webhook outbox', `${st.notifications.length} notices; ${st.outbox.length} messages queued`, 'Demonstrated (providers need keys)'),
      row('SYN-12', S_['SYN-12'], 'Organisation onboarding and approval, org administrators, deactivation, invite-only sign-in, 2-step for regulators', `${count(/^org\.(approved|rejected|suspended)$/)} onboarding decisions; ${count(/^user\./)} user changes`, 'Demonstrated'),
      row('SYN-13', S_['SYN-13'], 'Live push of every committed change to open screens (WebSocket on the shared server)', 'Live hand-over between devices (server mode)', 'Demonstrated on the shared server'),
      row('SYN-14', S_['SYN-14'], 'Partner API with hashed keys, manifest API, events feed, signed webhooks, public tracking API', `${Object.keys(st.apiKeys).length} partner API key(s)`, 'Partial: contracts ready, live Customs / TOS / bank links not built'),
      row('SYN-15', S_['SYN-15'], 'Command-based core with one handler per business action; reports and roles are data-driven', `${Object.keys(R.PERMISSIONS).length} commands; ${REPORTS.length} reports`, 'Design in place; scale testing not done'),
      row('SYN-16', S_['SYN-16'], 'Append-only command log replays to an identical state; DR drill; atomic commands', `${E.log.length} logged commands`, 'Partial: single region, no hot standby'),
      row('SYN-17', S_['SYN-17'], 'Permission matrix enforced in the engine; row-level scoping; refused attempts logged', `${count(/^security\.denied$/)} refused attempts recorded`, 'Demonstrated'),
      row('SYN-18', S_['SYN-18'], 'SHA-256 hash-chained audit trail with before/after change sets, daily seals, export chain of custody, automated control tests', `${st.audit.length} sealed entries; chain ${E.verifyAudit().ok ? 'verified' : 'BROKEN'}`, 'Demonstrated (external anchoring of seals recommended)'),
      row('SYN-19', S_['SYN-19'], 'Every entry carries a trace ID (TRC-<B/L> or TRC-<voyage>) and the command that produced it', `${traces} trace IDs`, 'Demonstrated'),
      row('SYN-20', S_['SYN-20'], 'Health and Prometheus metrics endpoints; live KPI dashboard; exception register', `${REPORTS.length} reports`, 'Partial: no alerting or external monitoring stack yet'),
      ...[[1, /^(org\.registered|auth\.login)$/], [2, /^(manifest\.submitted|bl\.manifested)$/], [3, /^declaration\.lodged$/], [4, /^service\.requested$/], [5, /^(declaration\.|exam\.recorded|customs\.released)/], [6, /^(voyage\.arrived|cargo\.discharged|terminal\.released)$/], [7, /^payment\.(captured|reconciled)$/], [8, /^release\.ordered$/], [9, /^release\.ordered$/], [10, /^gate\./], [11, null], [12, /^(shipment\.closed|report\.exported)$/]].map(([n, re]) => {
        const [id, label] = FLOW[n - 1];
        return row(id, `Process step ${n}: ${label}`, ({ 1: 'Registration, approval, sign-in', 2: 'Manifest and B/L filing', 3: 'Pre-filled declaration from the common repository', 4: 'Berth, permit, delivery order, exam positioning, truck booking requests', 5: 'Risk lanes, review, query, exam, permits', 6: 'Arrival, discharge, yard, exam moves, terminal release', 7: 'Consolidated payment, bank settlement', 8: 'Seven-condition checklist and one release order', 9: 'Release order and electronic gate passes', 10: 'Gate verification of pass and truck', 11: 'Notifications, e-mail, SMS, webhooks', 12: 'Delivery closes the shipment; KPIs, reports and exports' })[n], re ? `${count(re)} audit events` : `${st.notifications.length} notifications`, 'Demonstrated');
      }),
    ];
    return {
      columns: [['id', 'Ref', 'mono'], ['requirement', 'Synopsis requirement'], ['feature', 'How the platform meets it'], ['evidence', 'Live evidence'], ['status', 'Status', 'trace']],
      rows,
      summary: [['Requirements traced', rows.length], ['Demonstrated', rows.filter((r) => /^Demonstrated/.test(r.status)).length], ['Partial or simulated', rows.filter((r) => !/^Demonstrated/.test(r.status)).length]],
      notes: ['SYN references quote the synopsis text; FLW references are the twelve steps of its process diagram. “Partial” and “Simulated” items are open work, not hidden gaps.'],
    };
  };

  function run(a, id, p = {}) {
    const def = REPORTS.find((r) => r.id === id); if (!def) throw Object.assign(new Error('Unknown report'), { code: 'NOT_FOUND' });
    if (!canRun(a, def)) throw Object.assign(new Error(def.access === 'finance' ? 'Payments and charges are visible to administrators only' : 'This report is for the Port Authority and Audit'), { code: 'FORBIDDEN' });
    const params = { from: p.from || null, to: p.to || null, deep: p.deep === true || p.deep === '1' || p.deep === 'true' };
    const out = R_[id](a, params);
    const rows = out.rows.map(({ _ref, _at, _n, ...r }) => r);
    const digest = sha256(JSON.stringify({ id, from: params.from, to: params.to, columns: out.columns.map((c) => c[0]), rows }));
    return {
      ...def, ...out, rows: out.rows.map(({ _at, _n, ...r }) => r), from: params.from, to: params.to,
      scope: sees.all(a) ? 'All port community' : `Records visible to ${a.orgName}`,
      generatedAt: E.now(Date.now()), generatedBy: `${a.name}, ${a.orgName}`, auditHead: S().lastHash, auditEntries: S().audit.length, digest,
    };
  }
  const catalog = (a) => REPORTS.filter((d) => canRun(a, d)).map(({ id, group, title, refs, purpose }) => ({ id, group, title, refs, purpose }));
  return { run, catalog };
}

function hoursTxt(h) { return h == null ? '–' : h >= 48 ? `${(h / 24).toFixed(1)} d` : `${h} h`; }
function groupBy(title, rows, keyFn, agg, columns) {
  const g = new Map(); for (const r of rows) { const k = keyFn(r) || '–'; if (!g.has(k)) g.set(k, []); g.get(k).push(r); }
  return { title, columns, rows: [...g.entries()].map(([key, rs]) => ({ key, ...agg(rs) })).sort((x, y) => (y[columns[1][0]] ?? 0) - (x[columns[1][0]] ?? 0)) };
}

// CSV with a provenance block. Cells that a spreadsheet would treat as a formula are neutralised.
export function reportCsv(rep) {
  const cell = (v) => { let s = v == null ? '' : typeof v === 'number' && v > 1e12 && v < 1e13 ? new Date(v).toISOString() : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const dateCols = new Set(rep.columns.filter((c) => c[2] === 'date').map((c) => c[0]));
  const val = (r, k) => (dateCols.has(k) && r[k] ? new Date(r[k]).toISOString() : r[k]);
  const meta = [['Report', rep.title], ['Synopsis refs', rep.refs.join(' ')], ['Scope', rep.scope], ['Period', rep.from || rep.to ? `${rep.from || '…'} to ${rep.to || '…'}` : 'All records'], ['Generated', new Date(rep.generatedAt).toISOString()], ['Generated by', rep.generatedBy], ['Rows', rep.rows.length], ['Content digest (SHA-256)', rep.digest], ['Audit chain head at generation', rep.auditHead], ['Audit entries at generation', rep.auditEntries]];
  return [...meta.map((m) => m.map(cell).join(',')), '', rep.columns.map((c) => cell(c[1])).join(','), ...rep.rows.map((r) => rep.columns.map((c) => cell(val(r, c[0]))).join(','))].join('\r\n');
}

// Audit-trail extract: each row keeps its own hash and the previous hash, so the extract can be checked
// link by link against the live chain. The digest covers the exact entries exported.
export function changesText(c) {
  if (!c) return '';
  if (c.op === 'create') return 'created';
  if (c.op === 'none') return 'no field changes';
  return Object.entries(c.fields || {}).map(([k, v]) => (v.added ? `${k} +${v.added.length}` : `${k}: ${v.from ?? '∅'} → ${v.to ?? '∅'}`)).join('; ');
}
export function auditCsv(a, { generatedBy = '', params = {} } = {}) {
  const cell = (v) => { let s = v == null ? '' : String(v); if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; };
  const digest = sha256(a.entries.map((e) => e.hash).join(''));
  const filters = Object.entries(params).filter(([k, v]) => v && !['limit', 'offset'].includes(k)).map(([k, v]) => `${k}=${v}`).join(' ') || 'none';
  const meta = [['Report', 'Audit trail extract'], ['Scope', a.scope === 'full' ? 'Complete platform record' : 'Organisation scope'], ['Filters', filters], ['Generated', new Date().toISOString()], ['Generated by', generatedBy], ['Rows', a.entries.length], ['Content digest (SHA-256 of entry hashes)', digest], ['Audit chain head at generation', a.head]];
  const rows = a.entries.map((e) => [e.n, new Date(e.at).toISOString(), e.by.name, e.by.orgName || '', e.action, e.category, e.entity ? `${e.entity.type}:${e.entity.id}` : '', e.trace || '', e.summary, changesText(e.changes), e.cmdType || '', e.prev, e.hash]);
  const csv = [...meta.map((m) => m.map(cell).join(',')), '', ['#', 'At (UTC)', 'Actor', 'Organisation', 'Action', 'Category', 'Record', 'Trace', 'Summary', 'Changes', 'Command', 'Previous hash', 'Hash'].map(cell).join(','), ...rows.map((r) => r.map(cell).join(','))].join('\r\n');
  return { csv, digest };
}
