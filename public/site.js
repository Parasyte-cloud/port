// Public website: landing page (first thing a visitor sees), and the separate sign-in and sign-up pages.
// Sign-up is a short wizard: choose the kind of account, prove an e-mail or phone with a one-time code,
// give the organisation's details, then wait for the Port Authority to approve the application.
import { esc, toast, errList } from './ui.js';
import { portArt } from './art.js';
import { ORG_TYPES, PORTS, ACCOUNT_KINDS } from '../core/reference.js';

export const BRAND_TITLE = 'Port Community System';
export const BRAND_OWNER = 'APAPA Technologies Ltd';

const I = {
  mail: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16v12H4z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m4 7 8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  eye: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M11 18h2" stroke="currentColor" stroke-width="1.7"/></svg>',
  user: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  shield: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m8.5 12 2.5 2.5 4.5-5" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  doc: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l4 4v14H6z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M14 3v4h4M9 12h6M9 16h6" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="13" r="3.5" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  flag: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  card: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="6" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3 10h18" stroke="currentColor" stroke-width="1.7"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="9" r="2.5" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  chart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-3" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m16 16 4 4" stroke="currentColor" stroke-width="1.7"/></svg>',
  bell: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M10 20a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.7"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.9"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>',
};
export const icon = (k) => `<span class="ico-svg">${I[k] || ''}</span>`;

// Brand lockup: the platform name leads, the operator sits underneath. The whole lockup is the home button.
export const lockup = (logo, href = '#welcome', tone = '') => `<a class="lockup ${tone}" href="${href}" aria-label="${BRAND_TITLE} by ${BRAND_OWNER}: home">${logo}<span><b>${BRAND_TITLE}</b><small>${BRAND_OWNER}</small></span></a>`;
const poweredBy = (logo) => `<div class="powered"><span class="tiny">Powered by</span><span class="powered-badge">${logo}<span><b>APAPA</b><small>Technologies Ltd</small></span></span></div>`;
const VERSION = 'v2.0.20261209';

let X = null; // host app hooks: { api, cfg(), session(), logo, afterSignIn, render, personas() }
const W = { signup: null }; // sign-up wizard state

export function installSite(host, ACT, FORMS) {
  X = host;
  ACT.pwshow = (d, el) => { const inp = el.closest('.inp')?.querySelector('input'); if (!inp) return; const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; el.setAttribute('aria-pressed', String(show)); el.setAttribute('aria-label', show ? 'Hide password' : 'Show password'); };
  ACT.demotoggle = () => { const b = document.getElementById('demo-box'); if (b) { b.hidden = !b.hidden; document.querySelector('[data-act=demotoggle]')?.setAttribute('aria-expanded', String(!b.hidden)); } };
  ACT.scrollto = ({ to }) => { document.querySelector('.land-nav')?.classList.remove('open'); if (!document.getElementById(to)) { location.hash = 'welcome'; setTimeout(() => document.getElementById(to)?.scrollIntoView({ behavior: 'smooth' }), 60); return; } document.getElementById(to).scrollIntoView({ behavior: 'smooth' }); };
  ACT.presetkind = ({ kind }) => { W.signup = { step: 1, channel: 'email', kind, type: ACCOUNT_KINDS[kind].orgTypes[0] }; location.hash = 'signup'; };
  FORMS.landtrack = (fd) => { X.setTrack(String(fd.get('ref') || '').trim()); location.hash = 'track'; };
  ACT.landnav = () => document.querySelector('.land-nav')?.classList.toggle('open');
  ACT.sukind = ({ kind }) => { W.signup = { ...W.signup, kind, type: ACCOUNT_KINDS[kind].orgTypes[0] }; drawSignup(); };
  ACT.sutype = ({ type }) => { W.signup.type = type; drawSignup(); };
  ACT.sunext = () => { if (!W.signup.kind || !ACCOUNT_KINDS[W.signup.kind].selfService) return; W.signup.step = 2; drawSignup(); };
  ACT.suback = ({ to }) => { W.signup.step = Number(to); drawSignup(); };
  ACT.suchannel = ({ ch }) => { W.signup = { ...W.signup, channel: ch, otp: null, verified: null }; drawSignup(); };
  ACT.suresend = async () => { const s = W.signup; await sendCode(s.channel, s.destinationRaw); };
  ACT.suchange = () => { W.signup = { ...W.signup, otp: null, verified: null }; drawSignup(); };
  FORMS.signin = async (fd) => {
    const out = document.getElementById('signin-out'); if (out) out.hidden = true;
    try { await X.afterSignIn(await X.api.login(String(fd.get('email') || '').trim(), fd.get('password')), true); }
    catch (e) { if (out) { out.textContent = e.message; out.hidden = false; } else throw e; }
  };
  FORMS.suotp = async (fd) => { await sendCode(W.signup.channel, String(fd.get('destination') || '').trim()); };
  FORMS.suverify = async (fd) => {
    const code = [...document.querySelectorAll('.otp-box input')].map((i) => i.value).join('') || String(fd.get('code') || '');
    const v = await X.api.signupVerify(W.signup.otp.otpId, code);
    W.signup = { ...W.signup, verified: v, step: 3 }; drawSignup();
    toast(`${v.channel === 'email' ? 'E-mail' : 'Phone'} verified`);
  };
  FORMS.sudetails = async (fd) => {
    const o = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
    if (o.password !== o.password2) throw new Error('The two passwords do not match');
    if (!o.terms) throw new Error('Please accept the terms of use to continue');
    W.signup.details = { ...o, password: undefined, password2: undefined };
    const s = W.signup;
    const r = await X.api.signup({ ...o, type: s.type, otpId: s.otp.otpId, adminEmail: s.verified.channel === 'email' ? s.verified.destination : o.adminEmail, phone: s.verified.channel === 'sms' ? s.verified.destination : o.phone });
    W.signup = { ...s, step: 4, result: r }; drawSignup();
  };
}

