// Aesthetic Edge Marketing: forms, fade-in on scroll, nav shadow. No libraries.

// Endpoints: empty until the real ones exist. While empty, nothing is sent.
const DEMO_WEBHOOK = ''; // TODO: demo webhook
const LEAD_WEBHOOK = ''; // TODO: lead webhook

const $ = (s, el = document) => el.querySelector(s);
const usDigits = (v) => v.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');

// ---------- Motion ----------
const fades = document.querySelectorAll('[data-fade], [data-stagger]');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }), { threshold: 0.15, rootMargin: '0px 0px -5% 0px' });
  // a block several screens tall can never be 15% visible: show it at once
  fades.forEach((el) => (el.offsetHeight > innerHeight * 3 ? el.classList.add('is-in') : io.observe(el)));
} else fades.forEach((el) => el.classList.add('is-in'));

const nav = $('#nav');
addEventListener('scroll', () => nav.classList.toggle('is-stuck', scrollY > 10), { passive: true });

// ---------- Forms (index page only) ----------
async function send(url, data, statusEl, form, okMsg) {
  if (!url) { statusEl.textContent = okMsg; form.reset(); return; }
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

// Hero ZIP: check it, hand it to the final form
const zipForm = $('#zip-form');
const leadForm = $('#lead-form');
zipForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const zipStatus = $('#zip-status');
  const zip = zipForm.zip.value.trim();
  if (!/^\d{5}$/.test(zip)) { zipStatus.textContent = 'Enter a 5-digit ZIP code.'; zipForm.zip.focus(); return; }
  zipStatus.textContent = '';
  leadForm.zip.value = zip;
  $('#cta').scrollIntoView();
  leadForm.clinic.focus({ preventScroll: true });
});

// Live demo
const demoForm = $('#demo-form');
demoForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const demoStatus = $('#demo-status');
  const f = demoForm.elements;
  const digits = usDigits(f.mobile.value);
  let error = '';
  if (!f.first_name.value.trim()) error = 'Add your first name.';
  else if (digits.length !== 10) error = 'Enter a 10-digit US mobile number.';
  else if (!f.treatment.value) error = 'Choose a treatment.';
  else if (!f.consent.checked) error = 'Tick the box to agree to the demo call.';
  if (error) { demoStatus.textContent = error; return; }
  send(DEMO_WEBHOOK, { first_name: f.first_name.value.trim(), mobile: '+1' + digits, treatment: f.treatment.value, consent: true },
    demoStatus, demoForm, 'Keep your phone close. We’re calling you now.');
});

// Final form: checks run in the order of the fields
leadForm?.addEventListener('submit', (e) => {
  e.preventDefault();
  const leadStatus = $('#lead-status');
  const f = leadForm.elements;
  const digits = usDigits(f.mobile.value);
  const filled = (v) => v.trim() !== '';
  const checks = [
    ['clinic', filled, 'Add your clinic name.'],
    ['city', filled, 'Add your city.'],
    ['zip', (v) => /^\d{5}$/.test(v.trim()), 'Enter a 5-digit ZIP code.'],
    ['state', filled, 'Choose a state.'],
    ['treatment', filled, 'Choose a treatment.'],
    ['revenue', filled, 'Choose a revenue range.'],
    ['bottleneck', filled, 'Choose your biggest challenge.'],
    ['name', filled, 'Add your name.'],
    ['email', (v) => /^\S+@\S+\.\S+$/.test(v.trim()), 'Enter a valid email.'],
    ['mobile', () => digits.length === 10, 'Enter a 10-digit US mobile number.'],
  ];
  const bad = checks.find(([name, ok]) => !ok(f[name].value));
  if (bad) { leadStatus.textContent = bad[2]; f[bad[0]].focus(); return; }
  const data = Object.fromEntries(new FormData(leadForm));
  data.mobile = '+1' + digits;
  data.consent = true; // given by submitting: see the text above the button
  // TODO: booking link (open the calendar after this message)
  send(LEAD_WEBHOOK, data, leadStatus, leadForm, 'Thanks. We’re checking your area.');
});
