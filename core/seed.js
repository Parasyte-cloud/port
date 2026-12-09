// Seeded showcase data. Drives the REAL engine through realistic, interleaved scenarios so every
// record, invoice, notification and audit entry is produced by the same business rules users hit.
//
// About eight weeks of activity across Apapa, Tin Can and Onne: 17 vessel calls, ~90 bills of lading,
// ~45 organisations and ~100 named users. Besides the happy path it deliberately contains the things an
// auditor looks for: SLA breaches, rejected and re-submitted requests, Customs queries and exam
// discrepancies, declined payments, refused gate-outs, overstays and storage holds, a suspended haulier,
// a deactivated user who tried to act, a rejected registration, failed sign-ins and a lockout,
// refused actions, a rule change with its reason, an exchange-rate posting and report exports.
// Every name, TIN, CAC number and e-mail is fictional.
import { createEngine } from './engine.js';
import { makeQueries } from './queries.js';
import { hashPassword } from './sha256.js';
import { makeContainerNo } from './reference.js';

export const DEMO_PASSWORD = 'demo1234';
const HOUR = 3600e3, DAY = 24 * HOUR;

function imoWithCheck(six) { const s = [...String(six)].reduce((a, d, i) => a + Number(d) * (7 - i), 0); return `${six}${s % 10}`; }

// The original personas (shown as one-click sign-ins). Additional organisations and staff follow below.
export const DEMO_ORGS = [
  { key: 'npa', type: 'NPA', name: 'Port Authority (Demo)', email: 'ops@npa.demo', tin: '10000001-0001', rc: 'IT 100001', admin: ['Amaka Obi', 'npa.admin@demo.pcs', 'Head, Port Operations'], extra: [['Tunde Bakare', 'npa.marine@demo.pcs', 'Harbour Master (Berthing)']] },
  { key: 'customs', type: 'CUSTOMS', name: 'Customs Service, Apapa Command (Demo)', email: 'apapa@customs.demo', tin: '10000002-0001', rc: 'IT 100002', admin: ['Halima Musa', 'customs@demo.pcs', 'Deputy Comptroller'], byNpa: true },
  { key: 'audit', type: 'AUDIT', name: 'Audit & Compliance Unit (Demo)', email: 'audit@pcs.demo', tin: '10000003-0001', rc: 'IT 100003', admin: ['Ifeoma Nwosu', 'auditor@demo.pcs', 'Chief Auditor'], byNpa: true },
  { key: 'fda', type: 'OGA', category: 'FOOD', name: 'Food & Drug Agency (Demo)', email: 'ports@fda.demo', tin: '10000004-0001', rc: 'IT 100004', admin: ['Dr. Kemi Adeyemi', 'fda@demo.pcs', 'Ports Inspection Director'], byNpa: true },
  { key: 'son', type: 'OGA', category: 'STANDARDS', name: 'Standards Organisation (Demo)', email: 'ports@son.demo', tin: '10000005-0001', rc: 'IT 100005', admin: ['Engr. Musa Danladi', 'son@demo.pcs', 'Conformity Assessment'], byNpa: true },
  { key: 'aml', type: 'SHIPPING', name: 'Atlantic Meridian Lines', email: 'ng@aml.demo', phone: '+2348010000001', tin: '20000001-0001', rc: 'RC 410221', admin: ['Chidi Eze', 'shipping@demo.pcs', 'Country Manager'] },
  { key: 'gss', type: 'SHIPPING', name: 'Gulf Star Shipping Agency', email: 'ops@gss.demo', tin: '20000002-0001', rc: 'RC 389112', admin: ['Bola Ahmed', 'gulfstar@demo.pcs', 'Agency Manager'] },
  { key: 'bct', type: 'TERMINAL', port: 'APAPA', name: 'Bight Container Terminal (Apapa)', email: 'ops@bct.demo', tin: '30000001-0001', rc: 'RC 502331', admin: ['Segun Alade', 'terminal@demo.pcs', 'Terminal Operations Manager'], extra: [['Grace Etim', 'gate@demo.pcs', 'Gate Supervisor']] },
  { key: 'cst', type: 'TERMINAL', port: 'TINCAN', name: 'Creekside Terminals (Tin Can)', email: 'ops@cst.demo', tin: '30000002-0001', rc: 'RC 502998', admin: ['Yusuf Bello', 'creekside@demo.pcs', 'Terminal Manager'] },
  { key: 'swift', type: 'FORWARDER', name: 'Swiftclear Logistics', email: 'desk@swiftclear.demo', phone: '+2348010000002', tin: '40000001-0001', rc: 'RC 611200', admin: ['Ngozi Okeke', 'forwarder@demo.pcs', 'Licensed Customs Agent'] },
  { key: 'hfl', type: 'FORWARDER', name: 'Harbourline Freight', email: 'ops@harbourline.demo', tin: '40000002-0001', rc: 'RC 623455', admin: ['Emeka Uche', 'harbourline@demo.pcs', 'Clearing Manager'] },
  { key: 'okafor', type: 'IMPORTER', name: 'Okafor Foods Ltd', email: 'imports@okaforfoods.demo', tin: '50000001-0001', rc: 'RC 700101', admin: ['Mrs. Ada Okafor', 'importer@demo.pcs', 'Supply Chain Director'] },
  { key: 'lehub', type: 'IMPORTER', name: 'Lagos Electronics Hub', email: 'buying@lehub.demo', tin: '50000002-0001', rc: 'RC 712877', admin: ['Femi Johnson', 'lehub@demo.pcs', 'Procurement Lead'] },
  { key: 'delta', type: 'IMPORTER', name: 'Delta Steel Traders', email: 'info@deltasteel.demo', tin: '50000003-0001', rc: 'RC 733019', admin: ['Ibrahim Sani', 'delta@demo.pcs', 'MD'] },
  { key: 'ucb', type: 'BANK', name: 'Unity Commerce Bank', email: 'trade@ucb.demo', tin: '60000001-0001', rc: 'RC 120044', admin: ['Joy Akpan', 'bank@demo.pcs', 'Trade Services'] },
  { key: 'ppg', type: 'BANK', name: 'PayPort Gateway', email: 'settlement@payport.demo', tin: '60000002-0001', rc: 'RC 130551', admin: ['Ken Odu', 'payport@demo.pcs', 'Settlement Ops'] },
  { key: 'eko', type: 'TRANSPORTER', name: 'Eko Haulage', email: 'dispatch@ekohaulage.demo', phone: '+2348010000003', tin: '70000001-0001', rc: 'RC 801122', admin: ['Sunday Obi', 'haulage@demo.pcs', 'Dispatch Manager'] },
  { key: 'nct', type: 'TRANSPORTER', name: 'Northern Corridor Trucks', email: 'ops@nct.demo', tin: '70000002-0001', rc: 'RC 809001', admin: ['Aliyu Garba', 'nct@demo.pcs', 'Fleet Manager'] },
];