async function sendCode(channel, destination) {
  const r = await X.api.signupOtp(channel, destination);
  W.signup = { ...W.signup, otp: r, destinationRaw: destination, sentAt: Date.now() };
  drawSignup();
  toast(r.sent ? `Code sent to ${r.destination}` : 'Showcase: no message was sent; your code is on screen');
  setTimeout(() => document.querySelector('.otp-box input')?.focus(), 40);
}

// ------------------------------------------------------------------ landing page
export function renderLanding(app) {
  const S = X.session(); const cfg = X.cfg();
  const authed = !!S;
  const cta = authed
    ? `<a class="btn land-primary" href="#home">Open my dashboard ${icon('arrow')}</a>`
    : `<a class="btn land-primary" href="#signup">Create an account ${icon('arrow')}</a><a class="btn land-ghost" href="#signin">Sign in</a>`;
  const kinds = Object.entries(ACCOUNT_KINDS);
  app.innerHTML = `<div class="land">
  <header class="land-top"><div class="land-wrap land-bar">${lockup(X.logo, '#welcome', 'on-dark')}
    <nav class="land-nav" aria-label="Website">
      <a href="#welcome" data-act="scrollto" data-to="platform">Platform</a><a href="#welcome" data-act="scrollto" data-to="how">How it works</a><a href="#welcome" data-act="scrollto" data-to="who">Who it’s for</a><a href="#welcome" data-act="scrollto" data-to="trust">Security</a><a href="#track">Track cargo</a>
      <span class="land-nav-cta">${authed ? `<a class="btn sm land-primary" href="#home">Dashboard</a>` : `<a class="btn sm land-ghost" href="#signin">Sign in</a><a class="btn sm land-primary" href="#signup">Create account</a>`}</span>
    </nav><button class="btn sm land-ghost land-menu" data-act="landnav" aria-label="Menu">☰</button></div></header>

  <section class="land-hero">${portArt({ seed: 11 })}<div class="land-hero-shade"></div>
    <div class="land-wrap land-hero-in">
      <div class="eyebrow on-dark">Nigerian Port Community System · operated by ${BRAND_OWNER}</div>
      <h1>One platform for every port transaction, from manifest to gate-out.</h1>
      <p class="lead">The Port Authority, Customs, agencies, shipping lines, terminals, clearing agents, importers, banks and hauliers work on the same shipment record. Data is captured once, documents are snapped and filed from a phone, approvals run in parallel and every action lands in a tamper-evident audit trail.</p>
      <div class="land-cta">${cta}</div>
      <form class="land-track" data-form="landtrack" role="search"><label class="sr-only" for="f-landref">Track a B/L or container</label>${icon('search')}<input id="f-landref" name="ref" placeholder="Track a B/L or container number, e.g. AMLU046W001"><button class="btn sm land-primary">Track</button></form>
    </div>
    <div class="land-wrap land-stats">
      <div><b>12</b><span>steps, one shared record</span></div><div><b>1</b><span>release order replaces seven approvals</span></div><div><b>10</b><span>kinds of port participant</span></div><div><b>SHA-256</b><span>hash-chained audit of every action</span></div>
    </div>
  </section>

  <section class="land-sec" id="platform"><div class="land-wrap">
    <div class="sec-head"><div class="eyebrow">The platform</div><h2>Every port process, working together</h2><p>Eleven modules share one common data repository, so nobody types the same B/L, consignee or container number twice.</p></div>
    <div class="feat-grid">
      ${feat('doc', 'Single data capture', 'Manifest data pre-fills declarations, permits, invoices and gate passes. Reuse is measured as a KPI.')}
      ${feat('camera', 'Snap, scan and upload', 'Photograph Form M, PAAR, invoices and permits with a phone. Pages are cleaned up, compressed and sealed with a SHA-256 digest.')}
      ${feat('flag', 'Missing items, flagged early', 'Clearing agents and clients see exactly which document or permit is missing on each shipment, before it holds up release.')}
      ${feat('shield', 'Agency permits with direct links', 'Permit requests route to the right agency with an SLA clock, with a direct link to NAFDAC, SON or Port Health when their permit is requested.')}
      ${feat('card', 'Consolidated e-payments', 'One payment covers every invoice for a shipment, reconciled and settled by the bank. Amounts are visible to administrators only.')}
      ${feat('pin', 'Live tracking', 'Every party sees the same live status, and the public tracker answers “where is my cargo?” without a login.')}
      ${feat('chart', 'Port Authority control tower', 'All open Customs queries, every blocked shipment (permit gaps first) and pending tasks by organisation and urgency.')}
      ${feat('search', 'Search by date', 'Filter shipments, notifications, service requests, payments and the audit trail by any date range.')}
      ${feat('bell', 'Notifications that hand over work', 'Event-driven notices by e-mail, SMS and webhook; the next party is told the moment it is their turn.')}
    </div></div></section>

  <section class="land-sec alt" id="how"><div class="land-wrap">
    <div class="sec-head"><div class="eyebrow">How it works</div><h2>Four stages, twelve steps, one record</h2></div>
    <ol class="phases">
      ${phase(1, 'Submit', 'Shipping line files the manifest and B/L. The clearing agent lodges the declaration with Form M and PAAR, re-using the manifest data.', ['Register & sign in', 'File manifest & B/L', 'Reuse common data'])}
      ${phase(2, 'Clear', 'Customs scores risk and reviews documents; agencies decide permits; the terminal positions boxes for examination.', ['Request services & permits', 'Customs & agency processing', 'Terminal operations'])}
      ${phase(3, 'Pay & approve', 'One consolidated payment, then the Port Authority issues a single release order once all seven conditions are met.', ['E-payments', 'Consolidate approvals', 'Cargo release'])}
      ${phase(4, 'Move & close', 'Gate passes are checked against the booked truck; delivery closes the shipment and the KPIs.', ['Gate & cargo movement', 'Notify all parties', 'Close & report'])}
    </ol></div></section>

  <section class="land-sec" id="who"><div class="land-wrap">
    <div class="sec-head"><div class="eyebrow">Who it’s for</div><h2>Three kinds of account</h2><p>The Nigerian Ports Authority is the principal: it approves every organisation and oversees the whole port.</p></div>
    <div class="kind-grid">${kinds.map(([k, v], i) => `<article class="kind-card ${k === 'PRINCIPAL' ? 'principal' : ''}"><span class="kind-n">0${i + 1}</span><h3>${esc(v.label)}</h3><p>${esc(v.blurb)}</p><div class="tiny muted">${v.orgTypes.map((t) => esc(ORG_TYPES[t].label)).join(' · ')}</div>${v.selfService ? (authed ? '' : `<a class="btn sm" href="#signup" data-act="presetkind" data-kind="${k}">Apply as ${esc(v.label.toLowerCase())}</a>`) : '<span class="pill info">Accounts issued by the platform operator</span>'}</article>`).join('')}</div>
    <p class="small muted center">Customs, NAFDAC, SON, Port Health and other government agencies are onboarded directly by the Port Authority.</p>
  </div></section>

  <section class="land-sec dark" id="trust"><div class="land-wrap trust">
    <div><div class="eyebrow on-dark">Security & audit</div><h2>Built to be audited</h2><p>Every action is written to a SHA-256 hash-chained audit trail with the exact before-and-after values, so any tampering shows. Reports carry a content digest and the audit head they were produced from.</p>
      <a class="btn land-ghost" href="${authed ? '#audit' : '#signin'}">See the audit trail ${icon('arrow')}</a></div>
    <ul class="ticks">
      <li>${icon('check')} New accounts prove their e-mail or phone with a one-time code, then wait for Port Authority approval</li>
      <li>${icon('check')} 2-step verification for the Port Authority, Customs and banks</li>
      <li>${icon('check')} Role-based access: each organisation sees only its own shipments</li>
      <li>${icon('check')} Payments and charges visible to administrators only</li>
      <li>${icon('check')} Documents sealed with their SHA-256 digest when filed</li>
      <li>${icon('check')} Disaster-recovery replay rebuilds the identical state from the log</li>
    </ul></div></section>

  <section class="land-sec cta-band"><div class="land-wrap cta-in"><div><h2>Clear cargo with fewer trips and no paper.</h2><p>Apply online in minutes. The Port Authority verifies your CAC and TIN before you go live.</p></div><div class="land-cta">${cta}</div></div></section>

  <footer class="land-foot"><div class="land-wrap foot-in">
    <div>${lockup(X.logo, '#welcome', 'on-dark')}<p class="tiny">A Port Community System for the Nigerian Ports Authority and the port community, built and operated by ${BRAND_OWNER}.</p></div>
    <div class="foot-links"><b>Platform</b><a href="#signin">Sign in</a><a href="#signup">Create account</a><a href="#track">Track cargo</a></div>
    <div class="foot-links"><b>Company</b><span>${BRAND_OWNER}</span><span>Apapa, Lagos</span></div>
    ${poweredBy(X.logo)}
  </div><div class="land-wrap foot-base tiny"><span>© 2026 ${BRAND_OWNER}. All rights reserved.</span><span>${cfg.demoMode ? 'Showcase build: seeded data, simulated payments and messages.' : ''}</span><span class="mono">${VERSION}</span></div></footer>
  </div>`;
}
const feat = (ic, t, d) => `<article class="feat">${icon(ic)}<h3>${t}</h3><p>${d}</p></article>`;
const phase = (n, t, d, steps) => `<li class="phase"><span class="phase-n">0${n}</span><h3>${t}</h3><p>${d}</p><ul>${steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></li>`;

