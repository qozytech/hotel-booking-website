const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, Timestamp, FieldValue } = require('firebase-admin/firestore');

initializeApp();
const db = getFirestore();
const REGION = 'us-central1';
const HOLD_MINUTES = 30;
const MAX_NIGHTS = 30;

const ROOM_CATALOG = {
  '1': { name: 'Deluxe Garden Room', price: 85000, guests: 2 },
  '2': { name: 'Executive Suite', price: 145000, guests: 2 },
  '3': { name: 'Family Residence', price: 180000, guests: 4 },
};

function fail(code, message) {
  throw new HttpsError(code, message);
}

function parseStay(checkIn, checkOut, requireFuture = true) {
  if (typeof checkIn !== 'string' || typeof checkOut !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(checkIn) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(checkOut)) {
    fail('invalid-argument', 'Choose valid check-in and check-out dates.');
  }
  const start = Date.parse(checkIn + 'T00:00:00.000Z');
  const end = Date.parse(checkOut + 'T00:00:00.000Z');
  if (!Number.isFinite(start) || !Number.isFinite(end) ||
      new Date(start).toISOString().slice(0, 10) !== checkIn ||
      new Date(end).toISOString().slice(0, 10) !== checkOut || end <= start) {
    fail('invalid-argument', 'Check-out must be after check-in.');
  }
  const nights = Math.round((end - start) / 86400000);
  if (nights > MAX_NIGHTS) fail('invalid-argument', 'Online reservations are limited to 30 nights.');
  const todayInLagos = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());
  if (requireFuture && checkIn < todayInLagos) fail('invalid-argument', 'Check-in cannot be in the past.');
  const dates = [];
  for (let index = 0; index < nights; index += 1) {
    dates.push(new Date(start + index * 86400000).toISOString().slice(0, 10));
  }
  return { nights, dates };
}

function lockId(roomId, date) {
  return roomId + '_' + date;
}

function activeLock(lock, now) {
  if (!lock) return false;
  if (lock.status === 'confirmed' || lock.status === 'paid') return true;
  return lock.expiresAt && lock.expiresAt.toMillis() > now;
}

exports.createBooking = onCall({ region: REGION, maxInstances: 10 }, async request => {
  const data = request.data || {};
  const guestName = typeof data.guestName === 'string' ? data.guestName.trim() : '';
  const guestPhone = typeof data.guestPhone === 'string' ? data.guestPhone.trim() : '';
  const roomId = String(data.roomId || '');
  const room = ROOM_CATALOG[roomId];

  if (guestName.length < 2 || guestName.length > 100) {
    fail('invalid-argument', 'Enter your full name.');
  }
  if (!/^\+?[0-9 ()-]{7,20}$/.test(guestPhone)) {
    fail('invalid-argument', 'Enter a valid phone number.');
  }
  if (!room) fail('invalid-argument', 'That room is not available for online booking.');
  if (!Number.isInteger(data.guests) || data.guests < 1 || data.guests > room.guests) {
    fail('invalid-argument', 'The guest count is not valid for this room.');
  }

  const { nights, dates } = parseStay(data.checkIn, data.checkOut);
  const total = room.price * nights;
  const holdExpiresAt = Timestamp.fromMillis(Date.now() + HOLD_MINUTES * 60 * 1000);
  const bookingRef = db.collection('bookings').doc();
  const lockRefs = dates.map(date => db.collection('roomLocks').doc(lockId(roomId, date)));

  await db.runTransaction(async transaction => {
    const lockSnapshots = await Promise.all(lockRefs.map(ref => transaction.get(ref)));
    const now = Date.now();
    const conflict = lockSnapshots.find(snapshot => snapshot.exists && activeLock(snapshot.data(), now));
    if (conflict) fail('already-exists', 'This room has just been requested or confirmed for some of those dates. Please choose different dates.');

    transaction.create(bookingRef, {
      guestName,
      guestPhone,
      roomId,
      roomName: room.name,
      roomPrice: room.price,
      checkIn: data.checkIn,
      checkOut: data.checkOut,
      guests: data.guests,
      nights,
      total,
      status: 'pending',
      createdAt: FieldValue.serverTimestamp(),
      holdExpiresAt,
    });

    dates.forEach((date, index) => {
      transaction.set(lockRefs[index], {
        bookingId: bookingRef.id,
        roomId,
        date,
        status: 'pending',
        expiresAt: holdExpiresAt,
      });
    });
  });

  return {
    bookingId: bookingRef.id,
    total,
    nights,
    holdExpiresAt: holdExpiresAt.toDate().toISOString(),
  };
});

exports.updateBookingStatus = onCall({ region: REGION, maxInstances: 10 }, async request => {
  if (!request.auth) fail('unauthenticated', 'Please sign in as a hotel administrator.');
  const adminSnap = await db.collection('admins').doc(request.auth.uid).get();
  if (!adminSnap.exists || request.auth.token.email_verified !== true) {
    fail('permission-denied', 'You are not authorized to manage hotel bookings.');
  }

  const bookingId = typeof request.data?.bookingId === 'string' ? request.data.bookingId : '';
  const nextStatus = request.data?.status;
  if (!bookingId || !['confirmed', 'paid', 'cancelled'].includes(nextStatus)) {
    fail('invalid-argument', 'Choose a valid booking and status.');
  }

  const bookingRef = db.collection('bookings').doc(bookingId);
  await db.runTransaction(async transaction => {
    const bookingSnap = await transaction.get(bookingRef);
    if (!bookingSnap.exists) fail('not-found', 'This booking no longer exists.');
    const booking = bookingSnap.data();
    if (booking.status === 'cancelled') fail('failed-precondition', 'This booking has already been cancelled.');
    if (nextStatus === 'paid' && !['confirmed', 'paid'].includes(booking.status)) {
      fail('failed-precondition', 'Confirm the reservation before marking it as paid.');
    }

    const { dates } = parseStay(booking.checkIn, booking.checkOut, false);
    const lockRefs = dates.map(date => db.collection('roomLocks').doc(lockId(booking.roomId, date)));
    const lockSnapshots = await Promise.all(lockRefs.map(ref => transaction.get(ref)));

    if (nextStatus === 'confirmed' || nextStatus === 'paid') {
      const missingLock = lockSnapshots.some(snapshot => !snapshot.exists || snapshot.data().bookingId !== bookingId || !activeLock(snapshot.data(), Date.now()));
      if (missingLock) fail('failed-precondition', 'This temporary hold has expired or the dates have been released. Ask the guest to submit a new request.');
    }

    transaction.update(bookingRef, {
      status: nextStatus,
      statusUpdatedAt: FieldValue.serverTimestamp(),
      statusUpdatedBy: request.auth.uid,
    });

    lockRefs.forEach((ref, index) => {
      const snapshot = lockSnapshots[index];
      if (!snapshot.exists || snapshot.data().bookingId !== bookingId) return;
      if (nextStatus === 'cancelled') {
        transaction.delete(ref);
      } else {
        transaction.update(ref, { status: nextStatus, expiresAt: null });
      }
    });
  });

  return { success: true, bookingId, status: nextStatus };
});
