import React, { useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowRight, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, MapPin, Menu, Minus, Plus, ShieldCheck, Sparkles, Star, Users, X } from 'lucide-react';
import './style.css';

const rooms = [
  { id: 1, name: 'Deluxe Garden Room', type: 'King bed · Garden view', price: 85000, guests: 2, size: '32 m²', image: 'https://images.unsplash.com/photo-1611892440504-42a792e24d32?auto=format&fit=crop&w=1200&q=85', tag: 'GUEST FAVOURITE' },
  { id: 2, name: 'Executive Suite', type: 'King bed · Private lounge', price: 145000, guests: 2, size: '48 m²', image: 'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=85', tag: 'EXTRA SPACE' },
  { id: 3, name: 'Family Residence', type: '2 queen beds · Pool view', price: 180000, guests: 4, size: '64 m²', image: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=85', tag: 'FAMILY PICK' }
];
const naira = n => '₦' + Number(n).toLocaleString('en-NG');
const today = new Date().toISOString().slice(0,10);
const tomorrow = new Date(Date.now()+86400000).toISOString().slice(0,10);
function App() {
  const [checkIn,setCheckIn] = useState(today);
  const [checkOut,setCheckOut] = useState(tomorrow);
  const [guests,setGuests] = useState(2);
  const [selected,setSelected] = useState(null);
  const [notice,setNotice] = useState('');
  const [menu,setMenu] = useState(false);
  const [bookings,setBookings] = useState(()=>JSON.parse(localStorage.getItem('haven-demo-bookings')||'[]'));
  const nights = Math.max(1,Math.ceil((new Date(checkOut)-new Date(checkIn))/86400000));
  const unavailable = useMemo(()=>new Set(bookings.filter(b=>b.status!=='cancelled' && b.checkIn<checkOut && b.checkOut>checkIn).map(b=>b.roomId)),[bookings,checkIn,checkOut]);
  const availableRooms = rooms.filter(r=>r.guests>=guests && !unavailable.has(r.id));
  function book(room) {
    const name = document.getElementById('guest-name')?.value.trim();
    const phone = document.getElementById('guest-phone')?.value.trim();
    const hotelNumber = (import.meta.env.VITE_HOTEL_WHATSAPP_NUMBER || '').replace(/\\D/g, '');
    if(!name || !phone) { setNotice('Please enter your name and phone number.'); return; }
    if(checkOut<=checkIn) { setNotice('Check-out must be after check-in.'); return; }
    if(!hotelNumber) { setNotice('The hotel WhatsApp booking number has not been added yet. Please check back soon.'); return; }
    const message = [
      'Hello, I would like to request a hotel room booking.',
      '',
      'Booking reference: HH-' + Date.now().toString().slice(-7),
      'Guest name: ' + name,
      'Guest phone: ' + phone,
      'Room: ' + room.name,
      'Check-in: ' + checkIn,
      'Check-out: ' + checkOut,
      'Guests: ' + guests,
      'Nights: ' + nights,
      'Estimated room total: ' + naira(room.price*nights),
      '',
      'Please confirm availability and send me the official payment instructions.'
    ].join('\\n');
    window.open('https://wa.me/' + hotelNumber + '?text=' + encodeURIComponent(message), '_blank', 'noopener,noreferrer');
    setNotice('WhatsApp is opening with your booking request. The hotel team must confirm availability and payment.');
    setSelected(null);
  }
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
      <section className="rooms-section" id="stay"><div className="wrap"><div className="section-heading"><div><p className="eyebrow">REST, YOUR WAY</p><h2>Rooms & <em>suites</em></h2><p className="muted">Choose the space that feels like yours.</p></div><div className="availability-note"><span className="live-dot"></span> Showing availability for your selected dates</div></div>
      <div className="room-grid">{rooms.map(room=><article className="room-card" key={room.id}><div className="room-photo"><img src={room.image} alt={room.name}/><span>{room.tag}</span></div><div className="room-info"><div className="room-title"><h3>{room.name}</h3><span className="rating"><Star size={13} fill="currentColor"/> 4.9</span></div><p>{room.type}</p><div className="room-meta"><span>{room.size}</span><span>Up to {room.guests} guests</span></div><div className="room-bottom"><div><strong>{naira(room.price)}</strong><small> / night</small></div><button disabled={room.guests<guests || unavailable.has(room.id)} onClick={()=>{setSelected(room);setNotice('')}}>{room.guests<guests?'Too many guests':unavailable.has(room.id)?'Unavailable':'Book room'} <ArrowRight size={15}/></button></div></div></article>)}</div>
      {availableRooms.length===0&&<p className="empty-state">No rooms match those dates and guest numbers in this demo. Try different dates or fewer guests.</p>}
      <p className="demo-note">Booking requests are sent to the hotel's official WhatsApp booking contact. A room is only confirmed after the hotel team verifies availability and payment. Live shared availability will be activated when the Firebase booking database is connected.</p>
      </div></section>
      <section className="experience wrap" id="experience"><div className="experience-photo"><img src="https://images.unsplash.com/photo-1578683010236-d716f9a3f461?auto=format&fit=crop&w=1200&q=85" alt="Elegant hotel lounge"/></div><div className="experience-copy"><p className="eyebrow">THE ART OF FEELING GOOD</p><h2>Every detail,<br/><em>thoughtfully placed.</em></h2><p>From a welcoming arrival to a restful night, the little things make a stay memorable. Our team is here to make your time away feel effortless.</p><ul><li><Check size={16}/> Warm, attentive hospitality</li><li><Check size={16}/> Comfortable, considered rooms</li><li><Check size={16}/> Spaces to relax and reconnect</li></ul><a href="#contact" className="text-link">Get in touch <ArrowRight size={16}/></a></div></section>
      <section className="quote"><div className="wrap"><Sparkles size={23}/><p>“The best journeys bring you back to yourself.”</p><span>MAKE YOURSELF AT HOME</span></div></section>
    </main>
    <footer id="contact"><div className="wrap footer-inner"><div className="brand footer-brand"><span className="brandmark">H</span><span>HAVEN HOUSE<small>HOTEL & RETREAT</small></span></div><div><span className="eyebrow light">COME SAY HELLO</span><p>We look forward to welcoming you.</p><small>Location and contact details to be added by the hotel owner.</small></div><div className="footer-end">© 2026 HAVEN HOUSE<br/><span>MADE FOR A BETTER STAY</span></div></div></footer>
    {selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setSelected(null)}><X/></button><p className="eyebrow">COMPLETE YOUR REQUEST</p><h2>{selected.name}</h2><p className="muted">{checkIn} → {checkOut} · {nights} night{nights>1?'s':''} · {guests} guest{guests>1?'s':''}</p><div className="modal-total"><span>Estimated total</span><strong>{naira(selected.price*nights)}</strong></div><label className="field">Full name<input id="guest-name" placeholder="Your full name"/></label><label className="field">Your phone number<input id="guest-phone" type="tel" placeholder="+234 800 000 0000"/></label>{notice&&<p className="notice">{notice}</p>}<button className="confirm" onClick={()=>book(selected)}>Request reservation <ArrowRight size={17}/></button><p className="fineprint"><ShieldCheck size={14}/> You will chat directly with the hotel's booking team. Confirm availability and payment only with the official representative.</p></div></div>}
    {notice&&!selected&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')}><X size={16}/></button></div>}
  </div>
}
createRoot(document.getElementById('root')).render(<App/>);