// ------------------------------------------------------------------ auth shell (sign in, sign up, reset…)
export function authFrame(inner, { wide = false } = {}) {
  const cfg = X.cfg();
  return `<div class="auth">${portArt({ seed: 23, className: 'port-art auth-art' })}<div class="auth-shade"></div>
    <header class="auth-top">${lockup(X.logo, '#welcome', 'on-dark')}<a class="btn sm land-ghost" href="#welcome">← Home</a></header>
    <main class="auth-main"><div class="auth-card ${wide ? 'wide' : ''}">${inner}</div></main>
    <footer class="auth-foot">${poweredBy(X.logo)}<span class="tiny">© 2026 ${BRAND_OWNER}</span><span class="tiny"><a href="#welcome">About the platform</a> · <a href="#track">Track cargo</a></span><span class="pill ${cfg.demoMode ? 'act' : 'ok'} tiny">${cfg.demoMode ? 'SHOWCASE' : 'LIVE'}</span></footer></div>`;
}
const inp = (name, label, ic, { type = 'text', value = '', attrs = '', placeholder = '', eye = false, hint = '' } = {}) =>
  `<label class="fld" for="f-${name}"><span>${label}</span><span class="inp">${icon(ic)}<input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${attrs}>${eye ? `<button type="button" class="eye" data-act="pwshow" aria-label="Show password" aria-pressed="false">${I.eye}</button>` : ''}</span>${hint ? `<span class="tiny muted">${hint}</span>` : ''}</label>`;

