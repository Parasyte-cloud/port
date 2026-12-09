// Snap, scan and upload supporting documents.
// - Scan with camera: live viewfinder, capture several pages, each cleaned up (document / greyscale / colour).
// - Snap or upload: take a photo with the phone camera or pick an image or PDF.
// Photos are resized and compressed in the browser; several pages become one PDF. The upload service keeps
// the file and the ledger records its SHA-256 digest, so the audit trail proves exactly what was filed.
import { esc, openModal, closeModal, toast } from './ui.js';
import { DOC_TYPES } from '../core/reference.js';

const MAX_BYTES = 1.2e6;
const MAX_SIDE = 1600;

export function openScanner({ api, blId, blNo, kind = 'FORM_M', kinds, onDone }) {
  const st = { pages: [], mode: 'doc', stream: null, pdf: null, source: 'file' };
  const options = (kinds && kinds.length ? kinds : Object.keys(DOC_TYPES)).map((k) => `<option value="${k}" ${k === kind ? 'selected' : ''}>${esc(DOC_TYPES[k].label)}</option>`).join('');
  const form = openModal({
    title: `File a document for ${blNo}`,
    sub: 'Photograph or scan paper documents, or upload a PDF. Pages are cleaned up and compressed on this device before upload.',
    wide: true, submit: 'File document',
    body: `<div class="form-grid"><label class="f" for="f-dkind">Document<select id="f-dkind" name="kind">${options}</select></label>
      <label class="f" for="f-dname">Name or reference<input id="f-dname" name="name" placeholder="e.g. Form M MF20261234" value="${esc(DOC_TYPES[kind]?.label || '')}"></label></div>
      <div class="seg scan-tabs" role="tablist"><button type="button" role="tab" class="on" data-scantab="cam">📷 Scan with camera</button><button type="button" role="tab" data-scantab="up">⤴ Snap or upload</button></div>
      <div data-scanpane="cam"><div class="scan-view"><video id="scan-video" playsinline muted></video><div class="scan-frame" aria-hidden="true"></div><div class="scan-msg small" id="scan-msg">Starting camera…</div></div>
        <div class="row"><button type="button" class="btn action" id="scan-shot">Capture page</button><label class="small">Clean-up <select id="scan-mode"><option value="doc">Document (black & white)</option><option value="grey">Greyscale</option><option value="colour">Colour</option></select></label></div></div>
      <div data-scanpane="up" hidden><div class="drop"><p class="small" style="margin:0 0 8px">On a phone, <b>Take photo</b> opens the camera. Images become a clean scan; PDFs are filed as they are (under 1.2 MB).</p>
        <div class="row"><label class="btn action">Take photo<input type="file" id="scan-cam" accept="image/*" capture="environment" hidden></label><label class="btn">Choose files<input type="file" id="scan-file" accept="image/jpeg,image/png,image/webp,application/pdf" multiple hidden></label></div></div></div>
      <div class="scan-pages" id="scan-pages" aria-live="polite"></div>`,
    onSubmit: async (fd) => {
      if (!st.pages.length && !st.pdf) throw new Error('Capture at least one page or choose a file');
      const k = fd.get('kind'); const name = String(fd.get('name') || '').trim() || DOC_TYPES[k].label;
      let mime, bytes, pages;
      if (st.pdf) { mime = 'application/pdf'; bytes = st.pdf.bytes; pages = 1; }
      else if (st.pages.length === 1) { mime = 'image/jpeg'; bytes = st.pages[0].bytes; pages = 1; }
      else { mime = 'application/pdf'; bytes = jpegsToPdf(st.pages); pages = st.pages.length; }
      if (bytes.length > MAX_BYTES) throw new Error(`The document is ${(bytes.length / 1e6).toFixed(1)} MB; the limit is 1.2 MB. Capture fewer pages or file them separately.`);
      const r = await api.uploadDoc({ blId, kind: k, name, mime, data: toB64(bytes), pages, source: st.source });
      stop(); toast(`${DOC_TYPES[k].label} filed · SHA-256 ${String(r.digest || '').slice(0, 12)}…`);
      onDone && onDone(r);
    },
  });
  const $ = (sel) => form.querySelector(sel);
  const stop = () => { if (st.stream) { st.stream.getTracks().forEach((t) => t.stop()); st.stream = null; } };
  window.addEventListener('pcs:modalclosed', stop, { once: true });
  $('#f-dkind').addEventListener('change', (e) => { const n = $('#f-dname'); if (!n.value || Object.values(DOC_TYPES).some((t) => t.label === n.value)) n.value = DOC_TYPES[e.target.value].label; });
  form.querySelectorAll('[data-scantab]').forEach((b) => b.addEventListener('click', () => {
    form.querySelectorAll('[data-scantab]').forEach((x) => x.classList.toggle('on', x === b));
    form.querySelectorAll('[data-scanpane]').forEach((p) => (p.hidden = p.dataset.scanpane !== b.dataset.scantab));
    if (b.dataset.scantab === 'cam') startCam(); else stop();
  }));
  $('#scan-mode').addEventListener('change', (e) => (st.mode = e.target.value));
  async function startCam() {
    const msg = $('#scan-msg');
    if (!navigator.mediaDevices?.getUserMedia) { msg.textContent = 'This browser cannot open the camera here. Use “Snap or upload”.'; return; }
    try {
      st.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
      const v = $('#scan-video'); v.srcObject = st.stream; await v.play(); msg.textContent = 'Fit the page inside the frame, then capture.';
    } catch (e) { msg.textContent = 'No camera available or permission refused. Use “Snap or upload” to take a photo or pick a file.'; }
  }
  $('#scan-shot').addEventListener('click', async () => {
    const v = $('#scan-video'); if (!st.stream || !v.videoWidth) { toast('Camera is not ready. Use “Snap or upload” instead.', 'err'); return; }
    const c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight; c.getContext('2d').drawImage(v, 0, 0);
    await addCanvas(c, 'scan');
  });
  const onFiles = async (files, source) => {
    for (const f of files) {
      if (f.type === 'application/pdf') {
        if (st.pages.length) { toast('A PDF is filed on its own. Remove the captured pages first.', 'err'); continue; }
        const bytes = new Uint8Array(await f.arrayBuffer());
        if (bytes.length > MAX_BYTES) { toast(`${f.name} is over 1.2 MB. Save a smaller copy or photograph the pages instead.`, 'err'); continue; }
        st.pdf = { bytes, name: f.name }; st.source = 'file'; const n = $('#f-dname'); if (!n.value || Object.values(DOC_TYPES).some((t) => t.label === n.value)) n.value = f.name.replace(/\.pdf$/i, '');
      } else if (/^image\//.test(f.type)) {
        if (st.pdf) { toast('Remove the PDF before adding photos.', 'err'); continue; }
        const img = await loadImage(f); const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); URL.revokeObjectURL(img.src);
        await addCanvas(c, source);
      } else toast(`${f.name}: use a photo (JPEG, PNG, WebP) or a PDF`, 'err');
    }
    drawPages();
  };
  $('#scan-cam').addEventListener('change', (e) => onFiles([...e.target.files], 'camera'));
  $('#scan-file').addEventListener('change', (e) => onFiles([...e.target.files], 'file'));
  async function addCanvas(src, source) {
    const out = cleanUp(src, st.mode);
    const bytes = await canvasJpeg(out, 0.72);
    st.pages.push({ bytes, w: out.width, h: out.height, url: URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })) });
    st.source = source === 'scan' || st.source === 'scan' ? 'scan' : source; drawPages();
  }
  function drawPages() {
    const box = $('#scan-pages'); if (!box) return;
    if (st.pdf) { box.innerHTML = `<div class="scan-page pdf"><b>PDF</b><span class="tiny">${esc(st.pdf.name)} · ${Math.round(st.pdf.bytes.length / 1024)} KB</span><button type="button" class="btn sm ghost" data-rm="pdf">Remove</button></div>`; }
    else box.innerHTML = st.pages.map((p, i) => `<div class="scan-page"><img src="${p.url}" alt="Page ${i + 1}"><span class="tiny">Page ${i + 1} · ${Math.round(p.bytes.length / 1024)} KB</span><span class="row"><button type="button" class="btn sm ghost" data-rot="${i}" aria-label="Rotate page ${i + 1}">⟳</button><button type="button" class="btn sm ghost" data-rm="${i}" aria-label="Remove page ${i + 1}">✕</button></span></div>`).join('')
      + (st.pages.length ? `<div class="tiny muted">${st.pages.length > 1 ? `${st.pages.length} pages will be filed as one PDF` : 'One page will be filed as a JPEG'} · ${Math.round(st.pages.reduce((x, p) => x + p.bytes.length, 0) / 1024)} KB</div>` : '');
    box.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => { if (b.dataset.rm === 'pdf') st.pdf = null; else st.pages.splice(Number(b.dataset.rm), 1); drawPages(); }));
    box.querySelectorAll('[data-rot]').forEach((b) => b.addEventListener('click', async () => { const i = Number(b.dataset.rot); const img = await loadImage(new Blob([st.pages[i].bytes], { type: 'image/jpeg' })); const c = document.createElement('canvas'); c.width = img.naturalHeight; c.height = img.naturalWidth; const g = c.getContext('2d'); g.translate(c.width, 0); g.rotate(Math.PI / 2); g.drawImage(img, 0, 0); const bytes = await canvasJpeg(c, 0.8); st.pages[i] = { bytes, w: c.width, h: c.height, url: URL.createObjectURL(new Blob([bytes], { type: 'image/jpeg' })) }; drawPages(); }));
  }
  startCam();
  return form;
}

