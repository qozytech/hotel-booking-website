import React, { useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight, MapPin, Menu, Minus, Plus, ShieldCheck, Sparkles, Star, Users, X, LoaderCircle } from 'lucide-react';
import './style.css';
import AdminApp from './Admin';
import { createBooking, getRoomAvailability } from './lib/bookings';

const rooms = [
  { id: '1', name: 'Deluxe Garden Room', type: 'King bed · Garden view', price: 85000, guests: 2, size: '32 m²', image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=85', tag: 'GUEST FAVOURITE' },
  { id: '2', name: 'Executive Suite', type: 'King bed · Private lounge', price: 145000, guests: 2, size: '48 m²', image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85', tag: 'EXTRA SPACE' },
  { id: '3', name: 'Family Residence', type: '2 queen beds · Pool view', price: 180000, guests: 4, size: '64 m²', image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85', tag: 'FAMILY PICK' }
];
const naira = n => '₦' + Number(n).toLocaleString('en-NG');
const localDate = date => {
  const year = date.getFullYear();
  const month = String(date.getMonth()+1).padStart(2,'0');
  const day = String(date.getDate()).padStart(2,'0');
  return year + '-' + month + '-' + day;
};
const today = localDate(new Date());
const tomorrowDate = new Date();
tomorrowDate.setDate(tomorrowDate.getDate()+1);
const tomorrow = localDate(tomorrowDate);
const whatsappNumber = (import.meta.env.VITE_HOTEL_WHATSAPP_NUMBER || '').replace(/\D/g, '');

function App() {
  const [checkIn,setCheckIn] = useState(today);
  const [checkOut,setCheckOut] = useState(tomorrow);
  const [guests,setGuests] = useState(2);
  const [selected,setSelected] = useState(null);
  const [notice,setNotice] = useState('');
  const [menu,setMenu] = useState(false);
  const [availability,setAvailability] = useState({});
  const [checking,setChecking] = useState(true);
  const [availabilityError,setAvailabilityError] = useState('');
  const [saving,setSaving] = useState(false);
  const [guestName,setGuestName] = useState('');
  const [guestPhone,setGuestPhone] = useState('');
  const [bookingResult,setBookingResult] = useState(null);
  const nights = Math.max(1,Math.ceil((new Date(checkOut+'T12:00:00')-new Date(checkIn+'T12:00:00'))/86400000));

  useEffect(()=>{
    let active = true;
    setChecking(true);
    setAvailabilityError('');
    if (!checkIn || !checkOut || checkOut <= checkIn) {
      setAvailability({});
      setChecking(false);
      return undefined;
    }
    getRoomAvailability(rooms, checkIn, checkOut)
      .then(result=>{ if(active) setAvailability(result); })
      .catch(error=>{ if(active) { setAvailability({}); setAvailabilityError(error.message || 'Availability could not be checked.'); } })
      .finally(()=>{ if(active) setChecking(false); });
    return ()=>{ active=false; };
  },[checkIn,checkOut]);

  const availableCount = useMemo(()=>rooms.filter(room=>room.guests>=guests && availability[room.id]===false).length,[availability,guests]);
  const filteredRooms = rooms.filter(room=>room.guests>=guests);

  function openBooking(room) {
    setSelected(room);
    setBookingResult(null);
    setNotice('');
    setGuestName('');
    setGuestPhone('');
  }

  async function requestReservation(event) {
    event.preventDefault();
    if(!selected) return;
    setSaving(true);
    setNotice('');
    try {
      const result = await createBooking({
        room: selected, guestName, guestPhone, checkIn, checkOut, guests
      });
      setBookingResult(result);
      setNotice('');
      getRoomAvailability(rooms, checkIn, checkOut)
        .then(setAvailability)
        .catch(()=>{});
    } catch(error) {
      setNotice(error.message || 'Your booking request could not be saved. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const whatsappText = bookingResult ? [
    'Hello Haven House Hotel, I have submitted a room booking request.',
    'Booking reference: ' + bookingResult.bookingId,
    'Guest: ' + guestName,
    'Phone: ' + guestPhone,
    'Room: ' + selected?.name,
    'Check-in: ' + checkIn,
    'Check-out: ' + checkOut,
    'Guests: ' + guests,
    'Estimated total: ' + naira(bookingResult.total),
    'Please confirm the reservation and send official payment instructions.'
  ].join('\n') : '';

  return <div>
    <div className="topline">A LITTLE MORE COMFORT. A LOT MORE YOU. <span>✦</span> WELCOME TO HAVEN HOUSE</div>
    <header className="nav wrap">
      <a className="brand" href="#"><span className="brandmark">H</span><span>HAVEN HOUSE<small>HOTEL & RETREAT</small></span></a>
      <button className="mobile-menu" onClick={()=>setMenu(!menu)} aria-label="Toggle menu">{menu?<X/>:<Menu/>}</button>
      <nav className={menu?'open':''}><a href="#stay">Stay</a><a href="#experience">Experience</a><a href="#about">Our story</a><a href="#contact">Contact</a></nav>
      <a className="nav-cta" href="#stay">Find your room <ArrowRight size={16}/></a>
    </header>
    <main>
      <section className="hero">
        <img className="hero-image" src="https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=2200&q=90" alt="Beautiful resort hotel pool and tropical garden"/>
        <div className="hero-shade"></div>
        <div className="hero-copy wrap"><p className="eyebrow light"><span></span> YOUR QUIET ESCAPE</p><h1>Stay a little.<br/><em>Feel a lot.</em></h1><p className="hero-sub">Thoughtful spaces, warm hospitality, and the kind of rest you deserve.</p><a className="light-button" href="#stay">Explore our rooms <ArrowRight size={17}/></a></div>
        <div className="hero-note">A PLACE TO PAUSE <span>—</span> A PLACE TO BELONG</div>
      </section>
      <section className="booking-panel wrap" aria-label="Search room availability">
        <div className="booking-intro"><span className="eyebrow">PLAN YOUR STAY</span><strong>Find your room</strong></div>
        <label><span><CalendarDays size={16}/> CHECK IN</span><input type="date" value={checkIn} min={today} onChange={e=>setCheckIn(e.target.value)}/></label>
        <label><span><CalendarDays size={16}/> CHECK OUT</span><input type="date" value={checkOut} min={checkIn} onChange={e=>setCheckOut(e.target.value)}/></label>
        <label><span><Users size={16}/> GUESTS</span><div className="guest-step"><button onClick={()=>setGuests(Math.max(1,guests-1))}><Minus size={14}/></button>{guests} guests<button onClick={()=>setGuests(Math.min(6,guests+1))}><Plus size={14}/></button></div></label>
        <a className="search-button" href="#stay">Check availability <ArrowRight size={17}/></a>
      </section>
      <section className="intro wrap" id="about"><div><p className="eyebrow">THE HAVEN HOUSE DIFFERENCE</p><h2>More than a room.<br/><em>A feeling.</em></h2></div><p className="intro-text">Slow mornings, considered details, and genuine hospitality. Whether you are here to unwind or explore, make yourself at home.</p></section>
      <section className="rooms-section" id="stay"><div className="wrap"><div className="section-heading"><div><p className="eyebrow">REST, YOUR WAY</p><h2>Rooms & <em>suites</em></h2><p className="muted">Choose the space that feels like yours.</p></div><div className="availability-note"><span className="live-dot"></span> {checking?'Checking live availability…':'Live availability for your selected dates'}</div></div>
      {availabilityError && <div className="availability-error">{availabilityError} Booking is paused until the Firebase database is ready.</div>}
      <div className="room-grid">{rooms.map(room=>{
        const tooMany = room.guests<guests;
        const isUnavailable = availability[room.id]===true;
        const isUnknown = availability[room.id]===undefined;
        return <article className="room-card" key={room.id}><div className="room-photo"><img src={room.image} alt={room.name}/><span>{room.tag}</span></div><div className="room-info"><div className="room-title"><h3>{room.name}</h3><span className="rating"><Star size={13} fill="currentColor"/> 4.9</span></div><p>{room.type}</p><div className="room-meta"><span>{room.size}</span><span>Up to {room.guests} guests</span></div><div className="room-bottom"><div><strong>{naira(room.price)}</strong><small> / night</small></div><button disabled={checking||Boolean(availabilityError)||tooMany||isUnavailable||isUnknown} onClick={()=>openBooking(room)}>{tooMany?'Too many guests':checking?'Checking…':isUnavailable?'Unavailable':isUnknown?'Unavailable':'Book room'} <ArrowRight size={15}/></button></div></div></article>;
      })}</div>
      {filteredRooms.length===0&&<p className="empty-state">No rooms fit that guest count. Reduce the number of guests to see suitable rooms.</p>}
      {!checking&&!availabilityError&&availableCount===0&&filteredRooms.length>0&&<p className="empty-state">No rooms are available for those dates. Try different dates.</p>}
      <p className="demo-note real-booking-note">Reservations are saved to the Haven House Hotel booking database. A new request places a 30-minute temporary hold. The hotel team must confirm the booking and verify payment before it becomes a confirmed stay.</p>
      </div></section>
      <section className="experience wrap" id="experience"><div className="experience-photo"><img src="https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=85" alt="Elegant hotel lounge"/></div><div className="experience-copy"><p className="eyebrow">THE ART OF FEELING GOOD</p><h2>Every detail,<br/><em>thoughtfully placed.</em></h2><p>From a welcoming arrival to a restful night, the little things make a stay memorable. Our team is here to make your time away feel effortless.</p><ul><li><Check size={16}/> Warm, attentive hospitality</li><li><Check size={16}/> Comfortable, considered rooms</li><li><Check size={16}/> Spaces to relax and reconnect</li></ul><a href="#contact" className="text-link">Get in touch <ArrowRight size={16}/></a></div></section>
      <section className="quote"><div className="wrap"><Sparkles size={23}/><p>“The best journeys bring you back to yourself.”</p><span>MAKE YOURSELF AT HOME</span></div></section>
    </main>
    <footer id="contact"><div className="wrap footer-inner"><div className="brand footer-brand"><span className="brandmark">H</span><span>HAVEN HOUSE<small>HOTEL & RETREAT</small></span></div><div><span className="eyebrow light">COME SAY HELLO</span><p>We look forward to welcoming you.</p><small>Location and contact details to be added by the hotel owner.</small></div><div className="footer-end">© 2026 HAVEN HOUSE<br/><span>MADE FOR A BETTER STAY</span><br/><a href="/admin" className="admin-footer-link">Staff sign in</a></div></div></footer>
    {selected&&<div className="modal-backdrop" onClick={()=>!saving&&setSelected(null)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>!saving&&setSelected(null)}><X/></button>
      {!bookingResult ? <>
        <p className="eyebrow">COMPLETE YOUR RESERVATION</p><h2>{selected.name}</h2><p className="muted">{checkIn} → {checkOut} · {nights} night{nights>1?'s':''} · {guests} guest{guests>1?'s':''}</p><div className="modal-total"><span>Estimated total</span><strong>{naira(selected.price*nights)}</strong></div>
        <form onSubmit={requestReservation}><label className="field">Full name<input value={guestName} onChange={e=>setGuestName(e.target.value)} required minLength={2} maxLength={100} placeholder="Your full name"/></label><label className="field">Your phone number<input value={guestPhone} onChange={e=>setGuestPhone(e.target.value)} required type="tel" placeholder="+234 800 000 0000"/></label>{notice&&<p className="notice">{notice}</p>}<button className="confirm" disabled={saving}>{saving?'Saving your reservation…':'Submit booking request'} {saving?<LoaderCircle className="spin" size={17}/>:<ArrowRight size={17}/>}</button></form>
        <p className="fineprint"><ShieldCheck size={14}/> Your request is saved securely. The room is held for 30 minutes while the hotel team reviews it.</p>
      </> : <>
        <div className="booking-success-icon"><CheckCircle2 size={30}/></div><p className="eyebrow">REQUEST RECEIVED</p><h2>Your reservation request is saved.</h2><p className="muted">Booking reference: <strong>{bookingResult.bookingId}</strong></p><div className="modal-total"><span>Temporary hold · {bookingResult.nights} night(s)</span><strong>{naira(bookingResult.total)}</strong></div><p className="booking-success-copy">The hotel team can now see your booking in its live dashboard. Your room is on a temporary 30-minute hold. It is not confirmed until the hotel verifies availability and payment.</p>{whatsappNumber&&<a className="confirm whatsapp-confirm" href={'https://wa.me/'+whatsappNumber+'?text='+encodeURIComponent(whatsappText)} target="_blank" rel="noreferrer">Continue on WhatsApp <ArrowRight size={17}/></a>}<button className="confirm" onClick={()=>setSelected(null)}>Done <Check size={17}/></button>
      </>}
    </div></div>}
    {notice&&!selected&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')}><X size={16}/></button></div>}
  </div>;
}
const Root = window.location.pathname.replace(/\/$/,'') === '/admin' ? AdminApp : App;
createRoot(document.getElementById('root')).render(<Root/>);
