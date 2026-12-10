import {
  collection, doc, getDoc, onSnapshot, query, orderBy, runTransaction,
  serverTimestamp, Timestamp,
} from 'firebase/firestore';
import { db } from './firebase';

const HOLD_MINUTES = 30;
const MAX_NIGHTS = 30;

export function dateRange(checkIn, checkOut) {
  const start = new Date(checkIn + 'T12:00:00');
  const end = new Date(checkOut + 'T12:00:00');
  if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) {
    throw new Error('Choose a valid check-in and check-out date.');
  }
  const nights = Math.round((end - start) / 86400000);
  if (nights > MAX_NIGHTS) throw new Error(`Stays can be up to ${MAX_NIGHTS} nights online. Contact the hotel for a longer stay.`);
  const dates = [];
  for (let i = 0; i < nights; i += 1) {
    const day = new Date(start);
    day.setDate(start.getDate() + i);
    dates.push(day.toISOString().slice(0, 10));
  }
  return { nights, dates };
}

export function lockDocumentId(roomId, date) {
  return `${roomId}_${date}`;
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
  const { nights, dates } = dateRange(checkIn, checkOut);
  const total = room.price * nights;
  const bookingRef = doc(collection(db, 'bookings'));
  const expiresAt = Timestamp.fromMillis(Date.now() + HOLD_MINUTES * 60 * 1000);
  const lockRefs = dates.map(date => doc(db, 'roomLocks', lockDocumentId(room.id, date)));

  await runTransaction(db, async tx => {
    const lockSnaps = await Promise.all(lockRefs.map(ref => tx.get(ref)));
    const conflict = lockSnaps.find(snap => snap.exists() && lockIsActive(snap.data()));
    if (conflict) {
      throw new Error('Sorry, this room has just been reserved for some or all of those dates. Please choose different dates.');
    }

    tx.set(bookingRef, {
      guestName: cleanName,
      guestPhone: cleanPhone,
      roomId: room.id,
      roomName: room.name,
      roomPrice: room.price,
      checkIn,
      checkOut,
      guests,
      nights,
      total,
      status: 'pending',
      createdAt: serverTimestamp(),
      holdExpiresAt: expiresAt,
    });

    dates.forEach((date, index) => {
      tx.set(lockRefs[index], {
        bookingId: bookingRef.id,
        roomId: room.id,
        date,
        status: 'pending',
        expiresAt,
      });
    });
  });

  return { bookingId: bookingRef.id, total, nights, expiresAt };
}

export function subscribeToBookings(onRows, onError) {
  if (!db) throw new Error('The booking database is not configured yet.');
  const bookingsQuery = query(collection(db, 'bookings'), orderBy('createdAt', 'desc'));
  return onSnapshot(bookingsQuery, snapshot => {
    onRows(snapshot.docs.map(item => ({ id: item.id, ...item.data() })));
  }, onError);
}

export async function changeBookingStatus(bookingId, nextStatus) {
  if (!db) throw new Error('The booking database is not configured yet.');
  if (!['confirmed', 'paid', 'cancelled'].includes(nextStatus)) {
    throw new Error('Choose a valid booking status.');
  }
  const bookingRef = doc(db, 'bookings', bookingId);
  await runTransaction(db, async tx => {
    const bookingSnap = await tx.get(bookingRef);
    if (!bookingSnap.exists()) throw new Error('This booking no longer exists.');
    const booking = bookingSnap.data();
    if (booking.status === 'cancelled') throw new Error('This booking has already been cancelled.');
    const { dates } = dateRange(booking.checkIn, booking.checkOut);
    const lockRefs = dates.map(date => doc(db, 'roomLocks', lockDocumentId(booking.roomId, date)));
    const lockSnaps = await Promise.all(lockRefs.map(ref => tx.get(ref)));

    tx.update(bookingRef, {
      status: nextStatus,
      statusUpdatedAt: serverTimestamp(),
    });
    lockRefs.forEach((ref, index) => {
      const lockSnap = lockSnaps[index];
      if (!lockSnap.exists() || lockSnap.data().bookingId !== bookingId) return;
      if (nextStatus === 'cancelled') {
        tx.delete(ref);
      } else {
        tx.update(ref, {
          status: nextStatus,
          expiresAt: null,
        });
      }
    });
  });
}
