import { FormEvent, ReactNode, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown, ArrowRight, CalendarDays, Check, ChevronDown, ChevronLeft,
  ChevronRight, Clock3, Crown, Instagram, MapPin, Menu, Scissors, ShieldCheck,
  Sparkles, Star, UserRound, UsersRound, Wallet, MessageCircle, Receipt, X,
} from 'lucide-react';
import { saveTimeOff, timeOffDates } from './lib/timeOff';
import { formatDate } from './lib/dates';
import { smsReminderHref } from './lib/reminders';
import { fallbackServices, hasBackend, money, Service, supabase } from './lib/api';
import { hoursFor, specialDayNote, specialDays, upcomingSpecialDays } from './lib/holidays';
import { Holly, Lights, SantaHat, Snow, SnowDrift, Tree, XMAS } from './christmas';
import './christmas.css';

type Screen = 'home' | 'booking' | 'owner';
type Hours = Record<string, { open: string | null; close: string | null }>;
type Booking = {
  id: string; customer_name: string; phone: string; appointment_date: string;
  start_time: string; end_time: string; amount: number; status: string;
  source: string; is_paid: boolean; notes: string; service_id: string; whatsapp_opt_in: boolean;
  services?: { name: string };
};
type Review = { id: string; customer_name: string; rating: number; body: string; is_published: boolean; created_at: string };
type Slot = { start: string; end: string; label: string };

const initialHours: Hours = {
  '0': { open: null, close: null }, '1': { open: null, close: null },
  '2': { open: null, close: null }, '3': { open: null, close: null },
  '4': { open: '09:00', close: '17:00' }, '5': { open: '09:00', close: '17:00' },
  '6': { open: '09:00', close: '15:00' },
};
const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const shopAddress = '24 Argyle Parade, Heywood, OL10 3RY';
const shopMapUrl = 'https://maps.google.com/?q=24+Argyle+Parade,+Heywood,+OL10+3RY';
const photos = [
  ['Soft taper finish', '/images/portfolio/tyler-cut-01.webp'],
  ['Detail line fade', '/images/portfolio/tyler-cut-02.webp'],
  ['Clean silver taper', '/images/portfolio/tyler-cut-03.webp'],
  ['Curved line design', '/images/portfolio/tyler-cut-04.webp'],
  ['Skin fade and beard', '/images/portfolio/tyler-cut-05.webp'],
];