// Resize, then clean up like a flatbed scan: greyscale, stretch contrast, optional adaptive black & white.
function cleanUp(src, mode) {
  const k = Math.min(1, MAX_SIDE / Math.max(src.width, src.height));
  const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, c.width, c.height);
  if (mode === 'colour') return c;
  const im = g.getImageData(0, 0, c.width, c.height); const d = im.data; const n = c.width * c.height;
  const lum = new Uint8ClampedArray(n); let lo = 255, hi = 0;
  for (let i = 0; i < n; i++) { const y = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]; lum[i] = y; }
  const hist = new Uint32Array(256); lum.forEach((y) => hist[y]++);
  let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.02) { lo = v; break; } }
  acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * 0.02) { hi = v; break; } }
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < n; i++) { let y = ((lum[i] - lo) * 255) / span; if (mode === 'doc') y = y > 150 ? 255 : y < 90 ? 0 : (y - 90) * 4.25; y = Math.max(0, Math.min(255, y)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = y; }
  g.putImageData(im, 0, 0); return c;
}
const canvasJpeg = (c, q) => new Promise((res) => c.toBlob(async (b) => res(new Uint8Array(await b.arrayBuffer())), 'image/jpeg', q));
const loadImage = (blob) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('That image could not be read')); i.src = URL.createObjectURL(blob); });
function toB64(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); }