export function renderSignIn(app) {
  const cfg = X.cfg(); const demo = cfg.demoMode;
  const personas = demo ? X.personas() : [];
  app.innerHTML = authFrame(`
    <div class="card-head"><h1>Welcome back</h1><p>Sign in to your PCS account</p></div>
    <form class="stack" data-form="signin" novalidate>
      <div class="auth-err" id="signin-out" role="alert" hidden></div>
      ${inp('email', 'Email', 'mail', { type: 'email', placeholder: 'you@company.com', attrs: 'required autocomplete="username"' })}
      ${inp('password', 'Password', 'lock', { type: 'password', placeholder: 'Your password', attrs: 'required autocomplete="current-password"', eye: true })}
      <div class="row between tiny"><span class="muted">${VERSION}</span>${X.api.mode === 'server' ? '<a href="#forgot">Forgot password?</a>' : '<span class="muted">Showcase: passwords stay in this browser</span>'}</div>
      <button class="btn auth-btn" type="submit">Sign in</button>
    </form>
    <div class="or"><span>or</span></div>
    ${cfg.inviteOnly ? '<p class="small muted center">New organisation? Accounts are by invitation from the Port Authority.</p>' : '<a class="btn auth-alt" href="#signup">Create an account</a>'}
    <p class="tiny muted center" style="margin:10px 0 0">2-step verification applies to the Port Authority, Customs and banks.</p>
    ${demo ? `<div class="demo-access"><button type="button" class="btn sm ghost" data-act="demotoggle" aria-expanded="false" aria-controls="demo-box">Demo access: sign in as a seeded participant ▾</button>
      <div id="demo-box" hidden><p class="tiny muted">Each role sees only its own work. ${X.api.mode === 'server' ? 'Demo personas are shared by everyone testing this server. ' : ''}Password for all demo users: <span class="mono">${esc(cfg.demoPassword || '')}</span></p>
      <div class="personas">${personas.map((p) => `<button class="persona" data-act="persona" data-email="${esc(p.email)}"><b>${esc(p.role)}: ${esc(p.name)}</b><span>${esc(p.title)}, ${esc(p.org)}</span></button>`).join('')}</div></div></div>` : ''}
  `);
  setTimeout(() => document.getElementById('f-email')?.focus(), 30);
}