function addMinutes(time: string, minutes: number) {
  const [h, m] = time.split(':').map(Number);
  const total = h * 60 + m + minutes;
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
function timeLabel(time: string) {
  return new Date(`2000-01-01T${time}`).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
}
function TimeSelect({ value, onChange, ariaLabel }: { value: string; onChange: (value: string) => void; ariaLabel: string }) {
  const options = Array.from({ length: 96 }, (_, i) => `${String(Math.floor(i * 15 / 60)).padStart(2, '0')}:${String(i * 15 % 60).padStart(2, '0')}`);
  const current = value.slice(0, 5);
  if (current && !options.includes(current)) options.push(current);
  options.sort();
  return <select aria-label={ariaLabel} value={current} onChange={e => onChange(e.target.value)}>{options.map(time => <option value={time} key={time}>{timeLabel(time)}</option>)}</select>;
}
function DatePicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const selected = value ? new Date(`${value}T12:00:00`) : new Date();
  const [month, setMonth] = useState(new Date(selected.getFullYear(), selected.getMonth(), 1));
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (value) setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
  }, [value]);
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const gridStart = new Date(first);
  gridStart.setDate(first.getDate() - ((first.getDay() + 6) % 7));
  const days = Array.from({ length: 42 }, (_, i) => {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + i);
    return date;
  });
  return <div className="custom-date-picker">
    <button type="button" className="date-picker-trigger" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(!open)}>
      <CalendarDays size={17} /> {value ? selected.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }) : 'Choose a date'} <ChevronDown size={16} />
    </button>
    {open && <div className="date-picker-popover" role="dialog" aria-label="Choose appointment date">
      <div className="date-picker-head"><button type="button" aria-label="Previous month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={18} /></button><strong>{month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong><button type="button" aria-label="Next month" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={18} /></button></div>
      <div className="date-picker-grid date-picker-weekdays">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(day => <span key={day}>{day}</span>)}</div>
      <div className="date-picker-grid">{days.map(day => {
        const dateValue = localDateValue(day);
        const sameMonth = day.getMonth() === month.getMonth();
        return <button type="button" key={dateValue} className={`date-picker-day ${sameMonth ? '' : 'outside-month'} ${dateValue === value ? 'selected' : ''}`} aria-pressed={dateValue === value} onClick={() => { onChange(dateValue); setOpen(false); }}>{day.getDate()}</button>;
      })}</div>
    </div>}
  </div>;
}
function whatsappNumber(value: string) {
  const compact = value.replace(/[\s().-]/g, '');
  if (/^07\d{9}$/.test(compact)) return '44' + compact.slice(1);
  if (/^\+447\d{9}$/.test(compact)) return compact.slice(1);
  if (/^00447\d{9}$/.test(compact)) return compact.slice(2);
  if (/^447\d{9}$/.test(compact)) return compact;
  return null;
}
function localDateValue(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function localToday() { return localDateValue(new Date()); }
function nextOpenDate() {
  const now = new Date();
  for (let offset = 0; offset < 7; offset++) {
    const day = (now.getDay() + offset) % 7;
    if (![4, 5, 6].includes(day)) continue;
    if (offset === 0) {
      const closeMinute = day === 6 ? 15 * 60 : 17 * 60;
      if (now.getHours() * 60 + now.getMinutes() >= closeMinute) continue;
    }
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12);
    return localDateValue(candidate);
  }
  return localToday();
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(location.hash.replace('#', '') === 'owner' ? 'owner' : location.hash.replace('#', '') === 'booking' ? 'booking' : 'home');
  const [menuOpen, setMenuOpen] = useState(false);
  const [services, setServices] = useState<Service[]>(fallbackServices);
  const [reviews, setReviews] = useState<any[]>([]);

  useEffect(() => {
    const onHash = () => {
      const next = location.hash.replace('#', '');
      setScreen(next === 'owner' || next === 'booking' ? next : 'home');
      setMenuOpen(false);
      if (!next || next === 'home') window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHash);
    if (supabase) {
      supabase.from('services').select('id,name,price,duration_minutes,description,is_active').eq('is_active', true).order('sort_order').then(({ data }) => { if (data?.length) setServices(data as Service[]); });
      supabase.from('reviews').public().select('id,customer_name,rating,body,created_at').eq('is_published', true).order('created_at', { ascending: false }).limit(3).then(({ data }) => { if (data) setReviews(data); });
    }
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const xmas = XMAS && screen !== 'owner';
  useEffect(() => { document.body.classList.toggle('xmas', xmas); }, [xmas]);

  const go = (where: Screen) => { location.hash = where === 'home' ? '' : where; setScreen(where); setMenuOpen(false); };
  return <>
    <header className="topbar">
      <a className="brand" href="#home" onClick={() => go('home')} aria-label="Tyler the Barber home">
        <span className="brand-crown"><Crown size={28} strokeWidth={1.3} />{xmas && <SantaHat />}</span>
        <span className="brand-script">Tyler the Barber</span>
        <span className="brand-sub">BARBERING</span>
      </a>
      <button className="mobile-menu" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle menu">{menuOpen ? <X /> : <Menu />}</button>
      <nav className={menuOpen ? 'nav nav-open' : 'nav'}>
        <a href="#home" onClick={() => go('home')}>Home</a>
        <a href="#services" onClick={() => { go('home'); document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' }); }}>Services</a>
        <a href="#gallery" onClick={() => { go('home'); document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' }); }}>Gallery</a>
        <a href="#reviews" onClick={() => { go('home'); document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' }); }}>Reviews</a>
        <a href="#about" onClick={() => { go('home'); document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' }); }}>About</a>
        <a href="#contact" onClick={() => { go('home'); document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' }); }}>Contact</a>
      </nav>
      <button className="button button-gold header-book" onClick={() => go('booking')}><CalendarDays size={17} /> Book appointment</button>
      {xmas && <Lights />}
    </header>
    {xmas && <Snow />}

    {screen === 'home' && <Home services={services} reviews={reviews} onBook={() => go('booking')} />}
    {screen === 'booking' && <BookingPage services={services} onBack={() => go('home')} />}
    {screen === 'owner' && <OwnerPage services={services} />}
  </>;
}

function Home({ services, reviews, onBook }: { services: Service[]; reviews: any[]; onBook: () => void }) {
  return <main>
    <section className="hero">
      <div className="hero-photo" />
      <div className="hero-content">
        <p className="eyebrow">{XMAS ? 'Christmas cuts · Book early' : 'Precision cuts · Personal service'}</p>
        <h1>LOOK SHARP.<br /><em>FEEL GREAT.</em></h1>
        <p className="hero-copy">{XMAS ? 'Look your best for the big day. Christmas slots go fast, so get booked in.' : 'Fresh cuts. Clean fades. A proper barber experience.'}</p>
        <button className="button button-gold hero-button" onClick={onBook}>Book your appointment <ChevronRight size={21} /></button>
        <div className="hero-tags"><span>Haircuts</span><b>·</b><span>Fades</span><b>·</b><span>Beard trims</span><b>·</b><span>Kids cuts</span></div>
      </div>
      <div className="hero-emblem"><Crown size={68} strokeWidth={1.2} />{XMAS && <SantaHat className="xmas-hat-big" />}</div>
      {XMAS && <Tree />}
      {XMAS && <SnowDrift />}
      <a className="scroll-hint" href="#services" aria-label="Scroll to services"><ArrowDown size={18} /></a>
    </section>

    <section className="services-strip section-dark" id="services">
      <SectionTitle>Our services</SectionTitle>
      <div className="service-grid">
        {services.map((s, i) => {
          const Icon = [Scissors, Sparkles, UserRound, UsersRound][i % 4];
          return <article className="service-item" key={s.id}><Icon size={37} strokeWidth={1.45} /><h3>{s.name}</h3><p>{money(s.price)}</p></article>;
        })}
      </div>
    </section>

    <section className="gallery-section" id="gallery">
      <SectionTitle>Fresh work</SectionTitle>
      <p className="section-intro">A few looks, finished with care.</p>
      <div className="gallery-grid">{photos.map(([name, src], i) => <figure className={`gallery-card gallery-${i + 1}`} key={name}><img src={src} alt={`${name} barber haircut`} loading="lazy" /><figcaption>{name}</figcaption></figure>)}</div>
    </section>

    <section className="price-section section-dark" id="price-list">
      <SectionTitle>Price list</SectionTitle>
      <p className="section-intro">Straightforward prices. No surprises.</p>
      <div className="price-list">{services.map(s => <div className="price-row" key={s.id}><span>{s.name}</span><i /><strong>{money(s.price)}</strong></div>)}</div>
      <button className="button button-outline" onClick={onBook}>Choose a service <ArrowRight size={17} /></button>
    </section>

    <section className="about-section" id="about">
      <div className="about-image" role="img" aria-label="Barber chair in a modern barbershop" />
      <div className="about-copy"><p className="eyebrow">The barber behind the chair</p><h2>Good cuts.<br /><em>Good energy.</em></h2><p>Every appointment is about more than a quick trim. Take a seat, tell me what you're after, and leave feeling like yourself at your best.</p><p>From kids' first cuts to a fresh fade and beard tidy, you’re always welcome.</p><button className="text-button" onClick={onBook}>Come in for a cut <ArrowRight size={18} /></button></div>
    </section>

    <section className="reviews-section section-dark" id="reviews">
      <SectionTitle>What clients say</SectionTitle>
    {reviews.length ? <div className="review-grid">{reviews.map(r => <article className="review-card" key={r.id}><div className="stars">{'★'.repeat(r.rating || 5)}</div><p>“{r.body}”</p><span>— {r.customer_name}</span></article>)}</div> : <div className="review-empty"><div className="stars">★★★★★</div><h3>Your next great cut starts here.</h3><p>Book in, enjoy the chair, and share your review after your visit.</p><button className="text-button" onClick={onBook}>Book your first visit <ArrowRight size={17} /></button></div>}
    <ReviewForm />
    </section>

    <HolidayHours hours={initialHours} home />
    <section className="appointment-banner">
      <div className="banner-crown"><Crown size={62} strokeWidth={1.25} /></div>
      <div className="banner-copy">{XMAS ? <><h2>BOOK YOUR <em>CHRISTMAS</em> CUT</h2><p>Get sharp for the festive season.</p></> : <><h2>BOOK YOUR APPOINTMENT <em>TODAY</em></h2><p>Step up your style.</p></>}</div>
      <button className="button button-gold" onClick={onBook}><CalendarDays size={17} /> Book now</button>
    </section>

    <footer id="contact" className="footer">
      {XMAS && <SnowDrift />}
      <div className="footer-social"><a href="https://www.instagram.com/tylerthebarber26/" target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={21} /></a><a href="https://www.tiktok.com/@tyfades" target="_blank" rel="noreferrer" aria-label="TikTok">♪</a></div>
      <p>Tyler the Barber · Fresh cuts. Sharp style.<br /><a href={shopMapUrl} target="_blank" rel="noreferrer">{shopAddress}</a><br />Open Thursday, Friday and Saturday</p>
      <div className="footer-links"><a href="https://www.instagram.com/tylerthebarber26/" target="_blank" rel="noreferrer">Instagram</a><a href="https://www.tiktok.com/@tyfades" target="_blank" rel="noreferrer">TikTok</a><a href="#owner">Owner login</a></div>
      <span className="copyright">© {new Date().getFullYear()} Tyler the Barber</span>
    </footer>
  </main>;
}

function ReviewForm() {
  const [name, setName] = useState(''); const [body, setBody] = useState(''); const [rating, setRating] = useState(5); const [message, setMessage] = useState('');
  async function submit(e: FormEvent) {
    e.preventDefault(); setMessage('');
    if (!supabase) { setMessage('Reviews will be available once the site is connected.'); return; }
    const { error } = await supabase.from('reviews').public().insert({ customer_name: name.trim(), rating, body: body.trim(), is_published: false });
    setMessage(error ? 'Could not send that review just now.' : 'Thanks — your review has been sent to Tyler for approval.');
    if (!error) { setName(''); setBody(''); setRating(5); }
  }
  return <details className="leave-review"><summary>Leave a review</summary><form onSubmit={submit} className="review-form"><label className="field-label">Your name<input required value={name} onChange={e => setName(e.target.value)} placeholder="First name" /></label><label className="field-label">Your rating<select value={rating} onChange={e => setRating(Number(e.target.value))}>{[5,4,3,2,1].map(n => <option key={n} value={n}>{n} star{n === 1 ? '' : 's'}</option>)}</select></label><label className="field-label">Your review<textarea required minLength={8} maxLength={800} rows={3} value={body} onChange={e => setBody(e.target.value)} placeholder="How was your visit?" /></label><button className="button button-outline">Send review <ArrowRight size={15} /></button>{message && <p className="review-message">{message}</p>}</form></details>;
}

function HolidayHours({ hours, home = false }: { hours: Hours; home?: boolean }) {
  const days = upcomingSpecialDays(localToday());
  if (!days.length) return null;
  return <section className={home ? 'holiday-hours holiday-hours-home section-dark' : 'holiday-hours'} aria-labelledby="holiday-hours-title">
    <div className="holiday-hours-in">
      <p className="eyebrow">Plan ahead</p>
      <h2 id="holiday-hours-title">Christmas &amp; New Year <em>hours</em></h2>
      <ul>{days.map(d => {
        const normal = hours[String(new Date(`${d.date}T12:00:00`).getDay())];
        return <li key={d.date} className={d.closed ? 'is-closed' : ''}><span><strong>{d.label}</strong><small>{formatDate(d.date)}</small></span><b>{specialDayNote(d, normal?.open)}</b></li>;
      })}</ul>
    </div>
  </section>;
}

function SectionTitle({ children }: { children: string }) { return <div className="section-title"><span /><h2>{XMAS && <Holly />}{children}</h2><span /></div>; }

function BookingPage({ services, onBack }: { services: Service[]; onBack: () => void }) {
  const [serviceId, setServiceId] = useState(services[0]?.id || '');
  const [date, setDate] = useState(nextOpenDate());
  const [busy, setBusy] = useState<{ start_time: string; end_time: string }[]>([]);
  const [hours, setHours] = useState<Hours>(initialHours);
  const [reviewRows, setReviewRows] = useState<any[]>([]);
  const [selected, setSelected] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState(false);
  const [success, setSuccess] = useState(false);
  const [whatsappConsent, setWhatsappConsent] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '' });
  const service = services.find(s => s.id === serviceId) || services[0];

  useEffect(() => {
    if (!services.some(s => s.id === serviceId)) setServiceId(services[0]?.id || '');
  }, [services, serviceId]);

  useEffect(() => {
    let active = true;
    setSelected(''); setMessage('');
    setAvailabilityLoading(true); setAvailabilityError(false); setBusy([]);
    if (!supabase || !date) { setAvailabilityLoading(false); return; }
    Promise.all([
      supabase.from('barber_settings').public().select('opening_hours').eq('id', true).single(),
      supabase.rpc('get_busy_slots', { p_day: date }),
    ]).then(([settings, slots]) => {
      if (!active) return;
      if (settings.error || slots.error) {
        setAvailabilityLoading(false); setAvailabilityError(true);
        setMessage('Could not load available times. Please choose the date again or try later.');
        return;
      }
      if (settings.data?.opening_hours) setHours(settings.data.opening_hours as Hours);
      setBusy(slots.data || []);
      setAvailabilityLoading(false);
    });
    return () => { active = false; };
  }, [date]);

  const available = useMemo(() => {
    if (!service || availabilityLoading || availabilityError) return [];
    const day = new Date(`${date}T12:00:00`).getDay();
    const hoursToday = hoursFor(date, hours[String(day)]);
    if (!hoursToday?.open || !hoursToday.close) return [];
    const startLimit = Number(hoursToday.open.slice(0, 2)) * 60 + Number(hoursToday.open.slice(3));
    const closeLimit = Number(hoursToday.close.slice(0, 2)) * 60 + Number(hoursToday.close.slice(3));
    const out: Slot[] = [];
    for (let m = startLimit; m + service.duration_minutes <= closeLimit; m += service.duration_minutes) {
      const start = `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      const end = addMinutes(start, service.duration_minutes);
      if (busy.some(slot => start < slot.end_time.slice(0, 5) && end > slot.start_time.slice(0, 5))) continue;
      if (date === localToday() && start <= new Date().toTimeString().slice(0, 5)) continue;
      out.push({ start, end, label: timeLabel(start) });
    }
    return out;
  }, [date, hours, busy, service, availabilityLoading, availabilityError]);
  const selectedDayOpen = Boolean(hoursFor(date, hours[String(new Date(`${date}T12:00:00`).getDay())])?.open);
  const specialToday = specialDays[date];

  async function submit(e: FormEvent) {
    e.preventDefault(); setMessage('');
    if (!supabase || !service || !selected) { setMessage('Choose a time to continue.'); return; }
    setLoading(true);
    const slot = available.find(s => s.start === selected);
    if (!slot) { setLoading(false); setMessage('That time has just been taken. Please choose another.'); return; }
    const { data, error } = await supabase.from('appointments').public().insert({
      customer_name: form.name.trim(), phone: form.phone.trim(), service_id: service.id,
      appointment_date: date, start_time: slot.start, end_time: slot.end,
      amount: service.price, status: 'confirmed', source: 'online', whatsapp_opt_in: whatsappConsent,
    });
    setLoading(false);
    if (error) { setMessage(error.message.includes('duplicate') ? 'That time has just been booked. Pick another.' : error.message); return; }
    if (whatsappConsent && !data?.whatsapp_opt_in) setMessage('Your booking is confirmed. Please contact Tyler if you would like a WhatsApp reminder.');
    setWhatsappConsent(Boolean(data?.whatsapp_opt_in));
    setSuccess(true);
  }

  return <main className="subpage booking-page"><div className="subpage-head"><button className="back-link" onClick={onBack}><ChevronLeft size={18} /> Back to home</button><p className="eyebrow">Your next fresh cut</p><h1>Book an <em>appointment.</em></h1><p>Pick a service and time. Open Thursday, Friday and Saturday only.</p></div>
    <div className="booking-info"><a className="booking-info-card" href={shopMapUrl} target="_blank" rel="noreferrer"><MapPin size={22} /><span><strong>Appointment address</strong><small>{shopAddress}</small><small>Tap for map directions</small></span><ArrowRight size={16} /></a><div className="booking-info-card"><Clock3 size={22} /><span><strong>Opening days</strong><small>Thursday, Friday and Saturday only</small></span></div></div>
    <HolidayHours hours={hours} />
    {specialToday?.close && selectedDayOpen && <p className="holiday-day-note">{specialToday.label}: finishing early at {timeLabel(specialToday.close)}.</p>}
    {!hasBackend ? <div className="setup-notice"><ShieldCheck size={20} /><div><strong>Online booking is being set up.</strong><p>The VPS booking API needs to be connected before appointments can be saved. Contact Tyler to book for now.</p></div></div> : success ? <div className="booking-success"><div className="success-icon"><Check size={30} /></div><p className="eyebrow">You're booked in</p><h2>See you soon, {form.name.split(' ')[0]}.</h2><p>{service?.name} · {formatDate(date)} at {timeLabel(selected)}</p><p>{message || (whatsappConsent ? 'Tyler will send your WhatsApp reminder manually.' : 'Your booking is confirmed.')}</p><button className="button button-gold" onClick={onBack}>Back to home</button></div> : <div className="booking-layout"><form className="booking-form" onSubmit={submit}>
      <label className="field-label">Choose your service<select value={serviceId} onChange={e => setServiceId(e.target.value)}>{services.map(s => <option value={s.id} key={s.id}>{s.name} — {money(s.price)} · {s.duration_minutes} min</option>)}</select></label>
      <label className="field-label">Choose a day<input type="date" min={localToday()} value={date} onChange={e => setDate(e.target.value)} required /></label>
      <div className="field-label">Available times <div className="slot-grid">{availabilityLoading ? <p className="muted">Loading available times…</p> : availabilityError ? <p className="muted">Available times could not be loaded.</p> : available.length ? available.map(s => <button type="button" className={selected === s.start ? 'slot selected' : 'slot'} onClick={() => setSelected(s.start)} key={s.start}>{s.label}</button>) : <p className="muted">{specialToday?.closed ? `Closed on ${specialToday.label}. Please choose another day.` : selectedDayOpen ? 'No free times on this day. Try another date.' : 'Only open Thursday, Friday and Saturday. Please choose one of those days.'}</p>}</div></div>
      <div className="form-divider" />
      <label className="field-label">Your name<input required minLength={2} maxLength={100} value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Full name" autoComplete="name" /></label>
      <label className="field-label">Mobile number<input required type="tel" minLength={7} maxLength={40} value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} placeholder="07..." autoComplete="tel" /></label>
      <label className="consent"><input type="checkbox" checked={whatsappConsent} onChange={e => setWhatsappConsent(e.target.checked)} /><span>I'd like Tyler to send my appointment reminder on WhatsApp. This is optional and sent manually.</span></label>
      {message && <p className="form-message" role="alert">{message}</p>}
      <button className="button button-gold submit-book" disabled={loading || availabilityLoading || availabilityError || !selected}>{loading ? 'Booking…' : <>Confirm booking <ArrowRight size={18} /></>}</button>
    </form><aside className="booking-summary"><CalendarDays size={28} /><h2>Your appointment</h2><p>{service?.name || 'Choose a service'}</p><div className="summary-line"><span>Price</span><strong>{money(service?.price || 0)}</strong></div><div className="summary-line"><span>Duration</span><strong>{service?.duration_minutes || 0} mins</strong></div><div className="summary-line"><span>Date</span><strong>{formatDate(date)}</strong></div><div className="summary-line"><span>Time</span><strong>{selected ? timeLabel(selected) : 'Choose a time'}</strong></div></aside></div>}
  </main>;
}

function OwnerPage({ services }: { services: Service[] }) {
  const [session, setSession] = useState<any>(null);
  const [authorized, setAuthorized] = useState(false);
  const [tab, setTab] = useState('week');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [error, setError] = useState(''); const [notice, setNotice] = useState('');
  const [week, setWeek] = useState(localToday());
  const [appointments, setAppointments] = useState<Booking[]>([]);
  const [reminderRows, setReminderRows] = useState<Booking[]>([]);
  const [reviewRows, setReviewRows] = useState<Review[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]); const [notes, setNotes] = useState<any[]>([]);
  const [hours, setHours] = useState<Hours>(initialHours);
  const [walkIn, setWalkIn] = useState({ name: '', phone: '', serviceId: services[0]?.id || '' });
  const [expenseForm, setExpenseForm] = useState({ description: '', amount: '', date: localToday() });
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptCategory, setReceiptCategory] = useState('Supplies');
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [noteForm, setNoteForm] = useState({ title: '', body: '' });
  const [blockForm, setBlockForm] = useState({ date: localToday(), start: '12:00', end: '13:00', reason: 'Walk-in / unavailable' });
  const [blocks, setBlocks] = useState<any[]>([]);
  const [timeOffForm, setTimeOffForm] = useState({ start: localToday(), end: localToday(), reason: 'Holiday / time off' });
  const [timeOffBlocks, setTimeOffBlocks] = useState<any[]>([]);
  const [savingTimeOff, setSavingTimeOff] = useState(false);
  const [timeOffProgress, setTimeOffProgress] = useState(0);
  const [appointmentDialog, setAppointmentDialog] = useState<{ kind: 'edit' | 'delete'; booking: Booking } | null>(null);
  const [editDate, setEditDate] = useState('');
  const [editTime, setEditTime] = useState('');
  const [savingAppointment, setSavingAppointment] = useState(false);

  async function refreshTimeOff() {
    if (!supabase || !authorized) return;
    const result = await supabase.from('calendar_blocks').select('*').gte('block_date', localToday()).order('block_date').order('start_time').limit(1000);
    if (result.error) setError(result.error.message);
    else setTimeOffBlocks(result.data || []);
  }

  async function addTimeOff(e: FormEvent) {
    e.preventDefault();
    if (!supabase || savingTimeOff) return;
    setError(''); setNotice(''); setTimeOffProgress(0); setSavingTimeOff(true);
    try {
      const dates = timeOffDates(timeOffForm.start, timeOffForm.end, localToday());
      const result = await saveTimeOff(supabase, dates, timeOffForm.reason, setTimeOffProgress);
      await Promise.all([refresh(), refreshTimeOff()]);
      if (result.error) setError(result.error);
      else setNotice(`${result.saved} date(s) blocked for the whole day.${result.skipped ? ` ${result.skipped} date(s) were already blocked.` : ''}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save time off.');
    } finally { setSavingTimeOff(false); }
  }

  async function removeTimeOff(id: string) {
    if (!supabase || savingTimeOff) return;
    const result = await supabase.from('calendar_blocks').delete().eq('id', id);
    if (result.error) setError(result.error.message);
    else { setNotice('Block removed. This date is available again during your opening hours, unless another block applies.'); await Promise.all([refresh(), refreshTimeOff()]); }
  }


  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: auth } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => { auth.subscription.unsubscribe(); };
  }, []);
  useEffect(() => {
    if (!supabase || !session?.user?.id) { setAuthorized(false); return; }
    supabase.from('profiles').select('role').eq('user_id', session.user.id).single().then(({ data }) => {
      if (data?.role === 'owner') { setAuthorized(true); setError(''); }
      else { setAuthorized(false); setError('This login is not marked as the owner. Sign in with an owner account in Vanta Core.'); }
    });
  }, [session]);

  async function refresh() {
    if (!supabase || !authorized) return;
    const start = new Date(`${week}T12:00:00`); const day = start.getDay(); start.setDate(start.getDate() - ((day + 6) % 7));
    const end = new Date(start); end.setDate(start.getDate() + 7);
    const isoStart = start.toISOString().slice(0, 10); const isoEnd = end.toISOString().slice(0, 10);
    const [book, exp, note, setting, block, reviewData, reminderData] = await Promise.all([
      supabase.from('appointments').select('*, services(name)').gte('appointment_date', isoStart).lt('appointment_date', isoEnd).order('appointment_date').order('start_time'),
      supabase.from('expenses').select('*').gte('expense_date', isoStart).lt('expense_date', isoEnd).order('expense_date', { ascending: false }),
      supabase.from('business_notes').select('*').order('created_at', { ascending: false }),
      supabase.from('barber_settings').select('opening_hours').eq('id', true).single(),
      supabase.from('calendar_blocks').select('*').gte('block_date', isoStart).lt('block_date', isoEnd).order('block_date'),
      supabase.from('reviews').select('*').order('created_at', { ascending: false }),
      supabase.from('appointments').select('*, services(name)').eq('status', 'confirmed').eq('whatsapp_opt_in', true).gte('appointment_date', localToday()).order('appointment_date').order('start_time').limit(300),
    ]);
    setAppointments(book.data || []); const reminderNow = new Date(); const today = localToday(); const nowTime = `${String(reminderNow.getHours()).padStart(2, '0')}:${String(reminderNow.getMinutes()).padStart(2, '0')}`; setReminderRows((reminderData.data || []).filter((a: Booking) => a.appointment_date > today || (a.appointment_date === today && a.start_time.slice(0, 5) >= nowTime))); setExpenses(exp.data || []); setNotes(note.data || []);
    if (setting.data?.opening_hours) setHours(setting.data.opening_hours as Hours);
    setBlocks(block.data || []);
    setReviewRows(reviewData.data || []);
    if (book.error || exp.error) setError(book.error?.message || exp.error?.message || 'Could not load dashboard data.');
  }
  useEffect(() => { refresh(); }, [authorized, week]);
  useEffect(() => { if (tab === 'reminders') refresh(); }, [tab, authorized]);

  useEffect(() => { if (tab === 'timeoff') refreshTimeOff(); }, [tab, authorized]);

  async function signIn(e: FormEvent) {
    e.preventDefault(); setError('');
    if (!supabase) { setError('The VPS API is not configured. Set VITE_API_BASE_URL in the site environment.'); return; }
    const { error: signError } = await supabase.auth.signInWithPassword({ email, password });
    if (signError) setError(signError.message);
  }
  async function signOut() { await supabase?.auth.signOut(); setAuthorized(false); setSession(null); }
  const totals = useMemo(() => {
    const complete = appointments.filter(a => a.status === 'completed');
    const income = complete.reduce((sum, a) => sum + Number(a.amount || 0), 0);
    const outgoing = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
    return { clients: complete.length, income, outgoing, net: income - outgoing };
  }, [appointments, expenses]);

  async function updateBooking(id: string, patch: Partial<Booking>) {
    if (!supabase) return false;
    const { error: e } = await supabase.from('appointments').update(patch).eq('id', id);
    if (e) { setError(e.message); return false; }
    setNotice('Appointment updated.'); await refresh(); return true;
  }
  function openAppointmentEditor(booking: Booking) {
    setEditDate(booking.appointment_date.slice(0, 10));
    setEditTime(booking.start_time.slice(0, 5));
    setAppointmentDialog({ kind: 'edit', booking });
  }
  async function saveAppointmentEdit(e: FormEvent) {
    e.preventDefault();
    if (!appointmentDialog || appointmentDialog.kind !== 'edit' || savingAppointment) return;
    if (!editDate || !editTime) { setError('Choose a date and start time.'); return; }
    setSavingAppointment(true); setError('');
    const duration = services.find(s => s.id === appointmentDialog.booking.service_id)?.duration_minutes || 60;
    const saved = await updateBooking(appointmentDialog.booking.id, { appointment_date: editDate, start_time: editTime, end_time: addMinutes(editTime, duration) });
    if (saved) setAppointmentDialog(null);
    setSavingAppointment(false);
  }
  async function confirmAppointmentDelete() {
    if (!appointmentDialog || appointmentDialog.kind !== 'delete' || savingAppointment || !supabase) return;
    setSavingAppointment(true); setError('');
    const { error: deleteError } = await supabase.from('appointments').delete().eq('id', appointmentDialog.booking.id);
    if (deleteError) setError(deleteError.message);
    else { setNotice('Appointment deleted.'); setAppointmentDialog(null); await refresh(); }
    setSavingAppointment(false);
  }
  async function addWalkIn(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    const service = services.find(s => s.id === walkIn.serviceId);
    if (!service) return;
    const start = new Date(); const startTime = `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`;
    const { error: e2 } = await supabase.from('appointments').insert({ customer_name: walkIn.name.trim(), phone: walkIn.phone || 'Walk-in', service_id: service.id, appointment_date: localToday(), start_time: startTime, end_time: addMinutes(startTime, service.duration_minutes), amount: service.price, status: 'completed', source: 'walk_in', is_paid: true, sms_opt_in: false });
    if (e2) setError(e2.message); else { setWalkIn({ ...walkIn, name: '', phone: '' }); setNotice('Walk-in added to today’s takings.'); refresh(); }
  }
  async function addExpense(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    const { error: e2 } = await supabase.from('expenses').insert({ description: expenseForm.description.trim(), amount: Number(expenseForm.amount), expense_date: expenseForm.date });
    if (e2) setError(e2.message); else { setExpenseForm({ ...expenseForm, description: '', amount: '' }); setNotice('Outgoing saved.'); refresh(); }
  }
  async function addReceiptExpense(e: FormEvent) {
    e.preventDefault();
    if (!receiptFile || !supabase || receiptBusy) return;
    if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(receiptFile.type) || receiptFile.size > 10 * 1024 * 1024) {
      setError('Use a JPG, PNG, WEBP or PDF under 10 MB.'); return;
    }
    setReceiptBusy(true); setError(''); setNotice('');
    try {
      const { uploadExpenseReceipt } = await import('./lib/receipts');
      await uploadExpenseReceipt(receiptFile, {
        description: expenseForm.description.trim(), amount: Number(expenseForm.amount),
        expense_date: expenseForm.date, category: receiptCategory,
      });
      setReceiptFile(null);
      setExpenseForm({ ...expenseForm, description: '', amount: '' });
      setNotice('Expense and receipt saved securely.');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Receipt upload failed.');
    } finally { setReceiptBusy(false); }
  }
  async function openReceipt(id: string) {
    try {
      const { openExpenseReceipt } = await import('./lib/receipts');
      await openExpenseReceipt(id);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not open receipt.'); }
  }
  async function exportAccountant() {
    try {
      const { downloadAccountantExport } = await import('./lib/receipts');
      await downloadAccountantExport();
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not export expenses.'); }
  }
  async function addNote(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    const { error: e2 } = await supabase.from('business_notes').insert({ title: noteForm.title.trim() || 'Note', body: noteForm.body.trim() });
    if (e2) setError(e2.message); else { setNoteForm({ title: '', body: '' }); setNotice('Note saved.'); refresh(); }
  }
  async function deleteRow(table: string, id: string) {
    if (!supabase) return;
    const { error: e } = await supabase.from(table).delete().eq('id', id);
    if (e) setError(e.message); else refresh();
  }
  async function saveHours(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    const { error: e2 } = await supabase.from('barber_settings').update({ opening_hours: hours, updated_at: new Date().toISOString() }).eq('id', true);
    if (e2) setError(e2.message); else setNotice('Opening hours saved.');
  }
  async function moderateReview(id: string, publish: boolean) {
    if (!supabase) return;
    const { error: e } = await supabase.from('reviews').update({ is_published: publish }).eq('id', id);
    if (e) setError(e.message); else { setNotice(publish ? 'Review published.' : 'Review hidden.'); refresh(); }
  }
  async function blockTime(e: FormEvent) {
    e.preventDefault(); if (!supabase) return;
    const { error: e2 } = await supabase.from('calendar_blocks').insert({ block_date: blockForm.date, start_time: blockForm.start, end_time: blockForm.end, reason: blockForm.reason });
    if (e2) setError(e2.message); else { setNotice('Time blocked from online bookings.'); refresh(); }
  }

  if (!hasBackend) return <main className="subpage owner-page"><div className="owner-gate"><div className="owner-lock"><ShieldCheck size={28} /></div><p className="eyebrow">Owner area</p><h1>Dashboard setup</h1><p>Connect the VPS API to turn on secure bookings, the calendar and your weekly business figures.</p><a className="button button-gold" href="#home">Back to website</a></div></main>;
  if (!session || !authorized) return <main className="subpage owner-page"><div className="owner-gate"><a className="back-link" href="#home"><ChevronLeft size={18} /> Back to website</a><div className="owner-lock"><ShieldCheck size={28} /></div><p className="eyebrow">Tyler’s private area</p><h1>Owner <em>login.</em></h1><p>Sign in to manage your appointments, calendar and weekly takings.</p><form className="owner-login" onSubmit={signIn}><label className="field-label">Email<input type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="username" /></label><label className="field-label">Password<input type="password" required value={password} onChange={e => setPassword(e.target.value)} autoComplete="current-password" /></label>{error && <p className="form-message">{error}</p>}<button className="button button-gold" type="submit">Sign in <ArrowRight size={17} /></button></form></div></main>;

  const weekStart = new Date(`${week}T12:00:00`); weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  const weekEnd = new Date(weekStart); weekEnd.setDate(weekStart.getDate() + 6);
  const shiftWeek = (amount: number) => { const d = new Date(`${week}T12:00:00`); d.setDate(d.getDate() + amount * 7); setWeek(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`); };
  return <main className="owner-shell">
    <aside className="owner-sidebar"><a className="brand owner-brand" href="#home"><span className="brand-crown"><Crown size={24} /></span><span className="brand-script">Tyler</span><span className="brand-sub">OWNER STUDIO</span></a><div className="owner-nav">{[['week', Wallet, 'This week'], ['calendar', CalendarDays, 'Calendar'], ['timeoff', CalendarDays, 'Time off'], ['reminders', MessageCircle, 'Reminders'], ['settings', Clock3, 'Opening hours'], ['receipts', Receipt, 'Receipts'], ['notes', Scissors, 'Notes'], ['reviews', Star, 'Reviews']].map(([id, Icon, label]: any) => <button className={tab === id ? 'owner-nav-item active' : 'owner-nav-item'} onClick={() => setTab(id)} key={id}><Icon size={18} />{label}</button>)}</div><button className="owner-nav-item signout" onClick={signOut}><ShieldCheck size={18} />Sign out</button></aside>
    <section className="owner-main"><div className="owner-topline"><div><p className="eyebrow">Tyler the Barber · Owner studio</p><h1>{tab === 'week' ? 'Your week.' : tab === 'calendar' ? 'Your calendar.' : tab === 'timeoff' ? 'Your time off.' : tab === 'settings' ? 'Your hours.' : tab === 'reviews' ? 'Client reviews.' : tab === 'reminders' ? 'Client reminders.' : tab === 'receipts' ? 'Receipts & expenses.' : 'Your notes.'}</h1></div><button className="button button-outline" onClick={() => { location.hash = ''; }}><ArrowRight size={16} /> View website</button></div>
      {error && <div className="owner-alert error-alert">{error}<button onClick={() => setError('')}><X size={16} /></button></div>}{notice && <div className="owner-alert success-alert">{notice}<button onClick={() => setNotice('')}><X size={16} /></button></div>}
      {tab !== 'reminders' && tab !== 'timeoff' && tab !== 'receipts' && <div className="week-picker"><button onClick={() => shiftWeek(-1)} aria-label="Previous week"><ChevronLeft /></button><strong>{weekStart.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – {weekEnd.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</strong><button onClick={() => shiftWeek(1)} aria-label="Next week"><ChevronRight /></button><input aria-label="Pick a week" type="date" value={week} onChange={e => setWeek(e.target.value)} /></div>}
      {tab === 'week' && <>
        <div className="metric-grid"><Metric icon={<Wallet />} title="Made this week" value={money(totals.income)} note="Completed appointments" /><Metric icon={<UsersRound />} title="Clients this week" value={String(totals.clients)} note="Completed cuts & walk-ins" /><Metric icon={<Scissors />} title="Outgoings" value={money(totals.outgoing)} note="Logged this week" /><Metric icon={<Sparkles />} title="After outgoings" value={money(totals.net)} note="Income minus expenses" /></div>
        <div className="owner-columns"><div className="panel"><div className="panel-head"><div><h2>Appointments</h2><p>{appointments.length} bookings this week · Tap a phone number to text a reminder.</p></div></div>{appointments.length ? <div className="table-scroll"><table><thead><tr><th>When</th><th>Client</th><th>Service</th><th>Value</th><th>Status</th><th></th></tr></thead><tbody>{appointments.map(a => <tr key={a.id}><td>{formatDate(a.appointment_date)}<small>{timeLabel(a.start_time)}</small></td><td>{a.customer_name}<small><ClientPhone appointment={a} /></small></td><td>{a.services?.name || 'Service'}</td><td>{money(Number(a.amount))}</td><td><select value={a.status} onChange={e => updateBooking(a.id, { status: e.target.value })}><option value="confirmed">Booked</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option><option value="no_show">No-show</option></select></td><td><div className="appointment-actions"><button className="mini-action" onClick={() => openAppointmentEditor(a)}>Edit date &amp; time</button><button className="mini-action danger-action" onClick={() => setAppointmentDialog({ kind: 'delete', booking: a })}>Delete</button></div></td></tr>)}</tbody></table></div> : <div className="empty-state">Nothing booked this week yet. Walk-ins you add will appear here too.</div>}</div>
          <div className="panel walkin-panel"><div className="panel-head"><div><h2>Add a walk-in</h2><p>Count them towards today’s income.</p></div><UserRound /></div><form onSubmit={addWalkIn} className="stack-form"><label className="field-label">Client name<input required value={walkIn.name} onChange={e => setWalkIn({ ...walkIn, name: e.target.value })} placeholder="Name" /></label><label className="field-label">Phone (optional)<input value={walkIn.phone} onChange={e => setWalkIn({ ...walkIn, phone: e.target.value })} placeholder="Mobile number" /></label><label className="field-label">Service<select value={walkIn.serviceId} onChange={e => setWalkIn({ ...walkIn, serviceId: e.target.value })}>{services.map(s => <option key={s.id} value={s.id}>{s.name} · {money(s.price)}</option>)}</select></label><button className="button button-gold">Add walk-in <ArrowRight size={16} /></button></form></div></div>
        <div className="owner-columns lower-columns"><div className="panel"><div className="panel-head"><div><h2>Outgoings</h2><p>Expenses you logged this week.</p></div></div>{expenses.length ? expenses.map(e => <div className="list-row" key={e.id}><div><strong>{e.description}</strong><small>{formatDate(e.expense_date)}</small>{e.receipt_id && <button type="button" className="mini-action" onClick={() => openReceipt(e.id)}>View receipt</button>}</div><b>{money(Number(e.amount))}</b><button onClick={() => deleteRow('expenses', e.id)} aria-label="Delete outgoing"><X size={15} /></button></div>) : <div className="empty-state">No outgoings recorded this week.</div>}<form onSubmit={addExpense} className="inline-form"><input required placeholder="What did you pay for?" value={expenseForm.description} onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })} /><input required type="number" min="0.01" step="0.01" placeholder="£ amount" value={expenseForm.amount} onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })} /><button className="button button-outline">Add</button></form></div>
        <div className="panel"><div className="panel-head"><div><h2>Business notes</h2><p>Quick reminders for later.</p></div></div>{notes.slice(0, 3).map(n => <div className="note-row" key={n.id}><div><strong>{n.title}</strong><p>{n.body}</p></div><button onClick={() => deleteRow('business_notes', n.id)} aria-label="Delete note"><X size={15} /></button></div>)}<form onSubmit={addNote} className="stack-form note-form"><input placeholder="Note title" value={noteForm.title} onChange={e => setNoteForm({ ...noteForm, title: e.target.value })} /><textarea required placeholder="Write a note…" value={noteForm.body} onChange={e => setNoteForm({ ...noteForm, body: e.target.value })} rows={3} /><button className="button button-outline">Save note</button></form></div></div>
      </>}
      {tab === 'receipts' && <div className="panel" style={{maxWidth: 780}}>
        <div className="panel-head"><div><h2>Save a receipt</h2><p>Photograph a receipt or upload a PDF for your accountant. Private to the owner.</p></div><Receipt /></div>
        <form className="stack-form" onSubmit={addReceiptExpense}>
          <label className="field-label">What was it for?<input required value={expenseForm.description} onChange={e => setExpenseForm({...expenseForm, description:e.target.value})} placeholder="e.g. Barber supplies" /></label>
          <label className="field-label">Amount (£)<input required type="number" min="0.01" step="0.01" value={expenseForm.amount} onChange={e => setExpenseForm({...expenseForm, amount:e.target.value})} /></label>
          <label className="field-label">Date<input required type="date" value={expenseForm.date} onChange={e => setExpenseForm({...expenseForm, date:e.target.value})} /></label>
          <label className="field-label">Category<select value={receiptCategory} onChange={e => setReceiptCategory(e.target.value)}>{['Supplies','Equipment','Rent','Utilities','Insurance','Travel','Other'].map(c=><option key={c}>{c}</option>)}</select></label>
          <label className="field-label">Receipt (JPG, PNG, WEBP or PDF, max 10MB)<input required type="file" accept="image/jpeg,image/png,image/webp,application/pdf" onChange={e => setReceiptFile(e.target.files?.[0] || null)} /></label>
          <button className="button button-gold" disabled={receiptBusy || !receiptFile}>{receiptBusy ? 'Uploading…' : 'Save expense & receipt'}</button>
        </form>
        <div className="panel-head" style={{marginTop:24}}><div><h2>Accountant records</h2><p>View receipts for the selected week on the This week tab, or export your records.</p></div></div>
        <button className="button button-outline" type="button" onClick={exportAccountant}>Download accountant ZIP</button>
      </div>}
      {tab === 'reminders' && <div className="panel reminders-panel"><div className="panel-head"><div><h2>WhatsApp reminders</h2><p>Upcoming confirmed bookings where the client opted in.</p></div><MessageCircle /></div><p className="reminder-explainer">Choose a reminder to open WhatsApp with the message ready. Check the details, then press Send in WhatsApp. Nothing is sent automatically.</p>{reminderRows.length ? <div className="reminder-list">{reminderRows.map(a => { const number = whatsappNumber(a.phone); const message = `Hi ${a.customer_name.split(' ')[0]}, just a reminder of your appointment with Tyler for ${a.services?.name || 'your service'} on ${formatDate(a.appointment_date)} at ${timeLabel(a.start_time)} at ${shopAddress}. Message me if you need to rearrange.`; const href = number ? `https://wa.me/${number}?text=${encodeURIComponent(message)}` : undefined; return <article className="reminder-card" key={a.id}><div className="reminder-details"><strong>{a.customer_name}</strong><span>{a.services?.name || 'Service'} · {formatDate(a.appointment_date)} at {timeLabel(a.start_time)}</span><small><ClientPhone appointment={a} /> · WhatsApp opted in</small></div>{href ? <a className="button reminder-send" href={href} target="_blank" rel="noreferrer"><MessageCircle size={17} /> Open WhatsApp</a> : <span className="reminder-invalid">Enter a valid UK mobile to use WhatsApp</span>}</article>; })}</div> : <div className="empty-state">No upcoming confirmed bookings have opted in to WhatsApp reminders.</div>}</div>}
      {tab === 'calendar' && <div className="owner-columns"><div className="panel"><div className="panel-head"><div><h2>Booked this week</h2><p>Manage bookings, cancellations and times.</p></div></div>{appointments.length ? appointments.map(a => <div className="list-row" key={a.id}><div><strong>{formatDate(a.appointment_date)} · {timeLabel(a.start_time)}</strong><small>{a.customer_name} · {a.services?.name || 'Service'}</small><small><ClientPhone appointment={a} /></small></div><button className="mini-action" onClick={() => openAppointmentEditor(a)}>Edit date &amp; time</button><button className="mini-action" onClick={() => updateBooking(a.id, { status: 'cancelled' })}>Cancel</button><button className="mini-action danger-action" onClick={() => setAppointmentDialog({ kind: 'delete', booking: a })}>Delete</button></div>) : <div className="empty-state">No appointments to show.</div>}</div><div className="panel"><div className="panel-head"><div><h2>Block a time</h2><p>Remove a slot for a walk-in or time off.</p></div></div><form onSubmit={blockTime} className="stack-form"><label className="field-label">Date<input type="date" min={localToday()} required value={blockForm.date} onChange={e => setBlockForm({ ...blockForm, date: e.target.value })} /></label><div className="two-fields"><label className="field-label">From<TimeSelect ariaLabel="From time" value={blockForm.start} onChange={start => setBlockForm({ ...blockForm, start })} /></label><label className="field-label">Until<TimeSelect ariaLabel="Until time" value={blockForm.end} onChange={end => setBlockForm({ ...blockForm, end })} /></label></div><label className="field-label">Reason<input value={blockForm.reason} onChange={e => setBlockForm({ ...blockForm, reason: e.target.value })} /></label><button className="button button-gold">Block time <CalendarDays size={16} /></button></form>{blocks.map(b => <div className="list-row" key={b.id}><div><strong>{formatDate(b.block_date)} · {timeLabel(b.start_time)}</strong><small>{b.reason} · until {timeLabel(b.end_time)}</small></div><button onClick={() => deleteRow('calendar_blocks', b.id)} aria-label="Remove block"><X size={15} /></button></div>)}</div></div>}
      {tab === 'timeoff' && <div className="owner-columns">
        <div className="panel"><div className="panel-head"><div><h2>Block days off</h2><p>Close a single date or a holiday range. Both dates are included.</p></div><CalendarDays /></div>
          <form onSubmit={addTimeOff} className="stack-form">
            <fieldset className="timeoff-fields" disabled={savingTimeOff}>
              <label className="field-label">First day off<input type="date" min={localToday()} required value={timeOffForm.start} onChange={e => { const start = e.target.value; setTimeOffForm({ ...timeOffForm, start, end: timeOffForm.end < start ? start : timeOffForm.end }); }} /></label>
              <label className="field-label">Last day off<input type="date" min={timeOffForm.start || localToday()} required value={timeOffForm.end} onChange={e => setTimeOffForm({ ...timeOffForm, end: e.target.value })} /></label>
              <label className="field-label">Reason (private)<input maxLength={200} value={timeOffForm.reason} onChange={e => setTimeOffForm({ ...timeOffForm, reason: e.target.value })} placeholder="Holiday, appointment or day off" /></label>
              <p className="muted">Use the same date for one day off. Customers will see no available times on blocked dates. Existing bookings must be rearranged or cancelled first.</p>
              <button className="button button-gold" type="submit">{savingTimeOff ? `Saving… ${timeOffProgress} dates checked` : <>Block these dates <CalendarDays size={16} /></>}</button>
            </fieldset>
          </form>
        </div>
        <div className="panel"><div className="panel-head"><div><h2>Upcoming blocked dates</h2><p>Remove a block when you want to accept bookings again.</p></div><button type="button" className="mini-action" onClick={refreshTimeOff} disabled={savingTimeOff}>Refresh</button></div>
          {timeOffBlocks.length ? timeOffBlocks.map(b => <div className="list-row" key={b.id}><div><strong>{formatDate(b.block_date)} · {b.start_time.slice(0, 5) === '00:00' && b.end_time.slice(0, 5) >= '23:59' ? 'All day' : `${timeLabel(b.start_time)} – ${timeLabel(b.end_time)}`}</strong><small>{b.reason}</small></div><button type="button" className="mini-action" disabled={savingTimeOff} onClick={() => removeTimeOff(b.id)} aria-label={`Remove block on ${formatDate(b.block_date)}`}>Remove</button></div>) : <div className="empty-state">No upcoming dates are blocked.</div>}
        </div>
      </div>}
      {tab === 'settings' && <div className="panel hours-panel"><div className="panel-head"><div><h2>Weekly opening hours</h2><p>Change the days and times customers can book.</p></div></div><form onSubmit={saveHours}>{dayNames.map((d, i) => <div className="hours-row" key={d}><strong>{d}</strong><label className="closed-toggle"><input type="checkbox" checked={Boolean(hours[String(i)]?.open)} onChange={e => setHours({ ...hours, [String(i)]: e.target.checked ? { open: '09:00', close: '17:00' } : { open: null, close: null } })} /> Open</label>{hours[String(i)]?.open ? <><TimeSelect ariaLabel={d + ' opening time'} value={hours[String(i)].open || '09:00'} onChange={open => setHours({ ...hours, [String(i)]: { ...hours[String(i)], open } })} /><span>to</span><TimeSelect ariaLabel={d + ' closing time'} value={hours[String(i)].close || '17:00'} onChange={close => setHours({ ...hours, [String(i)]: { ...hours[String(i)], close } })} /></> : <span className="muted closed-text">Closed</span>}</div>)}<button className="button button-gold">Save opening hours <Check size={17} /></button></form></div>}
      {tab === 'notes' && <div className="panel notes-panel"><div className="panel-head"><div><h2>All your notes</h2><p>Ideas, reminders and business admin in one place.</p></div></div><form onSubmit={addNote} className="stack-form note-form"><input placeholder="Note title" value={noteForm.title} onChange={e => setNoteForm({ ...noteForm, title: e.target.value })} /><textarea required placeholder="Write a note…" value={noteForm.body} onChange={e => setNoteForm({ ...noteForm, body: e.target.value })} rows={4} /><button className="button button-gold">Save note</button></form>{notes.map(n => <div className="note-row" key={n.id}><div><strong>{n.title}</strong><p>{n.body}</p><small>{new Date(n.created_at).toLocaleString('en-GB')}</small></div><button onClick={() => deleteRow('business_notes', n.id)}><X size={15} /></button></div>)}</div>}
      {tab === 'reviews' && <div className="panel notes-panel"><div className="panel-head"><div><h2>Reviews for approval</h2><p>New reviews stay private until you approve them.</p></div></div>{reviewRows.length ? reviewRows.map(r => <div className="note-row" key={r.id}><div><strong>{r.customer_name} · <span className="stars">{'★'.repeat(r.rating)}</span></strong><p>{r.body}</p><small>{r.is_published ? 'Published' : 'Waiting for approval'} · {new Date(r.created_at).toLocaleDateString('en-GB')}</small></div>{r.is_published ? <button className="mini-action" onClick={() => moderateReview(r.id, false)}>Hide</button> : <button className="mini-action" onClick={() => moderateReview(r.id, true)}>Approve</button>}<button onClick={() => deleteRow('reviews', r.id)} aria-label="Delete review"><X size={15} /></button></div>) : <div className="empty-state">No reviews yet. Customer submissions will appear here.</div>}</div>}
    {appointmentDialog && <div className="dialog-backdrop" onMouseDown={e => { if (e.target === e.currentTarget && !savingAppointment) setAppointmentDialog(null); }}>
      <section className="appointment-dialog" role="dialog" aria-modal="true" aria-labelledby="appointment-dialog-title">
        <button className="dialog-close" type="button" aria-label="Close" onClick={() => setAppointmentDialog(null)} disabled={savingAppointment}><X size={19} /></button>
        {appointmentDialog.kind === 'edit' ? <>
          <p className="eyebrow">Manage appointment</p><h2 id="appointment-dialog-title">Change date &amp; time</h2>
          <p className="dialog-client">{appointmentDialog.booking.customer_name} · {appointmentDialog.booking.services?.name || 'Appointment'}</p>
          <form className="stack-form" onSubmit={saveAppointmentEdit}>
            <label className="field-label">Date<DatePicker value={editDate} onChange={setEditDate} /></label>
            <label className="field-label">Start time<TimeSelect ariaLabel="Appointment start time" value={editTime} onChange={setEditTime} /></label>
            <p className="dialog-hint">Appointment length stays at {services.find(s => s.id === appointmentDialog.booking.service_id)?.duration_minutes || 60} minutes.</p>
            {error && <p className="form-message">{error}</p>}
            <div className="dialog-actions"><button type="button" className="button button-outline" onClick={() => setAppointmentDialog(null)} disabled={savingAppointment}>Cancel</button><button className="button button-gold" disabled={savingAppointment}>{savingAppointment ? 'Saving…' : 'Save changes'}</button></div>
          </form>
        </> : <>
          <p className="eyebrow">Remove appointment</p><h2 id="appointment-dialog-title">Delete this booking?</h2>
          <p className="dialog-client">{appointmentDialog.booking.customer_name} · {formatDate(appointmentDialog.booking.appointment_date)} at {timeLabel(appointmentDialog.booking.start_time)}</p>
          <p className="dialog-hint">This permanently removes the appointment from your calendar and weekly figures.</p>
          {error && <p className="form-message">{error}</p>}
          <div className="dialog-actions"><button type="button" className="button button-outline" onClick={() => setAppointmentDialog(null)} disabled={savingAppointment}>Keep booking</button><button type="button" className="button danger-button" onClick={confirmAppointmentDelete} disabled={savingAppointment}>{savingAppointment ? 'Deleting…' : 'Delete booking'}</button></div>
        </>}
      </section>
    </div>}
    </section>
  </main>;
}

function ClientPhone({ appointment }: { appointment: Booking }) {
  const number = whatsappNumber(appointment.phone);
  if (!number) return <>{appointment.phone === 'Walk-in' ? 'Walk-in' : appointment.phone}</>;
  const firstName = appointment.customer_name.trim().split(/\s+/)[0] || 'there';
  const message = `Hi ${firstName}, just a reminder of your ${appointment.services?.name || 'appointment'} with Tyler on ${formatDate(appointment.appointment_date)} at ${timeLabel(appointment.start_time)}. Address: ${shopAddress}. Please text me if you need to rearrange.`;
  return <a className="client-phone" href={smsReminderHref(number, message)} title="Open a text message reminder" aria-label={`Text a reminder to ${appointment.customer_name} on ${appointment.phone}`}>{appointment.phone}</a>;
}

function Metric({ icon, title, value, note }: { icon: ReactNode; title: string; value: string; note: string }) { return <article className="metric-card"><div className="metric-icon">{icon}</div><span>{title}</span><strong>{value}</strong><small>{note}</small></article>; }