// More participants that applied online and were approved by the Port Authority over the first weeks.
const MORE_ORGS = [
  { key: 'ccl', type: 'SHIPPING', name: 'Coastal Crescent Lines', email: 'ng@ccl.demo', tin: '20000003-0001', rc: 'RC 455102', admin: ['Obinna Nwachukwu', 'ccl@demo.pcs', 'Line Manager, Nigeria'] },
  { key: 'sma', type: 'SHIPPING', name: 'Sahel Maritime Agencies', email: 'ops@sahelmaritime.demo', tin: '20000004-0001', rc: 'RC 466319', admin: ['Fatima Abdullahi', 'sahel@demo.pcs', 'Agency Director'] },
  { key: 'egt', type: 'TERMINAL', port: 'ONNE', name: 'Eastern Gateway Terminal (Onne)', email: 'ops@egt.demo', tin: '30000003-0001', rc: 'RC 520114', admin: ['Ebiere Tamuno', 'onne@demo.pcs', 'Terminal General Manager'] },
  { key: 'lpl', type: 'FORWARDER', name: 'Lekki Port Logistics', email: 'clearing@lekkiport.demo', tin: '40000004-0001', rc: 'RC 640221', admin: ['Adebola Martins', 'lekki@demo.pcs', 'Head of Clearing'] },
  { key: 'kic', type: 'FORWARDER', name: 'Kano Inland Clearing', email: 'desk@kanoinland.demo', tin: '40000005-0001', rc: 'RC 651877', admin: ['Sani Mohammed', 'kanoinland@demo.pcs', 'Licensed Customs Agent'] },
  { key: 'rga', type: 'FORWARDER', name: 'Rivers Gateway Agencies', email: 'ops@riversgateway.demo', tin: '40000006-0001', rc: 'RC 662034', admin: ['Tamuno Briggs', 'riversgateway@demo.pcs', 'Operations Manager'] },
  { key: 'mcb', type: 'FORWARDER', name: 'Mainland Customs Brokers', email: 'info@mainlandbrokers.demo', tin: '40000007-0001', rc: 'RC 670455', admin: ['Yetunde Coker', 'mainland@demo.pcs', 'Principal Agent'] },
  { key: 'sahara', type: 'IMPORTER', name: 'Sahara Pharma Distribution', email: 'imports@saharapharma.demo', tin: '50000004-0001', rc: 'RC 741230', admin: ['Pharm. Bayo Adeniyi', 'sahara@demo.pcs', 'Head of Imports'] },
  { key: 'golden', type: 'IMPORTER', name: 'Golden Grains Mills', email: 'logistics@goldengrains.demo', tin: '50000005-0001', rc: 'RC 752004', admin: ['Alhaji Usman Dikko', 'goldengrains@demo.pcs', 'Logistics Director'] },
  { key: 'ndm', type: 'IMPORTER', name: 'Niger Delta Motors', email: 'imports@ndmotors.demo', tin: '50000006-0001', rc: 'RC 763551', admin: ['Godwin Ekpo', 'ndmotors@demo.pcs', 'Import Manager'] },
  { key: 'ebm', type: 'IMPORTER', name: 'Eastgate Building Materials', email: 'buy@eastgate.demo', tin: '50000007-0001', rc: 'RC 774120', admin: ['Chinwe Obi', 'eastgate@demo.pcs', 'Procurement Manager'] },
  { key: 'lccf', type: 'IMPORTER', name: 'Lagos Cold Chain Foods', email: 'ops@lccf.demo', tin: '50000008-0001', rc: 'RC 785662', admin: ['Kayode Fashola', 'coldchain@demo.pcs', 'Operations Director'] },
  { key: 'aos', type: 'IMPORTER', name: 'Abuja Office Systems', email: 'supply@aos.demo', tin: '50000009-0001', rc: 'RC 796203', admin: ['Nneka Umeh', 'aos@demo.pcs', 'Supply Chain Lead'] },
  { key: 'ctb', type: 'BANK', name: 'Coastline Trust Bank', email: 'tradeops@coastline.demo', tin: '60000003-0001', rc: 'RC 140772', admin: ['Uche Nwankwo', 'coastline@demo.pcs', 'Head, Trade Operations'] },
  { key: 'dll', type: 'TRANSPORTER', name: 'Delta Link Logistics', email: 'dispatch@deltalink.demo', tin: '70000003-0001', rc: 'RC 812330', admin: ['Ovie Edafe', 'deltalink@demo.pcs', 'Dispatch Manager'] },
  { key: 'lagoon', type: 'TRANSPORTER', name: 'Lagoon Hauliers', email: 'ops@lagoonhauliers.demo', tin: '70000004-0001', rc: 'RC 820761', admin: ['Rasheed Lawal', 'lagoon@demo.pcs', 'Managing Director'] },
];

// Staff added by each organisation's administrator: [name, email, title, role]. Roles route the seeded work.
const STAFF = {
  npa: [['Hauwa Lawal', 'npa.revenue@demo.pcs', 'Revenue Assurance Officer', 'revenue'], ['Chinedu Okafor', 'npa.release@demo.pcs', 'Cargo Release Officer', 'release'], ['Ruth Ekpo', 'npa.berth@demo.pcs', 'Berth Planner', 'marine'], ['Ibrahim Gwarzo', 'npa.security@demo.pcs', 'ICT Security Officer', 'idle']],
  customs: [['Abubakar Sadiq', 'customs.valuation@demo.pcs', 'Valuation Officer', 'review'], ['Patience Udoh', 'customs.exam@demo.pcs', 'Examination Officer', 'exam'], ['Olumide Bankole', 'customs.release@demo.pcs', 'Release Officer', 'review'], ['Zainab Yusuf', 'customs.risk@demo.pcs', 'Risk Analyst', 'idle'], ['Emmanuel Akpan', 'customs.exam2@demo.pcs', 'Examination Officer', 'exam']],
  audit: [['Kunle Adebayo', 'audit.it@demo.pcs', 'IT Auditor', 'audit'], ['Mariam Bello', 'audit.compliance@demo.pcs', 'Compliance Analyst', 'audit']],
  fda: [['Pharm. Nkechi Obi', 'fda.inspector@demo.pcs', 'Ports Inspector', 'permit']],
  son: [['Engr. Tola Ige', 'son.inspector@demo.pcs', 'Conformity Inspector', 'permit']],
  aml: [['Dayo Martins', 'aml.docs@demo.pcs', 'Documentation Officer', 'docs'], ['Esther Nnaji', 'aml.import@demo.pcs', 'Import Desk Officer', 'do']],
  gss: [['Ifeanyi Okoro', 'gss.import@demo.pcs', 'Import Desk Officer', 'do']],
  ccl: [['Peace Amadi', 'ccl.docs@demo.pcs', 'Documentation Officer', 'docs'], ['Victor Iyke', 'ccl.import@demo.pcs', 'Import Desk Officer', 'do']],
  sma: [['Musa Danjuma', 'sahel.import@demo.pcs', 'Import Desk Officer', 'do']],
  bct: [['Kelechi Amadi', 'bct.yard@demo.pcs', 'Yard Planner', 'yard'], ['Bisi Lawal', 'bct.billing@demo.pcs', 'Billing Officer', 'billing']],
  cst: [['Hassan Umar', 'cst.gate@demo.pcs', 'Gate Clerk', 'gate'], ['Joke Ilori', 'cst.billing@demo.pcs', 'Billing Officer', 'billing']],
  egt: [['Boma Jack', 'egt.gate@demo.pcs', 'Gate Supervisor', 'gate'], ['Sotonye Harry', 'egt.yard@demo.pcs', 'Yard and Billing Officer', 'billing']],
  swift: [['Tobi Adeyemi', 'swift.declarant1@demo.pcs', 'Declarant', 'declarant'], ['Chioma Eze', 'swift.declarant2@demo.pcs', 'Declarant', 'declarant'], ['Victor Ola', 'swift.accounts@demo.pcs', 'Accounts Officer', 'payer'], ['Samuel Ade', 'swift.former@demo.pcs', 'Declarant', 'leaver']],
  hfl: [['Rita Okon', 'hfl.declarant@demo.pcs', 'Declarant', 'declarant'], ['Gbenga Ojo', 'hfl.accounts@demo.pcs', 'Accounts Officer', 'payer']],
  lpl: [['Damilola Ayo', 'lekki.declarant@demo.pcs', 'Declarant', 'declarant'], ['Ese Omoregie', 'lekki.accounts@demo.pcs', 'Accounts Officer', 'payer']],
  kic: [['Aminu Bello', 'kano.declarant@demo.pcs', 'Declarant', 'declarant']],
  rga: [['Ibiere George', 'rivers.declarant@demo.pcs', 'Declarant', 'declarant'], ['Kalada Horsfall', 'rivers.accounts@demo.pcs', 'Accounts Officer', 'payer']],
  mcb: [['Segun Ajayi', 'mainland.declarant@demo.pcs', 'Declarant', 'declarant']],
  ucb: [['Musa Kabiru', 'ucb.recon@demo.pcs', 'Reconciliation Officer', 'recon']],
  ppg: [['Lara Cole', 'payport.recon@demo.pcs', 'Settlement Analyst', 'recon']],
  ctb: [['Efe Ogbe', 'coastline.recon@demo.pcs', 'Reconciliation Officer', 'recon']],
  eko: [['Femi Dada', 'eko.dispatch@demo.pcs', 'Dispatcher', 'dispatch']],
  nct: [['Bala Shehu', 'nct.dispatch@demo.pcs', 'Dispatcher', 'dispatch']],
  dll: [['Tega Okoro', 'deltalink.dispatch@demo.pcs', 'Dispatcher', 'dispatch']],
  okafor: [['Uzo Okafor', 'okafor.logistics@demo.pcs', 'Logistics Officer', 'cargo']],
  lehub: [['Tosin Bello', 'lehub.logistics@demo.pcs', 'Logistics Officer', 'cargo']],
  sahara: [['Adaeze Kalu', 'sahara.qa@demo.pcs', 'Regulatory Affairs', 'cargo']],
};

