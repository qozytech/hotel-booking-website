import { collection, doc, getDoc, onSnapshot, query, orderBy } from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { db } from './firebase';

const functions = getFunctions(undefined, 'us-central1');

export function dateRange(checkIn, checkOut) {
  const start = new Date(checkIn + 'T12:00:00');
  const end = new Date(checkOut + 'T12:00:00');
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
    throw new Error('Choose a valid check-in and check-out date.');
  }
  const nights = Math.round((end - start) / 86400000);
  if (nights > 30) throw new Error('Stays can be up to 30 nights online. Contact the hotel for a longer stay.');
  const dates = [];
  for (let i = 0; i < nights; i += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    dates.push(day.toISOString().slice(0, 10));
  }
  return { nights, dates };
}

export function lockDocumentId(roomId, date) {
  return roomId + '_' + date;
}

function lockIsActive(lock, now = Date.now()) {
  if (!lock) return false;
  if (lock.status === 'confirmed' || lock.status === 'paid') return true;
  return lock.expiresAt?.toMillis?.() > now;
}

export async function getRoomAvailability(rooms, checkIn, checkOut) {
  if (!db) throw new Error('The booking database is not configured yet.');
  const { dates } = dateRange(checkIn, checkOut);
  const results = await Promise.all(rooms.map(async room => {
    const refs = dates.map(date => doc(db, 'roomLocks', lockDocumentId(room.id, date)));
    const locks = await Promise.all(refs.map(ref => getDoc(ref)));
    return [room.id, locks.some(snap => snap.exists() && lockIsActive(snap.data()))];
  }));
  return Object.fromEntries(results);
}

export async function createBooking({ room, guestName, guestPhone, checkIn, checkOut, guests }) {
  if (!db) throw new Error('The booking database is not configured yet.');
  const cleanName = guestName.trim();
  const cleanPhone = guestPhone.trim();
  if (cleanName.length < 2 || cleanName.length > 100) throw new Error('Enter your full name.');
  if (!/^\+?[0-9 ()-]{7,20}$/.test(cleanPhone)) throw new Error('Enter a valid phone number.');
  if (!Number.isInteger(guests) || guests < 1 || guests > room.guests) throw new Error('The guest count is not valid for this room.');
  dateRange(checkIn, checkOut);
  try {
    const call = httpsCallable(functions, 'createBooking');
    const result = await call({
      guestName: cleanName,
      guestPhone: cleanPhone,
      roomId: room.id,
      checkIn,
      checkOut,
      guests,
    });
    return result.data;
  } catch (error) {
    if (error.code === 'functions/already-exists') {
      throw new Error(error.message || 'This room is not available for those dates. Please choose another date.');
    }
    throw new Error(error.message || 'The booking request could not be saved. Please try again.');
  }
}

export function subscribeToBookings(onRows, onError) {
  if (!db) throw new Error('The booking database is not configured yet.');
  const bookingsQuery = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'));
  return onSnapshot(bookingsQuery, snapshot => {
    onRows(snapshot.docs.map(item => ({ id: item.id, ...item.data() })));
  }, onError);
}

export async function changeBookingStatus(bookingId, nextStatus) {
  if (!['confirmed', 'paid', 'cancelled'].includes(nextStatus)) {
    throw new Error('Choose a valid booking status.');
  }
  const call = httpsCallable(functions, 'updateBookingStatus');
  const result = await call({ bookingId, status: nextStatus });
  return result.data;
}
