import React, { useEffect, useRef, useState } from 'react';
import { createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ArrowLeft, Bell, CheckCircle2, CircleAlert, LogOut, RefreshCw, ShieldCheck, Volume2 } from 'lucide-react';
import { auth, db } from './lib/firebase';
import { changeBookingStatus, subscribeToBookings } from './lib/bookings';

const OWNER_EMAIL = (import.meta.env.VITE_HOTEL_ADMIN_EMAIL || 'OWNER_EMAIL_REPLACE_BEFORE_DEPLOY').trim().toLowerCase();
const OWNER_EMAIL_READY = Boolean(OWNER_EMAIL) && OWNER_EMAIL !== 'OWNER_EMAIL_REPLACE_BEFORE_DEPLOY';
const money = value => '₦' + Number(value || 0).toLocaleString('en-NG');
const dateText = value => value ? new Date(value + 'T12:00:00').toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

function playAlert() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
    oscillator.start();
    oscillator.stop(ctx.currentTime + 0.36);
    oscillator.onended = () => ctx.close();
  } catch { /* Audio is optional and requires a browser gesture. */ }
}

export default function AdminApp() {
  const [user, setUser] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [bookings, setBookings] = useState([]);
  const [newIds, setNewIds] = useState([]);
  const [filter, setFilter] = useState('all');
  const firstSnapshot = useRef(true);
  const knownBookingIds = useRef(new Set());
  const [, setClock] = useState(Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    return onAuthStateChanged(auth, async currentUser => {
      setUser(currentUser);
      setIsAdmin(false);
      setAuthBusy(false);
      if (!currentUser) return;
      try {
        await currentUser.reload();
        const freshUser = auth.currentUser;
        if (!freshUser?.emailVerified || !OWNER_EMAIL_READY || freshUser.email?.toLowerCase() !== OWNER_EMAIL) return;
        const adminRef = doc(db, 'admins', freshUser.uid);
        const adminSnap = await getDoc(adminRef);
        if (!adminSnap.exists()) {
          await setDoc(adminRef, {
            email: freshUser.email.toLowerCase(),
            displayName: freshUser.displayName || displayName || 'Hotel Administrator',
            createdAt: serverTimestamp(),
          });
        }
        setIsAdmin(true);
        setError('');
      } catch (err) {
        setError(err.code === 'permission-denied'
          ? 'Admin access is not enabled yet. The hotel owner email must match the allowlist in firestore.rules, and those rules must be published.'
          : err.message || 'Could not verify administrator access.');
      }
    });
  }, [displayName]);

  useEffect(() => {
    if (!isAdmin) return undefined;
    firstSnapshot.current = true;
    knownBookingIds.current = new Set();
    return subscribeToBookings(rows => {
      if (firstSnapshot.current) {
        knownBookingIds.current = new Set(rows.map(row => row.id));
        firstSnapshot.current = false;
      } else {
        const added = rows.filter(row => !knownBookingIds.current.has(row.id));
        rows.forEach(row => knownBookingIds.current.add(row.id));
        if (added.length) {
          setNewIds(current => [...new Set([...current, ...added.map(row => row.id)])]);
          playAlert();
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('New Haven House booking', { body: added.map(row => row.guestName + ' · ' + row.roomName).join(', ') });
          }
        }
      }
      setBookings(rows);
    }, err => setError(err.message || 'Could not load bookings.'));
  }, [isAdmin]);

  async function submitAuth(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      if (!OWNER_EMAIL_READY) throw new Error('The owner email has not been configured yet. Set VITE_HOTEL_ADMIN_EMAIL and the same email in firestore.rules.');
      if (email.trim().toLowerCase() !== OWNER_EMAIL) throw new Error('This email is not the authorized Haven House Hotel administrator email.');
      if (mode === 'signup') {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await sendEmailVerification(credential.user);
        await signOut(auth);
        setMessage('Account created. Open the verification email, verify the address, then return here and sign in.');
      } else {
        const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
        await credential.user.reload();
        if (!auth.currentUser.emailVerified) {
          await sendEmailVerification(auth.currentUser);
          await signOut(auth);
          throw new Error('Please verify your email first. We sent another verification link.');
        }
        setMessage('Signed in. Checking administrator permissions…');
      }
    } catch (err) {
      setError(err.code === 'auth/email-already-in-use'
        ? 'This email already has an account. Switch to Sign in.'
        : err.code === 'auth/weak-password'
          ? 'Use a password with at least 6 characters.'
          : err.message || 'Could not complete sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function updateStatus(booking, status) {
    setBusy(true);
    setError('');
    try {
      await changeBookingStatus(booking.id, status);
      setNewIds(current => current.filter(id => id !== booking.id));
    } catch (err) {
      setError(err.message || 'Could not update this booking.');
    } finally {
      setBusy(false);
    }
  }

  async function enableAlerts() {
    if ('Notification' in window && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    playAlert();
    setMessage('Booking alerts are enabled for this browser session. Keep this dashboard open to receive live alerts.');
  }

  async function logout() {
    await signOut(auth);
    setBookings([]);
    setNewIds([]);
    setMessage('');
    setError('');
  }

  if (authBusy) return <div className="admin-shell"><div className="admin-loading">Loading secure administrator access…</div></div>;

  if (!user || !isAdmin) {
    return <div className="admin-shell">
      <header className="admin-top"><a href="/" className="admin-brand"><span>H</span> HAVEN HOUSE <small>ADMIN</small></a><a href="/" className="admin-back"><ArrowLeft size={15}/> Back to website</a></header>
      <main className="admin-auth-wrap">
        <div className="admin-auth-card">
          <div className="admin-icon"><ShieldCheck size={23}/></div>
          <p className="admin-kicker">PRIVATE HOTEL MANAGEMENT</p>
          <h1>{user ? 'Verify administrator access' : 'Welcome back'}</h1>
          <p className="admin-muted">Sign in with the hotel owner’s verified email address to view and manage reservations.</p>
          {!OWNER_EMAIL_READY && <div className="admin-warning"><CircleAlert size={17}/> Set the authorized owner email before enabling administrator access. It must match the email allowlist in Firestore Security Rules.</div>}
          {user && !user.emailVerified && <div className="admin-warning"><CircleAlert size={17}/> Verify {user.email} using the link sent to your inbox, then sign in again.</div>}
          <form onSubmit={submitAuth}>
            {mode === 'signup' && <label>Administrator name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} required placeholder="Your name"/></label>}
            <label>Email address<input type="email" value={email} onChange={e=>setEmail(e.target.value)} autoComplete="username" required placeholder="owner@example.com"/></label>
            <label>Password<input type="password" value={password} onChange={e=>setPassword(e.target.value)} autoComplete={mode==='signup'?'new-password':'current-password'} minLength={6} required placeholder="At least 6 characters"/></label>
            <button className="admin-primary" disabled={busy || !OWNER_EMAIL_READY}>{busy ? 'Please wait…' : mode === 'signup' ? 'Create administrator account' : 'Sign in securely'}</button>
          </form>
          <button className="admin-switch" onClick={()=>{setMode(mode==='signup'?'signin':'signup');setError('');setMessage('');}}>{mode==='signup'?'Already registered? Sign in':'First time? Create the owner account'}</button>
          {user && <button className="admin-switch" onClick={logout}>Sign out of this account</button>}
          {message && <p className="admin-message">{message}</p>}
          {error && <p className="admin-error">{error}</p>}
          <p className="admin-security"><ShieldCheck size={14}/> Guest booking information is restricted to authorized administrators.</p>
        </div>
      </main>
    </div>;
  }

  const visibleBookings = bookings.filter(booking => {
    const status = booking.status === 'pending' && booking.holdExpiresAt?.toMillis?.() <= Date.now() ? 'expired' : booking.status;
    return filter === 'all' || status === filter;
  });
  const pendingCount = bookings.filter(b => b.status === 'pending' && b.holdExpiresAt?.toMillis?.() > Date.now()).length;

  return <div className="admin-shell">
    <header className="admin-top"><a href="/" className="admin-brand"><span>H</span> HAVEN HOUSE <small>ADMIN</small></a><div className="admin-user"><span>{user.email}</span><button onClick={logout}><LogOut size={15}/> Sign out</button></div></header>
    <main className="admin-dashboard">
      <div className="admin-heading"><div><p className="admin-kicker">HOTEL OPERATIONS</p><h1>Booking dashboard</h1><p className="admin-muted">New reservations appear here automatically while this dashboard is open.</p></div><button className="admin-alert-button" onClick={enableAlerts}><Bell size={16}/> Enable alerts <Volume2 size={16}/></button></div>
      {message && <div className="admin-message admin-banner">{message}<button onClick={()=>setMessage('')}>×</button></div>}
      {error && <div className="admin-error admin-banner">{error}<button onClick={()=>setError('')}>×</button></div>}
      <section className="admin-stats">
        <div><span>ALL REQUESTS</span><strong>{bookings.length}</strong></div>
        <div><span>AWAITING CONFIRMATION</span><strong>{pendingCount}</strong></div>
        <div><span>CONFIRMED</span><strong>{bookings.filter(b=>b.status==='confirmed').length}</strong></div>
        <div><span>PAID</span><strong>{bookings.filter(b=>b.status==='paid').length}</strong></div>
      </section>
      <div className="admin-list-heading"><div><h2>Reservations</h2><span className="admin-live"><i/> LIVE UPDATES</span></div><div className="admin-filters">{['all','pending','expired','confirmed','paid','cancelled'].map(value=><button key={value} className={filter===value?'active':''} onClick={()=>setFilter(value)}>{value}</button>)}</div></div>
      {visibleBookings.length === 0 ? <div className="admin-empty"><CheckCircle2 size={28}/><h3>No reservations in this view</h3><p>New guest booking requests will show here automatically.</p></div> : <div className="admin-booking-list">{visibleBookings.map(booking=>{
        const expired = booking.status === 'pending' && booking.holdExpiresAt?.toMillis?.() <= Date.now();
        const status = expired ? 'expired' : booking.status;
        return <article className="admin-booking" key={booking.id}>
          <div className="admin-booking-main"><div className="admin-booking-title"><h3>{booking.guestName || 'Guest'}</h3>{newIds.includes(booking.id) && <span className="admin-new">NEW</span>}<span className={'admin-status '+status}>{status}</span></div><p>{booking.roomName} · {booking.guests} guest{booking.guests===1?'':'s'}</p><div className="admin-booking-meta"><span>{dateText(booking.checkIn)} → {dateText(booking.checkOut)}</span><span>{booking.nights} night{booking.nights===1?'':'s'}</span><span>{booking.guestPhone}</span></div></div>
          <div className="admin-booking-total"><span>ESTIMATED TOTAL</span><strong>{money(booking.total)}</strong><small>Ref: {booking.id.slice(0,9).toUpperCase()}</small></div>
          <div className="admin-booking-actions">{booking.guestPhone && <a href={'https://wa.me/'+booking.guestPhone.replace(/\D/g,'')+'?text='+encodeURIComponent('Hello '+booking.guestName+', regarding your Haven House Hotel booking '+booking.id+'.')} target="_blank" rel="noreferrer">WhatsApp guest</a>}{booking.status !== 'cancelled' && booking.status !== 'paid' && <>{booking.status === 'pending' && !expired && <button disabled={busy} onClick={()=>updateStatus(booking,'confirmed')}>Confirm</button>}{booking.status === 'confirmed' && <button disabled={busy} onClick={()=>updateStatus(booking,'paid')}>Mark paid</button>}<button className="admin-cancel" disabled={busy} onClick={()=>updateStatus(booking,'cancelled')}>Cancel</button></>}</div>
        </article>;
      })}</div>}
      <p className="admin-footnote"><RefreshCw size={13}/> This dashboard listens to Firestore in real time. A pending hold expires after 30 minutes unless the team confirms it. Confirmed and paid stays keep their dates reserved until cancelled.</p>
    </main>
  </div>;
}