export function buildSeed(nowMs = Date.now()) {
  const E = createEngine();
  let t = nowMs - 56 * DAY;
  let saltN = 0;
  const secret = (pw) => { const salt = `seed-salt-${++saltN}`; return { salt, passwordHash: hashPassword(pw, salt) }; };
  const U = {}, O = {}, ROLE = {}; // email -> userId, orgKey -> orgId, `${orgKey}:${role}` -> [emails]
  const lastLoginDay = {};
  // Every seeded action is preceded by that user's first sign-in of the day, so access reviews have real history.
  const signIn = (who) => {
    const uid = U[who]; if (!uid) return; const day = Math.floor(t / DAY);
    if (lastLoginDay[uid] === day) return; lastLoginDay[uid] = day;
    E.execute({ type: 'auth.login', userId: uid, at: t, payload: { userId: uid, channel: 'web' } }, { trusted: true });
  };
  const ex = (type, who, payload) => { if (who && type !== 'org.register') signIn(who); return E.execute({ type, userId: who ? U[who] : null, at: t, payload }, { trusted: true }); };
  // An attempt that the platform refuses: run with full rollback, then record the refusal as the hosting layer does.
  const attempt = (type, who, payload) => {
    const u = E.state.users[U[who]];
    if (u.active && E.state.orgs[u.orgId].status === 'ACTIVE') signIn(who); // a stale session or API call otherwise
    const cmd = { type, userId: U[who], at: t, payload };
    try { E.execute(cmd); return true; } catch (e) { E.recordDenied(cmd, e); return false; }
  };

  // ------------------------------------------------------------ organisations and people
  ex('system.init', null, { seed: 'pcs-showcase-v1' });
  for (const o of DEMO_ORGS) {
    const res = ex('org.register', o.byNpa ? 'npa.admin@demo.pcs' : null, { name: o.name, type: o.type, email: o.email, phone: o.phone, tin: o.tin, rcNumber: o.rc, category: o.category, port: o.port, address: 'Lagos, Nigeria',
      admin: { name: o.admin[0], email: o.admin[1], title: o.admin[2], ...secret(DEMO_PASSWORD) } });
    O[o.key] = res.orgId; U[o.admin[1]] = res.userId; t += 10 * 60e3;
    if (res.status === 'PENDING') { t += 2 * HOUR; ex('org.approve', 'npa.admin@demo.pcs', { orgId: res.orgId, decision: 'approve', note: 'CAC and TIN verified' }); }
    for (const [name, email, title] of o.extra || []) { const r = ex('user.create', o.admin[1], { name, email, title, ...secret(DEMO_PASSWORD) }); U[email] = r.userId; }
  }
  const adminOf = {}; [...DEMO_ORGS, ...MORE_ORGS].forEach((o) => (adminOf[o.key] = o.admin[1]));
  const addRole = (k, role, email) => (ROLE[`${k}:${role}`] = ROLE[`${k}:${role}`] || []).push(email);
  // Original personas also do day-to-day work.
  [['npa', 'release', 'npa.admin@demo.pcs'], ['npa', 'marine', 'npa.marine@demo.pcs'], ['customs', 'review', 'customs@demo.pcs'], ['customs', 'exam', 'customs@demo.pcs'], ['fda', 'permit', 'fda@demo.pcs'], ['son', 'permit', 'son@demo.pcs'],
    ['bct', 'gate', 'gate@demo.pcs'], ['bct', 'billing', 'terminal@demo.pcs'], ['bct', 'yard', 'terminal@demo.pcs'], ['cst', 'gate', 'creekside@demo.pcs'], ['cst', 'billing', 'creekside@demo.pcs'], ['cst', 'yard', 'creekside@demo.pcs'], ['egt', 'gate', 'onne@demo.pcs'], ['egt', 'yard', 'onne@demo.pcs'],
    ['audit', 'audit', 'auditor@demo.pcs'], ['ucb', 'recon', 'bank@demo.pcs'], ['ppg', 'recon', 'payport@demo.pcs'], ['ctb', 'recon', 'coastline@demo.pcs']].forEach(([k, r, e]) => addRole(k, r, e));
  for (const o of [...DEMO_ORGS, ...MORE_ORGS]) {
    if (['SHIPPING'].includes(o.type)) { addRole(o.key, 'docs', o.admin[1]); addRole(o.key, 'do', o.admin[1]); }
    if (o.type === 'FORWARDER') { addRole(o.key, 'declarant', o.admin[1]); addRole(o.key, 'payer', o.admin[1]); }
    if (o.type === 'TRANSPORTER') addRole(o.key, 'dispatch', o.admin[1]);
    if (o.type === 'IMPORTER') addRole(o.key, 'cargo', o.admin[1]);
  }
  let rot = 0;
  const pick = (k, role) => { const l = ROLE[`${k}:${role}`] || [adminOf[k]]; return l[(rot++) % l.length]; };
  const keyOf = (orgId) => Object.keys(O).find((k) => O[k] === orgId);

  t += HOUR;
  for (const o of MORE_ORGS) {
    t += 3 * HOUR;
    const res = ex('org.register', null, { name: o.name, type: o.type, email: o.email, phone: o.phone, tin: o.tin, rcNumber: o.rc, port: o.port, address: o.port === 'ONNE' || ['rga'].includes(o.key) ? 'Port Harcourt, Nigeria' : o.key === 'kic' ? 'Kano, Nigeria' : 'Lagos, Nigeria',
      admin: { name: o.admin[0], email: o.admin[1], title: o.admin[2] } });
    O[o.key] = res.orgId; U[o.admin[1]] = res.userId;
    t += 5 * HOUR;
    ex('org.approve', 'npa.admin@demo.pcs', { orgId: res.orgId, decision: 'approve', note: 'CAC certificate, TIN and operating licence verified' });
  }
  t += 6 * HOUR;
  // Staff accounts. Their credentials are not stored in the ledger: on the shared server the sign-in service
  // holds them, and the in-browser showcase accepts the published demo password for @demo.pcs accounts.
  for (const [k, list] of Object.entries(STAFF)) for (const [name, email, title, role] of list) {
    t += 20 * 60e3;
    const r = ex('user.create', adminOf[k], { name, email, title, admin: false }); U[email] = r.userId; addRole(k, role, email);
  }
  ex('org.apikey.rotate', 'shipping@demo.pcs', { keyHash: 'a3f1c2d4e5b6978877665544332211009988776655443322110099aabbccddee', keyPrefix: 'pcs_a3f1' });
  t += HOUR;
  const pending = ex('org.register', null, { name: 'New Wave Forwarding', type: 'FORWARDER', email: 'hello@newwave.demo', tin: '40000003-0001', rcNumber: 'RC 690004', admin: { name: 'Tolu Bankole', email: 'newwave@demo.pcs', ...secret(DEMO_PASSWORD) } });

  const vessels = [['MERIDIAN STAR', 932148, 'LR', 'aml'], ['GULF PIONEER', 941207, 'PA', 'gss'], ['MERIDIAN GRACE', 950339, 'MT', 'aml'], ['ATLANTIC DAWN', 962280, 'LR', 'aml'],
    ['MERIDIAN HOPE', 933417, 'LR', 'aml'], ['ATLANTIC SPIRIT', 963552, 'MH', 'aml'], ['GULF HORIZON', 942871, 'PA', 'gss'], ['COASTAL CRESCENT', 971023, 'SG', 'ccl'], ['CRESCENT PEARL', 971164, 'SG', 'ccl'], ['SAHEL BREEZE', 980245, 'MT', 'sma']];
  const IMO = {};
  for (const [name, six, flag, k] of vessels) { IMO[name] = imoWithCheck(six); ex('vessel.register', adminOf[k], { imo: IMO[name], name, flag, grt: 38000 + (six % 7) * 4000, loa: 220 + (six % 9) * 10 }); }

  // ------------------------------------------------------------ deterministic scheduler
  let rnd = 42; const rand = (a, b) => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return a + (rnd / 2147483648) * (b - a); };
  const chance = (p) => rand(0, 1) < p;
  const jobs = [];
  const spawn = (gen, delayH = 0) => jobs.push({ gen, wake: t + delayH * HOUR });
  const cutoff = nowMs - 20 * 60e3;
  const S = () => E.state;

  let serial = 100000;
  const ctr = (owner, size) => ({ no: makeContainerNo(owner, ++serial), size: String(size), type: 'GP', sealNo: `SL${serial}`, weightKg: 0 });
  const termKey = { APAPA: 'bct', TINCAN: 'cst', ONNE: 'egt' };
  const BERTHS = { APAPA: ['APP-B01', 'APP-B02', 'APP-B03', 'APP-B04', 'APP-B05'], TINCAN: ['TCI-B01', 'TCI-B02', 'TCI-B03', 'TCI-B04'], ONNE: ['ONN-B01', 'ONN-B02', 'ONN-B03'] };
  const freeBerth = (v, preferred) => {
    const busy = (b) => Object.values(S().voyages).some((o) => o.id !== v.id && o.berth === b && ['BERTH_ALLOCATED', 'ARRIVED'].includes(o.status) && o.eta < v.etd && v.eta < o.etd);
    return [preferred, ...BERTHS[v.port]].find((b) => b && BERTHS[v.port].includes(b) && !busy(b));
  };

  function* voyageFlow(v) {
    const carrierKey = v.carrierKey;
    const { voyageId } = ex('voyage.create', pick(carrierKey, 'docs'), { imo: IMO[v.vessel], voyageNo: v.no, port: v.port, terminalOrgId: O[v.terminal || termKey[v.port]], eta: v.eta, etd: v.eta + 3 * DAY, lastPort: v.lastPort, nextPort: v.nextPort || 'Tema', preferredBerth: v.berth });
    yield v.berthDelay || rand(3, 9);
    const sr = Object.values(S().services).find((s) => s.voyageId === voyageId && s.type === 'BERTH');
    if (v.stop === 'berth_pending') return;
    ex('service.decide', pick('npa', 'marine'), { serviceId: sr.id, decision: 'approve', data: { berth: freeBerth(S().voyages[voyageId], v.berth) }, note: 'Allocated per berth plan' });
    yield rand(2, 6);
    const bls = v.bls.map((b) => {
      const containers = Array.from({ length: b.n }, () => ctr(v.prefix, b.size));
      containers.forEach((c) => (c.weightKg = Math.round(b.kg / b.n)));
      return { blNo: b.blNo, shipper: b.shipper, consignee: { orgId: O[b.cons] }, forwarderOrgId: b.fwd ? O[b.fwd] : null, portOfLoading: b.pol, description: b.desc, hsCode: b.hs, packages: b.pk, packageType: 'CTN', grossWeightKg: b.kg, containers };
    });
    const { blIds } = ex('manifest.submit', pick(carrierKey, 'docs'), { voyageId, bls, source: v.source || 'api' });
    blIds.forEach((id, i) => spawn(blFlow(id, v.bls[i], carrierKey), rand(1, 10)));
    while (t < v.eta + (v.lateH || 0) * HOUR) yield (v.eta + (v.lateH || 0) * HOUR - t) / HOUR;
    if (v.stop === 'not_arrived') return;
    ex('voyage.arrive', pick('npa', 'marine'), { voyageId });
    yield rand(2, 5);
    const term = keyOf(S().voyages[voyageId].terminalOrgId);
    ex('cargo.discharge', pick(term, 'yard'), { voyageId });
    yield rand(40, 60);
    ex('voyage.depart', pick('npa', 'marine'), { voyageId });
  }

  const plates = ['LND-482XY', 'KJA-219AB', 'APP-773KD', 'EPE-104GH', 'AGL-655TR', 'FKJ-390LM', 'MUS-871QP', 'LSR-226BN', 'PHC-318ET', 'ABJ-904KN', 'KAN-562DR', 'BEN-117SU'];
  const drivers = ['Musa Ibrahim', 'John Okon', 'Peter Ade', 'Usman Lawal', 'Chukwudi Nnamdi', 'Yakubu Saleh', 'Felix Okoro', 'Danladi Haruna'];
  function* blFlow(blId, b, carrierKey) {
    const bl = () => S().bls[blId];
    const fwd = b.fwd;
    const declarant = b.fwdUser || pick(fwd, 'declarant');
    const stopAfter = (name) => b.target === name;
    const term = () => keyOf(S().voyages[bl().voyageId].terminalOrgId);
    const payAll = () => {
      const unpaid = bl().invoiceIds.map((i) => S().invoices[i]).filter((i) => i.status === 'UNPAID');
      if (!unpaid.length) return;
      const payer = b.fwdUser || pick(fwd, 'payer');
      const pl = { invoiceIds: unpaid.map((i) => i.id), bankOrgId: O[b.bank || 'ucb'], method: b.method || (chance(0.5) ? 'card' : 'transfer') };
      if (b.decline && !b._declined) { b._declined = true; ex('payment.pay', payer, { ...pl, simulateDecline: true }); }
      ex('payment.pay', payer, pl);
    };
    if (b.target === 'manifested') return;
    if (b.amend) { yield rand(2, 8); ex('manifest.amend', pick(carrierKey, 'docs'), { blId, changes: { grossWeightKg: Math.round(b.kg * 1.03) }, reason: 'Gross weight corrected to the verified gross mass (VGM) certificate' }); }
    while (!bl().milestones.discharged && !b.preArrival) yield 3;
    yield rand(2, 18);
    ex('declaration.lodge', declarant, { blId, fobValueUsd: b.fob, freightUsd: b.freight, formMNo: `MF2026${String(serial++).slice(-4).padStart(4, '0')}`, cpc: '4000', originCountry: b.origin, grossWeightKg: b.declKg });
    if (stopAfter('declared')) return;
    yield rand(2, 12);
    payAll();
    if (stopAfter('paid')) return;
    for (const cat of bl().permitsRequired) {
      yield rand(1, 4);
      const oga = Object.values(S().orgs).find((o) => o.type === 'OGA' && o.category === cat); const ogaKey = keyOf(oga.id);
      let { serviceId } = ex('service.request', declarant, { type: 'PERMIT', blId, toOrgId: oga.id, note: cat === 'FOOD' ? 'Certificate of analysis and health certificate attached' : 'SONCAP product certificate attached' });
      if (b.target === 'permit_pending') return;
      if (b.permitReject) {
        yield rand(10, 30);
        ex('service.decide', pick(ogaKey, 'permit'), { serviceId, decision: 'reject', note: cat === 'FOOD' ? 'Certificate of analysis does not show batch numbers' : 'SONCAP certificate expired; upload the renewed certificate' });
        yield rand(6, 20);
        ({ serviceId } = ex('service.request', declarant, { type: 'PERMIT', blId, toOrgId: oga.id, note: 'Corrected certificate uploaded' }));
      }
      yield b.slow ? rand(50, 70) : rand(6, 30);
      ex('service.decide', pick(ogaKey, 'permit'), { serviceId, decision: 'approve', note: 'Documents conform', data: { conditions: cat === 'FOOD' ? 'Batch sampling at warehouse' : 'Random conformity test within 14 days' } });
    }
    if (stopAfter('permits')) return;
    // Customs lane handling
    for (let guard = 0; guard < 50 && S().declarations[bl().declarationId].status !== 'RELEASED'; guard++) {
      const d = S().declarations[bl().declarationId];
      if (d.status === 'AWAITING_REVIEW') {
        if (b.target === 'review') return;
        yield rand(3, 20);
        if (b.query && !d.queries.length) { ex('declaration.review', pick('customs', 'review'), { declarationId: d.id, decision: 'query', note: 'Provide supplier invoice and packing list for value verification' }); if (b.target === 'query') return; continue; }
        ex('declaration.review', pick('customs', 'review'), { declarationId: d.id, decision: 'approve', note: 'Documents verified' });
      } else if (d.status === 'QUERIED') {
        yield rand(4, 16);
        ex('declaration.respond', declarant, { declarationId: d.id, note: 'Supplier invoice and packing list uploaded', documents: ['supplier-invoice.pdf', 'packing-list.pdf'] });
      } else if (d.status === 'AWAITING_EXAM') {
        if (!bl().milestones.discharged) { yield 3; continue; }
        const sr = Object.values(S().services).find((s) => s.blId === blId && s.type === 'EXAM_POSITION' && s.status === 'PENDING');
        if (sr) { yield b.slow ? rand(26, 34) : rand(2, 10); ex('service.decide', pick(term(), 'yard'), { serviceId: sr.id, decision: 'approve', note: 'Positioned at exam bay' }); }
        if (b.target === 'exam') return;
        yield rand(4, 14);
        if (b.discrepancy) ex('exam.record', pick('customs', 'exam'), { declarationId: d.id, finding: 'DISCREPANCY', note: 'Quantity found exceeds declared; value uplifted', revisedFobUsd: Math.round(b.fob * 1.4) });
        else ex('exam.record', pick('customs', 'exam'), { declarationId: d.id, finding: 'CLEAN', note: 'Goods as declared' });
      } else if (d.status === 'AWAITING_SUPP_PAYMENT') { yield rand(3, 12); payAll(); }
      else if (d.status === 'ASSESSED') { yield 2; payAll(); }
      else yield 3;
    }
    if (stopAfter('customs')) return;
    if (b.overstay) yield b.overstay;
    yield rand(1, 6);
    let doReq = ex('service.request', declarant, { type: 'DELIVERY_ORDER', blId, note: 'Original B/L surrendered electronically' });
    if (b.doReject) {
      yield rand(3, 10);
      ex('service.decide', pick(carrierKey, 'do'), { serviceId: doReq.serviceId, decision: 'reject', note: 'Freight on this collect B/L not yet received' });
      yield rand(8, 24);
      doReq = ex('service.request', declarant, { type: 'DELIVERY_ORDER', blId, note: 'Freight paid; remittance advice attached' });
    }
    yield b.slow ? rand(26, 36) : rand(3, 14);
    ex('service.decide', pick(carrierKey, 'do'), { serviceId: doReq.serviceId, decision: 'approve', note: 'Freight confirmed paid' });
    if (b.target === 'do_unpaid') return;
    yield rand(1, 6);
    payAll();
    if (stopAfter('do')) return;
    while (!bl().milestones.discharged) yield 3;
    yield rand(2, 8);
    let r = ex('terminal.release', pick(term(), 'billing'), { blId });
    if (r.held) { yield rand(1, 5); payAll(); yield rand(1, 3); ex('terminal.release', pick(term(), 'billing'), { blId }); }
    if (stopAfter('terminal')) return;
    yield rand(1, 4);
    const trans = b.trans && S().orgs[O[b.trans]].status === 'ACTIVE' ? b.trans : 'dll';
    const tb = ex('service.request', declarant, { type: 'TRUCK_BOOKING', blId, toOrgId: O[trans], destination: b.dest || 'Ikeja warehouse' });
    yield b.slow ? rand(13, 18) : rand(1, 6);
    if (S().orgs[O[trans]].status !== 'ACTIVE') return; // haulier suspended while the booking was open: it stays pending
    const assignments = bl().containerIds.map((cid, i) => ({ containerNo: S().containers[cid].no, plate: plates[(i + serial) % plates.length], driver: drivers[(i + serial) % drivers.length], phone: '+2348030000000', slotAt: t + 6 * HOUR }));
    ex('service.decide', pick(trans, 'dispatch'), { serviceId: tb.serviceId, decision: 'approve', data: { assignments }, note: 'Trucks assigned' });
    if (stopAfter('trucks')) return;
    yield rand(1, 8);
    ex('release.approve', pick('npa', 'release'), { blId, note: 'All conditions satisfied' });
    if (stopAfter('released')) return;
    let first = true;
    for (const cid of bl().containerIds) {
      yield rand(3, 8);
      const c = S().containers[cid]; const gp = S().gatePasses[c.gatePassId];
      const gate = pick(term(), 'gate');
      if (b.wrongPlate && first) { ex('gate.out', gate, { token: gp.token, plate: 'LND-999ZZ' }); yield rand(1, 3); }
      first = false;
      ex('gate.out', gate, { token: gp.token, plate: gp.truck.plate });
    }
    if (stopAfter('gated')) return;
    yield rand(4, 20);
    ex('delivery.confirm', b.cargoConfirm ? pick(b.cons, 'cargo') : declarant, { blId, note: 'Received in good order' });
  }

  // Banks settle in daily batches (late afternoon), skipping some days, so settlement lags look real.
  function* bankFlow(bankKey) {
    for (;;) {
      const d = new Date(t); d.setUTCHours(16, 0, 0, 0); let next = d.getTime(); if (next <= t) next += DAY;
      yield (next - t) / HOUR + rand(0, 2);
      if (chance(0.2)) continue;
      const ids = Object.values(S().payments).filter((p) => p.bankOrgId === O[bankKey] && p.status === 'SUCCESS' && p.paidAt < t - 6 * HOUR).map((p) => p.id);
      if (ids.length) ex('payment.reconcile', pick(bankKey, 'recon'), { paymentIds: ids });
    }
  }

  // Governance and security events over the period.
  const Q = makeQueries(E);
  function* governance() {
    yield 30;
    ex('customs.fx.set', 'customs@demo.pcs', { rate: 1532.4, source: 'Illustrative showcase rate (not an official CBN figure)', effectiveFrom: new Date(t).toISOString().slice(0, 10) });
    yield 50;
    for (let i = 0; i < 3; i++) { ex('auth.failed', null, { email: 'admin@pcs.demo' }); yield 0.02; }
    yield 200;
    attempt('release.approve', 'harbourline@demo.pcs', { blId: Object.values(S().bls)[0]?.id, note: 'Release please' });
    yield 70;
    ex('settings.update', 'npa.admin@demo.pcs', { changes: { examPenaltyRate: 0.2 }, reason: 'Board resolution PCS/2026/14: exam discrepancy penalty raised from 15% to 20%' });
    yield 60;
    attempt('payment.reconcile', 'haulage@demo.pcs', { paymentIds: Object.keys(S().payments).slice(0, 1) });
    for (let i = 0; i < 5; i++) { ex('auth.failed', null, { email: 'hfl.declarant@demo.pcs' }); yield 0.03; }
    yield 90;
    const exportReport = (who, id) => { signIn(who); const a = E.actorFrom(U[who]); const r = Q.run(a, 'report', { id }); ex('report.export', who, { report: id, title: r.title, format: 'csv', rows: r.rows.length, digest: r.digest, auditHead: r.auditHead }); };
    exportReport('auditor@demo.pcs', 'controls');
    yield 30;
    ex('org.register', null, { name: 'Quickclear Agencies', type: 'FORWARDER', email: 'hello@quickclear.demo', tin: '40000008-0001', rcNumber: 'RC 699120', admin: { name: 'Bode Akin', email: 'quickclear@demo.pcs' } });
    const qc = Object.values(S().orgs).find((o) => o.name === 'Quickclear Agencies');
    yield 20;
    ex('org.approve', 'npa.admin@demo.pcs', { orgId: qc.id, decision: 'reject', note: 'TIN does not match the CAC record; reapply with the correct TIN' });
    yield 40;
    ex('user.setActive', 'forwarder@demo.pcs', { userId: U['swift.former@demo.pcs'], active: false });
    yield 70;
    attempt('declaration.lodge', 'swift.former@demo.pcs', { blId: Object.values(S().bls).at(-1).id, fobValueUsd: 1000, formMNo: 'MF20260001', cpc: '4000', originCountry: 'CN' });
    yield 30;
    exportReport('npa.admin@demo.pcs', 'revenue'); // payments and charges are visible to administrators only
    yield 40;
    ex('org.suspend', 'npa.admin@demo.pcs', { orgId: O.lagoon, suspended: true, reason: 'Haulage operating licence expired; suspended until renewal is verified' });
    yield 20;
    const anySr = Object.values(S().services).find((s) => s.type === 'TRUCK_BOOKING');
    if (anySr) attempt('service.decide', 'lagoon@demo.pcs', { serviceId: anySr.id, decision: 'approve' });
    const otherBl = Object.values(S().bls).find((b) => b.consigneeOrgId === O.okafor);
    if (otherBl) attempt('delivery.confirm', 'lehub@demo.pcs', { blId: otherBl.id });
    yield 60;
    exportReport('audit.it@demo.pcs', 'security');
    yield 250;
    exportReport('auditor@demo.pcs', 'exceptions');
    exportReport('auditor@demo.pcs', 'users');
    yield 60;
    ex('org.register', null, { name: 'Bonny Freight Services', type: 'FORWARDER', email: 'ops@bonnyfreight.demo', tin: '40000009-0001', rcNumber: 'RC 701388', admin: { name: 'Data Pepple', email: 'bonny@demo.pcs' } });
  }

  // ------------------------------------------------------------ shipments
  const sh = (n) => ['Shenzhen Bright Electronics Co.', 'Bangkok Rice Exporters Ltd', 'Rotterdam Dairy BV', 'Antwerp Steel NV', 'Guangzhou Footwear Mfg', 'Mumbai Pharma Exports', 'Ningbo Home Appliances Co.', 'Hamburg Auto Export GmbH', 'Santos Sugar Trading SA', 'Istanbul Packaging AS', 'Jebel Ali General Trading FZE'][n];
  // The original five calls (kept as they were so earlier walkthroughs still match).
  const voyagesPlan = [
    { vessel: 'MERIDIAN STAR', no: '045W', carrierKey: 'aml', prefix: 'AML', port: 'APAPA', berth: 'APP-B02', eta: nowMs - 18 * DAY, lastPort: 'Lome', start: nowMs - 20 * DAY,
      bls: [
        { blNo: 'AMLU045W001', shipper: sh(0), cons: 'lehub', fwd: 'swift', fwdUser: 'forwarder@demo.pcs', pol: 'CNSZX', desc: 'Laptop computers', hs: '8471', pk: 800, kg: 9600, n: 1, size: 40, fob: 410000, origin: 'CN', target: 'delivered' },
        { blNo: 'AMLU045W002', shipper: sh(1), cons: 'okafor', fwd: 'swift', fwdUser: 'forwarder@demo.pcs', pol: 'THBKK', desc: 'Parboiled rice, 50kg bags', hs: '1006', pk: 1000, kg: 50000, n: 2, size: 20, fob: 31000, origin: 'TH', target: 'delivered', preArrival: true },
        { blNo: 'AMLU045W003', shipper: sh(3), cons: 'delta', fwd: 'hfl', fwdUser: 'harbourline@demo.pcs', pol: 'BEANR', desc: 'Steel reinforcing bars', hs: '7214', pk: 60, kg: 52000, n: 2, size: 20, fob: 36000, origin: 'BE', target: 'delivered', trans: 'nct', bank: 'ppg' },
        { blNo: 'AMLU045W004', shipper: sh(2), cons: 'okafor', fwd: 'swift', fwdUser: 'forwarder@demo.pcs', pol: 'NLRTM', desc: 'Evaporated milk, cartons', hs: '0402', pk: 2400, kg: 21000, n: 1, size: 40, fob: 52000, origin: 'NL', target: 'delivered' },
        { blNo: 'AMLU045W005', shipper: sh(4), cons: 'lehub', fwd: 'hfl', fwdUser: 'harbourline@demo.pcs', pol: 'CNCAN', desc: 'Leather shoes', hs: '6403', pk: 600, kg: 7000, n: 1, size: 40, fob: 18000, origin: 'CN', target: 'delivered', discrepancy: true, declKg: 6000, bank: 'ppg' },
      ] },
    { vessel: 'GULF PIONEER', no: '112E', carrierKey: 'gss', prefix: 'GSS', port: 'TINCAN', berth: 'TCI-B03', eta: nowMs - 10 * DAY, lastPort: 'Abidjan', start: nowMs - 12.5 * DAY,
      bls: [
        { blNo: 'GSSU112E001', shipper: sh(0), cons: 'lehub', fwd: 'swift', fwdUser: 'forwarder@demo.pcs', pol: 'CNSZX', desc: 'Smartphones', hs: '8517', pk: 300, kg: 4200, n: 1, size: 20, fob: 520000, origin: 'CN', target: 'delivered', preArrival: true },
        { blNo: 'GSSU112E002', shipper: sh(5), cons: 'okafor', fwd: 'swift', fwdUser: 'forwarder@demo.pcs', pol: 'INNSA', desc: 'Packaged paracetamol tablets', hs: '3004', pk: 900, kg: 8000, n: 1, size: 20, fob: 61000, origin: 'IN', target: 'gated' },
        { blNo: 'GSSU112E003', shipper: sh(3), cons: 'delta', fwd: 'hfl', fwdUser: 'harbourline@demo.pcs', pol: 'BEANR', desc: 'Steel bars', hs: '7214', pk: 40, kg: 26000, n: 1, size: 20, fob: 17500, origin: 'BE', target: 'released', trans: 'nct', bank: 'ppg' },
      ] },
    { vessel: 'MERIDIAN GRACE', no: '046W', carrierKey: 'aml', prefix: 'AMG', port: 'APAPA', berth: 'APP-B04', eta: nowMs - 4 * DAY, lastPort: 'Lome', start: nowMs - 6.5 * DAY,
      bls: [
        { blNo: 'AMLU046W001', shipper: sh(0), cons: 'lehub', fwd: 'swift', fwdUser: 'forwarder@demo.pcs', pol: 'CNSZX', desc: 'Desktop computers and monitors', hs: '8471', pk: 500, kg: 11000, n: 2, size: 40, fob: 380000, origin: 'CN', target: 'trucks' },
        { blNo: 'AMLU046W002', shipper: sh(1), cons: 'okafor', fwd: 'swift', fwdUser: 'forwarder@demo.pcs', pol: 'THBKK', desc: 'Rice, 25kg bags', hs: '1006', pk: 1800, kg: 45000, n: 2, size: 20, fob: 16000, origin: 'TH', target: 'query', query: true },
        { blNo: 'AMLU046W007', shipper: sh(1), cons: 'delta', fwd: 'hfl', fwdUser: 'harbourline@demo.pcs', pol: 'THBKK', desc: 'Rice, 50kg bags', hs: '1006', pk: 600, kg: 30000, n: 1, size: 20, fob: 9000, origin: 'TH', target: 'review', bank: 'ppg' },
        { blNo: 'AMLU046W003', shipper: 'Unknown Trading FZE', cons: 'delta', fwd: 'hfl', fwdUser: 'harbourline@demo.pcs', pol: 'AEJEA', desc: 'Cigarettes', hs: '2402', pk: 700, kg: 9000, n: 1, size: 40, fob: 60000, origin: 'AE', target: 'exam' },
        { blNo: 'AMLU046W004', shipper: sh(2), cons: 'okafor', fwd: 'swift', fwdUser: 'forwarder@demo.pcs', pol: 'NLRTM', desc: 'Milk powder', hs: '0402', pk: 1500, kg: 18000, n: 1, size: 40, fob: 47000, origin: 'NL', target: 'permit_pending' },
        { blNo: 'AMLU046W005', shipper: sh(4), cons: 'lehub', fwd: 'swift', fwdUser: 'forwarder@demo.pcs', pol: 'CNCAN', desc: 'Refrigerators', hs: '8418', pk: 120, kg: 8500, n: 1, size: 40, fob: 42000, origin: 'CN', target: 'declared' },
        { blNo: 'AMLU046W006', shipper: sh(3), cons: 'delta', fwd: 'hfl', fwdUser: 'harbourline@demo.pcs', pol: 'BEANR', desc: 'Steel rods', hs: '7214', pk: 30, kg: 24000, n: 1, size: 20, fob: 16500, origin: 'BE', target: 'do_unpaid', bank: 'ppg' },
      ] },
    { vessel: 'ATLANTIC DAWN', no: '210N', carrierKey: 'aml', prefix: 'ATD', port: 'APAPA', berth: 'APP-B01', eta: nowMs + 2 * DAY, lastPort: 'Dakar', start: nowMs - 1.2 * DAY, stop: 'berth_pending', bls: [] },
    { vessel: 'MERIDIAN STAR', no: '047W', carrierKey: 'aml', prefix: 'AMS', port: 'APAPA', berth: 'APP-B02', eta: nowMs + 1 * DAY, lastPort: 'Lome', stop: 'not_arrived', start: nowMs - 1.5 * DAY,
      bls: [
        { blNo: 'AMLU047W001', shipper: sh(0), cons: 'lehub', fwd: 'swift', fwdUser: 'forwarder@demo.pcs', pol: 'CNSZX', desc: 'Tablet computers', hs: '8471', pk: 400, kg: 5200, n: 1, size: 20, fob: 290000, origin: 'CN', target: 'manifested' },
        { blNo: 'AMLU047W002', shipper: sh(2), cons: 'okafor', fwd: 'hfl', fwdUser: 'harbourline@demo.pcs', pol: 'NLRTM', desc: 'Cane sugar', hs: '1701', pk: 1000, kg: 25000, n: 1, size: 20, fob: 14000, origin: 'NL', target: 'declared', preArrival: true },
      ] },
  ];

  // Generated calls: cargo drawn from realistic trade lanes into Nigeria. [desc, hs, shipper, pol, origin, kg per TEU, USD per kg, consignees]
  const CARGO = [
    ['Laptop computers', '8471', 0, 'CNSZX', 'CN', 4800, 48, ['lehub', 'aos']], ['Smartphones and accessories', '8517', 0, 'CNSZX', 'CN', 4000, 125, ['lehub']],
    ['Parboiled rice, 50kg bags', '1006', 1, 'THBKK', 'TH', 25000, 0.58, ['golden', 'okafor']], ['Evaporated milk, cartons', '0402', 2, 'NLRTM', 'NL', 20000, 2.7, ['lccf', 'okafor']],
    ['Full-cream milk powder', '0402', 2, 'NLRTM', 'NL', 18000, 3.3, ['lccf']], ['Steel reinforcing bars', '7214', 3, 'BEANR', 'BE', 26000, 0.72, ['delta', 'ebm']],
    ['Leather shoes', '6403', 4, 'CNCAN', 'CN', 6500, 9.5, ['lehub', 'ebm']], ['Paracetamol tablets', '3004', 5, 'INNSA', 'IN', 7500, 11.5, ['sahara']],
    ['Antimalarial medicines', '3004', 5, 'INNSA', 'IN', 6000, 14, ['sahara']], ['Refrigerators', '8418', 6, 'CNNGB', 'CN', 8000, 5.2, ['aos', 'lehub']],
    ['Chest freezers', '8418', 6, 'CNNGB', 'CN', 8500, 4.6, ['lccf', 'aos']], ['Used saloon cars', '8703', 7, 'DEHAM', 'DE', 5000, 6.5, ['ndm']],
    ['Cane sugar, 50kg bags', '1701', 8, 'BRSSZ', 'BR', 25000, 0.46, ['golden']], ['PET bottles and preforms', '3923', 9, 'TRIST', 'TR', 9000, 1.9, ['ebm', 'okafor']],
    ['Cigarettes', '2402', 10, 'AEJEA', 'AE', 8000, 21, ['ndm']],
  ];
  const FWD = { APAPA: ['swift', 'hfl', 'lpl', 'mcb', 'kic'], TINCAN: ['swift', 'hfl', 'lpl', 'kic', 'mcb'], ONNE: ['rga', 'rga', 'mcb', 'lpl'] };
  const TRANS = { APAPA: ['eko', 'nct', 'dll'], TINCAN: ['eko', 'nct', 'dll'], ONNE: ['dll', 'dll', 'nct'] };
  const BANKS = ['ucb', 'ppg', 'ctb'];
  const DEST = { APAPA: ['Ikeja warehouse', 'Agbara industrial estate', 'Ota depot', 'Kano (via Northern corridor)'], TINCAN: ['Ikeja warehouse', 'Apapa-Oshodi depot', 'Ibadan distribution centre'], ONNE: ['Trans-Amadi, Port Harcourt', 'Aba distribution hub', 'Onitsha market depot'] };
  const NEW_CALLS = [
    ['MERIDIAN HOPE', '038W', 'aml', 'AMH', 'APAPA', -44, 'Lome', 6], ['GULF HORIZON', '101E', 'gss', 'GSH', 'TINCAN', -40, 'Abidjan', 5], ['COASTAL CRESCENT', '012S', 'ccl', 'CCL', 'ONNE', -36, 'Douala', 5],
    ['SAHEL BREEZE', '220N', 'sma', 'SMA', 'APAPA', -32, 'Dakar', 6], ['ATLANTIC SPIRIT', '077W', 'aml', 'ATS', 'TINCAN', -28, 'Tema', 6], ['CRESCENT PEARL', '014S', 'ccl', 'CPL', 'ONNE', -24, 'Douala', 5],
    ['MERIDIAN HOPE', '040W', 'aml', 'AMP', 'APAPA', -15, 'Lome', 7], ['GULF HORIZON', '103E', 'gss', 'GSZ', 'TINCAN', -7, 'Abidjan', 6], ['COASTAL CRESCENT', '013S', 'ccl', 'CCR', 'ONNE', -5, 'Douala', 6],
    ['SAHEL BREEZE', '222N', 'sma', 'SMB', 'APAPA', -2.5, 'Dakar', 6], ['CRESCENT PEARL', '015S', 'ccl', 'CPR', 'ONNE', 3, 'Douala', 4], ['ATLANTIC SPIRIT', '079W', 'aml', 'ATP', 'TINCAN', 4, 'Tema', 4],
  ];
  const blPrefix = { aml: 'AMLU', gss: 'GSSU', ccl: 'CCLU', sma: 'SMAU' };
  for (const [vessel, no, carrierKey, prefix, port, etaD, lastPort, nBls] of NEW_CALLS) {
    const eta = nowMs + etaD * DAY; const future = etaD > 0;
    const bls = [];
    for (let i = 0; i < nBls; i++) {
      const [desc, hs, shIdx, pol, origin, kgTeu, usdKg, cons] = CARGO[Math.floor(rand(0, CARGO.length))];
      const size = hs === '8703' || chance(0.45) ? 40 : 20; const n = Math.max(1, Math.round(rand(0.6, size === 40 ? 2.4 : 3.4)));
      const kg = Math.round(kgTeu * (size === 40 ? 1.6 : 1) * n * rand(0.85, 1.05));
      const undervalue = chance(0.08);
      const fob = Math.round(kg * usdKg * rand(0.9, 1.2) * (undervalue ? 0.45 : 1) / 10) * 10;
      const fwd = FWD[port][Math.floor(rand(0, FWD[port].length))];
      const b = { blNo: `${blPrefix[carrierKey]}${no}${String(i + 1).padStart(3, '0')}`, shipper: sh(shIdx), cons: cons[Math.floor(rand(0, cons.length))], fwd, pol, desc, hs, pk: Math.round(kg / (hs === '8703' ? 1500 : rand(15, 40))), kg, n, size, fob, origin,
        target: 'delivered', preArrival: chance(0.35), bank: BANKS[Math.floor(rand(0, BANKS.length))], trans: TRANS[port][Math.floor(rand(0, TRANS[port].length))], dest: DEST[port][Math.floor(rand(0, DEST[port].length))],
        query: chance(0.12), permitReject: chance(0.08), doReject: chance(0.07), decline: chance(0.08), wrongPlate: chance(0.07), slow: chance(0.12), amend: chance(0.06), cargoConfirm: chance(0.3),
        overstay: chance(0.18) ? rand(90, 220) : 0, discrepancy: ['2402', '6403', '8703'].includes(hs) && chance(0.4) };
      if (etaD < -20 && chance(0.25)) b.trans = 'lagoon';
      if (future) b.target = chance(0.5) ? 'manifested' : 'declared', b.preArrival = true;
      else if (chance(0.07)) b.target = ['declared', 'do_unpaid', 'query', 'review', 'permit_pending'][Math.floor(rand(0, 5))];
      if (b.target === 'query') b.query = true;
      if (b.target === 'permit_pending' && !['0402', '1006', '1701', '2402', '3004', '3923', '6403', '7214', '8517', '8703', '8418'].includes(hs)) b.target = 'declared';
      bls.push(b);
    }
    voyagesPlan.push({ vessel, no, carrierKey, prefix, port, berth: null, eta, lastPort, start: eta - rand(4, 6) * DAY, stop: future ? 'not_arrived' : undefined, lateH: !future && chance(0.4) ? rand(2, 30) : 0, source: chance(0.6) ? 'api' : 'form', berthDelay: chance(0.15) ? rand(26, 34) : 0, bls });
  }
  voyagesPlan.forEach((v) => jobs.push({ gen: voyageFlow(v), wake: v.start }));
  for (const k of BANKS) jobs.push({ gen: bankFlow(k), wake: nowMs - 50 * DAY });
  jobs.push({ gen: governance(), wake: nowMs - 52 * DAY });

  while (jobs.length) {
    jobs.sort((a, b) => a.wake - b.wake);
    const job = jobs[0];
    if (job.wake > cutoff) break;
    t = Math.max(t, job.wake);
    const r = job.gen.next();
    if (r.done) jobs.shift(); else job.wake = t + Math.max(0.05, r.value) * HOUR;
  }
  // Clearing agent profiles (licence, specialisms, ports), filed last so earlier references stay stable.
  const PROFILES = {
    'forwarder@demo.pcs': { licenceNo: 'NCS/LIC/0187', licenceExpiry: '2027-06-30', specialisms: ['Food & beverages', 'Electronics', 'Pre-arrival lodgement'], ports: ['APAPA', 'TINCAN'], about: 'Licensed customs agent clearing consumer goods and electronics through Apapa and Tin Can since 2011.' },
    'harbourline@demo.pcs': { licenceNo: 'NCS/LIC/0242', licenceExpiry: '2027-02-28', specialisms: ['Bulk food', 'Reefer cargo'], ports: ['APAPA'], about: 'Food and reefer specialists with an in-house NAFDAC desk.' },
    'mainland@demo.pcs': { licenceNo: 'NCS/LIC/0319', licenceExpiry: '2027-01-31', specialisms: ['Dairy', 'Cold chain'], ports: ['APAPA', 'TINCAN'] },
    'riversgateway@demo.pcs': { licenceNo: 'NCS/LIC/0406', licenceExpiry: '2026-12-31', specialisms: ['Vehicles', 'Oil & gas equipment'], ports: ['ONNE'] },
  };
  for (const [who, prof] of Object.entries(PROFILES)) if (U[who]) { t += 60e3; try { ex('org.profile.update', who, prof); } catch {} }
  return { log: E.log.slice(), users: U, orgs: O, pendingOrgId: pending.orgId, engine: E };
}
