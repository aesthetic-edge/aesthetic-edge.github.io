// Aesthetic Edge Marketing. No libraries.

// Placeholder: replace with the real endpoint when it exists.
const DEMO_WEBHOOK = '[DEMO WEBHOOK]';

// 1. Reveal on scroll
const io = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    e.target.classList.add('is-in');
    io.unobserve(e.target);
  }
}, { rootMargin: '0px 0px -8% 0px' });
document.querySelectorAll('[data-rise]').forEach((el) => io.observe(el));

// 2. Hero ZIP: check, then hand the ZIP to the booking form (section 18)
const zipForm = document.getElementById('zip-form');
const zipStatus = document.getElementById('zip-status');
zipForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const zip = zipForm.zip.value.trim();
  if (!/^\d{5}$/.test(zip)) {
    zipStatus.textContent = 'Enter a 5-digit ZIP code.';
    zipForm.zip.focus();
    return;
  }
  const target = document.getElementById('city');
  if (!target) {
    // shortcut: the booking form is not built yet, show the placeholder instead of going nowhere
    zipStatus.textContent = 'Booking form comes next: [BOOKING LINK]';
    return;
  }
  zipStatus.textContent = '';
  const field = target.querySelector('[name="zip"]');
  if (field) field.value = zip;
  target.scrollIntoView();
});

// 3. Live demo form
const demoForm = document.getElementById('demo-form');
const demoStatus = document.getElementById('demo-status');
demoForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = demoForm.elements;
  const digits = f.mobile.value.replace(/\D/g, '').replace(/^1(?=\d{10}$)/, '');
  let error = '';
  if (!f.first_name.value.trim()) error = 'Add your first name.';
  else if (digits.length !== 10) error = 'Enter a 10-digit US mobile number.';
  else if (!f.treatment.value) error = 'Choose a treatment.';
  else if (!f.consent.checked) error = 'Tick the box to agree to the demo call.';
  if (error) { demoStatus.textContent = error; return; }

  if (DEMO_WEBHOOK.startsWith('[')) {
    demoStatus.textContent = 'Demo line is not connected yet: [DEMO WEBHOOK]';
    return;
  }
  const btn = demoForm.querySelector('button');
  btn.disabled = true;
  demoStatus.textContent = 'Sending…';
  try {
    const res = await fetch(DEMO_WEBHOOK, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        first_name: f.first_name.value.trim(),
        mobile: '+1' + digits,
        treatment: f.treatment.value,
        consent: true,
      }),
    });
    if (!res.ok) throw new Error(res.status);
    demoStatus.textContent = 'Keep your phone close. We are calling you now.';
    demoForm.reset();
  } catch {
    demoStatus.textContent = 'That did not go through. Try again in a moment.';
  } finally {
    btn.disabled = false;
  }
});
