// Aesthetic Edge Marketing: forms and small behaviours. Scroll motion lives in motion.js.

// Placeholders: replace with the real endpoints when they exist.
const DEMO_WEBHOOK = '[DEMO WEBHOOK]';
const LEAD_WEBHOOK = '[LEAD WEBHOOK]';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const usDigits = (v) => v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

let lenis = null;
// hPos (set by motion.js) gives the scroll position of a panel inside the sideways scene
const goTo = (el) => {
  const y = window.hPos ? window.hPos(el) : null;
  if (lenis) lenis.scrollTo(y ?? el, { offset: y == null ? -90 : 0 });
  else window.scrollTo({ top: y ?? el.getBoundingClientRect().top + scrollY - 90, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
};

// ---------- Forms ----------
async function send(url, placeholderMsg, data, statusEl, form, okMsg) {
  if (url.startsWith('[')) { statusEl.textContent = placeholderMsg; return; }
  const btn = $('button', form);
  btn.disabled = true;
  statusEl.textContent = 'Sending…';
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    if (!res.ok) throw new Error(res.status);
    statusEl.textContent = okMsg;
    form.reset();
  } catch {
    statusEl.textContent = 'That did not go through. Try again in a moment.';
  } finally {
    btn.disabled = false;
  }
}

// Hero ZIP: check it, hand it to the booking form
const zipForm = $('#zip-form');
const zipStatus = $('#zip-status');
zipForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const zip = zipForm.zip.value.trim();
  if (!/^\d{5}$/.test(zip)) { zipStatus.textContent = 'Enter a 5-digit ZIP code.'; zipForm.zip.focus(); return; }
  zipStatus.textContent = '';
  const city = $('#city');
  $('[name="zip"]', city).value = zip;
  goTo(city);
  $('[name="clinic"]', city).focus({ preventScroll: true });
});

// Live demo
const demoForm = $('#demo-form');
const demoStatus = $('#demo-status');
demoForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = demoForm.elements;
  const digits = usDigits(f.mobile.value);
  let error = '';
  if (!f.first_name.value.trim()) error = 'Add your first name.';
  else if (digits.length !== 10) error = 'Enter a 10-digit US mobile number.';
  else if (!f.treatment.value) error = 'Choose a treatment.';
  else if (!f.consent.checked) error = 'Tick the box to agree to the demo call.';
  if (error) { demoStatus.textContent = error; return; }
  send(DEMO_WEBHOOK, 'Demo line is not connected yet: [DEMO WEBHOOK]',
    { first_name: f.first_name.value.trim(), mobile: '+1' + digits, treatment: f.treatment.value, consent: true },
    demoStatus, demoForm, 'Keep your phone close. We are calling you now.');
});

// Final form
const leadForm = $('#lead-form');
const leadStatus = $('#lead-status');
leadForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const f = leadForm.elements;
  const digits = usDigits(f.mobile.value);
  const need = [['clinic', 'Add your clinic name.'], ['city', 'Add your city.'], ['state', 'Choose a state.'], ['treatment', 'Choose a treatment.'], ['revenue', 'Choose a revenue range.'], ['bottleneck', 'Choose your biggest bottleneck.'], ['name', 'Add your name.']];
  let error = '';
  let bad = null;
  for (const [name, msg] of need) if (!f[name].value.trim()) { error = msg; bad = f[name]; break; }
  if (!error && !/^\d{5}$/.test(f.zip.value.trim())) { error = 'Enter a 5-digit ZIP code.'; bad = f.zip; }
  if (!error && !/^\S+@\S+\.\S+$/.test(f.email.value.trim())) { error = 'Enter a valid email.'; bad = f.email; }
  if (!error && digits.length !== 10) { error = 'Enter a 10-digit US mobile number.'; bad = f.mobile; }
  if (!error && !f.consent.checked) { error = 'Tick the box to agree to calls and texts.'; bad = f.consent; }
  if (error) { leadStatus.textContent = error; bad.focus(); return; }
  const data = Object.fromEntries(new FormData(leadForm));
  data.mobile = '+1' + digits;
  data.consent = true;
  send(LEAD_WEBHOOK, 'Your area is being checked. Form not connected yet: [LEAD WEBHOOK]. Calendar: [BOOKING LINK]',
    data, leadStatus, leadForm, 'Your area is being checked. Pick a time: [BOOKING LINK]');
});

// ---------- Small things that need no library ----------
// Treatments: the row in the middle of the screen fills with glow (hover does it too)
const rowIO = new IntersectionObserver((es) => es.forEach((e) => e.target.classList.toggle('is-on', e.isIntersecting)), { rootMargin: '-45% 0px -45% 0px' });
$$('.rows li').forEach((li) => rowIO.observe(li));

// Nav status sticker follows the lead through the page
const navStatus = $('#nav-status');
const statusIO = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) navStatus.textContent = e.target.dataset.status; }), { rootMargin: '-50% 0px -50% 0px' });
$$('[data-status]').forEach((s) => statusIO.observe(s));