// Minimal PDF 1.4 writer: one JPEG per A4-width page (DCTDecode, no re-encoding).
export function jpegsToPdf(pages) {
  const enc = new TextEncoder(); const parts = []; const offsets = []; let len = 0;
  const push = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  const obj = (n, body) => { offsets[n] = len; push(`${n} 0 obj\n`); body(); push('\nendobj\n'); };
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const N = pages.length; const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => push(`<< /Type /Pages /Kids [${kids}] /Count ${N} >>`));
  pages.forEach((p, i) => {
    const pn = 3 + i * 3, cn = pn + 1, im = pn + 2; const W = 595; const H = Math.round((p.h / p.w) * W);
    obj(pn, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im${i} ${im} 0 R >> >> /Contents ${cn} 0 R >>`));
    const content = `q ${W} 0 0 ${H} 0 0 cm /Im${i} Do Q`;
    obj(cn, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
    obj(im, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.bytes.length} >>\nstream\n`); push(p.bytes); push('\nendstream'); });
  });
  const xref = len; const count = 3 + N * 3;
  push(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) push(`${String(offsets[n]).padStart(10, '0')} 00000 n \n`);
  push(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  const out = new Uint8Array(len); let o = 0; for (const b of parts) { out.set(b, o); o += b.length; } return out;
}
export { closeModal };