// ------------------------------------------------------------------ sign-up wizard
export function renderSignUp(app, preset) {
  if (!W.signup || W.signup.step === 4) W.signup = { step: 1, kind: null, type: null, channel: 'email' };
  if (preset && ACCOUNT_KINDS[preset]?.selfService) W.signup = { ...W.signup, kind: preset, type: ACCOUNT_KINDS[preset].orgTypes[0] };
  W.app = app; drawSignup();
}
function drawSignup() {
  const app = W.app || document.getElementById('app'); const s = W.signup; const cfg = X.cfg();
  if (cfg.inviteOnly) { app.innerHTML = authFrame(`<div class="card-head"><h1>Create an account</h1><p>Accounts on this server are by invitation.</p></div><p class="small">The Port Authority onboards new organisations and each organisation’s administrator invites its own staff.</p><a class="btn auth-alt" href="#signin">Back to sign in</a>`); return; }
  const steps = ['Account type', 'Verify', 'Details', 'Done'];
  const stepper = `<ol class="stepper" aria-label="Sign-up progress">${steps.map((l, i) => `<li class="${s.step > i + 1 ? 'done' : s.step === i + 1 ? 'now' : ''}" ${s.step === i + 1 ? 'aria-current="step"' : ''}><span>${s.step > i + 1 ? '✓' : i + 1}</span>${l}</li>`).join('')}</ol>`;
  let body = '';
  if (s.step === 1) {
    body = `<div class="card-head"><h1>Create your account</h1><p>Choose the kind of account. The Port Authority approves every organisation.</p></div>${stepper}
      <div class="kind-pick" role="radiogroup" aria-label="Account type">${Object.entries(ACCOUNT_KINDS).map(([k, v], i) => `<button type="button" role="radio" aria-checked="${s.kind === k}" class="kind-opt ${s.kind === k ? 'on' : ''}" ${v.selfService ? `data-act="sukind" data-kind="${k}"` : 'disabled aria-disabled="true"'}><span class="kind-n">0${i + 1}</span><b>${esc(v.label)}</b><span>${esc(v.blurb)}</span>${v.selfService ? '' : '<em>Issued by the platform operator; not self-service</em>'}</button>`).join('')}</div>
      ${s.kind === 'CLIENT' ? `<div class="fld"><span>Which best describes your organisation?</span><div class="seg wrap">${ACCOUNT_KINDS.CLIENT.orgTypes.map((t) => `<button type="button" class="${s.type === t ? 'on' : ''}" data-act="sutype" data-type="${t}">${esc(ORG_TYPES[t].label)}</button>`).join('')}</div></div>` : ''}
      <button class="btn auth-btn" data-act="sunext" ${s.kind ? '' : 'disabled'}>Continue</button>
      <p class="small center">Already registered? <a href="#signin">Sign in</a></p>`;
  } else if (s.step === 2) {
    const ch = s.channel || 'email'; const avail = cfg.otp || { email: true, sms: true };
    body = `<div class="card-head"><h1>Verify it’s you</h1><p>We send a 6-digit one-time code to your e-mail or phone.</p></div>${stepper}
      <div class="seg" role="tablist" aria-label="Where to send the code"><button type="button" role="tab" aria-selected="${ch === 'email'}" class="${ch === 'email' ? 'on' : ''}" data-act="suchannel" data-ch="email" ${avail.email ? '' : 'disabled'}>${icon('mail')} E-mail</button><button type="button" role="tab" aria-selected="${ch === 'sms'}" class="${ch === 'sms' ? 'on' : ''}" data-act="suchannel" data-ch="sms" ${avail.sms ? '' : 'disabled'}>${icon('phone')} Phone (SMS)</button></div>
      ${!s.otp ? `<form class="stack" data-form="suotp" novalidate>${ch === 'email' ? inp('destination', 'Work e-mail', 'mail', { type: 'email', value: s.destinationRaw || '', placeholder: 'you@company.com', attrs: 'required autocomplete="email"' }) : inp('destination', 'Mobile number', 'phone', { type: 'tel', value: s.destinationRaw || '', placeholder: '0803 123 4567', attrs: 'required autocomplete="tel" inputmode="tel"', hint: 'Nigerian numbers: 080…, 070…, 090… or +234…' })}
        <button class="btn auth-btn" type="submit">Send code</button></form>`
      : `<form class="stack" data-form="suverify" novalidate><p class="small">Enter the code sent to <b>${esc(s.otp.destination)}</b>. <a href="#signup" data-act="suchange">Change</a></p>
        ${s.otp.demoCode ? `<div class="note small">Showcase: ${cfg.otp?.simulated?.[ch] !== false ? (ch === 'email' ? 'e-mail' : 'SMS') + ' is simulated here, so nothing was sent.' : ''} Your code is <b class="mono">${esc(s.otp.demoCode)}</b>.</div>` : ''}
        <div class="otp-box" data-otp>${[0, 1, 2, 3, 4, 5].map((i) => `<input inputmode="numeric" pattern="[0-9]" maxlength="1" aria-label="Digit ${i + 1}" autocomplete="${i ? 'off' : 'one-time-code'}">`).join('')}</div>
        <button class="btn auth-btn" type="submit">Verify</button>
        <div class="row between tiny"><span class="muted">The code expires in 10 minutes.</span><button type="button" class="linkish" data-act="suresend">Send a new code</button></div></form>`}
      <button class="btn ghost sm" data-act="suback" data-to="1">← Back</button>`;
  } else if (s.step === 3) {
    const v = s.verified; const d = s.details || {}; const t = s.type;
    body = `<div class="card-head"><h1>Organisation details</h1><p>${esc(ORG_TYPES[t].label)} · ${v.channel === 'email' ? 'e-mail' : 'phone'} verified <span class="pill ok">${icon('check')} ${esc(v.destination)}</span></p></div>${stepper}
      <form class="stack" data-form="sudetails" novalidate><div class="grid2">
        ${inp('name', 'Organisation name', 'flag', { value: d.name || '', attrs: 'required autocomplete="organization"' })}
        ${inp('rcNumber', 'CAC registration number', 'doc', { value: d.rcNumber || '', placeholder: 'RC 123456', attrs: 'required' })}
        ${inp('tin', 'Tax identification number (TIN)', 'doc', { value: d.tin || '', placeholder: '12345678-0001', attrs: 'required' })}
        ${t === 'FORWARDER' ? inp('licenceNo', 'Customs licence number', 'shield', { value: d.licenceNo || '', placeholder: 'NCS/LIC/…', hint: 'Shown on your clearing agent profile' }) : ''}
        ${t === 'TERMINAL' ? `<label class="fld" for="f-port"><span>Port</span><span class="inp">${icon('pin')}<select id="f-port" name="port">${Object.entries(PORTS).map(([k, p]) => `<option value="${k}">${esc(p.name)}</option>`).join('')}</select></span></label>` : ''}
        ${inp('address', 'Business address', 'pin', { value: d.address || '', attrs: 'autocomplete="street-address"' })}
        ${inp('adminName', 'Your full name', 'user', { value: d.adminName || '', attrs: 'required autocomplete="name"' })}
        ${inp('adminTitle', 'Your job title', 'user', { value: d.adminTitle || '', placeholder: 'e.g. Clearing Manager' })}
        ${v.channel === 'email' ? inp('adminEmailShown', 'Your e-mail (verified)', 'mail', { value: v.destination, attrs: 'readonly' }) + inp('phone', 'Phone', 'phone', { type: 'tel', value: d.phone || '', placeholder: '0803 123 4567' }) : inp('adminEmail', 'Your work e-mail', 'mail', { type: 'email', value: d.adminEmail || '', attrs: 'required autocomplete="email"' }) + inp('phoneShown', 'Phone (verified)', 'phone', { value: v.destination, attrs: 'readonly' })}
        ${inp('password', 'Password', 'lock', { type: 'password', attrs: 'required minlength="12" autocomplete="new-password"', eye: true, hint: 'At least 12 characters. Three or four unrelated words work well.' })}
        ${inp('password2', 'Confirm password', 'lock', { type: 'password', attrs: 'required autocomplete="new-password"', eye: true })}
      </div>
      <label class="check-line small"><input type="checkbox" name="terms" value="1"> I confirm the details are correct and accept the platform’s terms of use. The Port Authority will check the CAC and TIN before approving.</label>
      <button class="btn auth-btn" type="submit">Submit application</button></form>
      <button class="btn ghost sm" data-act="suback" data-to="2">← Back</button>`;
  } else {
    const r = s.result || {};
    body = `<div class="card-head center"><div class="done-tick">${I.check}</div><h1>Application received</h1><p>${esc(r.message || '')}</p></div>${stepper}
      <dl class="kv small"><dt>Organisation</dt><dd>${esc(s.details?.name || '')}</dd><dt>Account type</dt><dd>${esc(ORG_TYPES[s.type]?.label || '')}</dd><dt>Reference</dt><dd class="mono">${esc(r.orgId || '')}</dd><dt>Status</dt><dd><span class="pill act">Awaiting Port Authority approval</span></dd></dl>
      <div class="row center"><a class="btn auth-alt" href="#welcome">Back to home</a><a class="btn auth-btn" href="#signin">Go to sign in</a></div>`;
  }
  app.innerHTML = authFrame(body, { wide: s.step === 3 });
  wireOtpBoxes();
}

function wireOtpBoxes() {
  const boxes = [...document.querySelectorAll('.otp-box input')]; if (!boxes.length) return;
  boxes.forEach((b, i) => {
    b.addEventListener('input', () => { b.value = b.value.replace(/\D/g, '').slice(-1); if (b.value && boxes[i + 1]) boxes[i + 1].focus(); if (boxes.every((x) => x.value)) b.form.requestSubmit(); });
    b.addEventListener('keydown', (e) => { if (e.key === 'Backspace' && !b.value && boxes[i - 1]) boxes[i - 1].focus(); });
    b.addEventListener('paste', (e) => { const t = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6); if (!t) return; e.preventDefault(); t.split('').forEach((c, j) => { if (boxes[j]) boxes[j].value = c; }); boxes[Math.min(t.length, 5)].focus(); if (t.length === 6) b.form.requestSubmit(); });
  });
}
export { errList };
