import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { readFileSync } from 'node:fs'
import { setDoc, doc, writeBatch, Timestamp, serverTimestamp } from 'firebase/firestore'
import { test, before, after } from 'node:test'

let env

before(async () => {
    env = await initializeTestEnvironment({
        projectId: 'etopade-rules-test',
        firestore: { rules: readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8088 },
    })
    await env.clearFirestore()
    await env.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore()
        await setDoc(doc(db, 'organisations/grace/pastors/p1'), { name: 'Pastor Test', active: true })
        await setDoc(doc(db, 'organisations/grace/availability/p1'), {
            weekdays: [1, 2, 3, 4, 5],
            slots: ['09:00'],
            blockedDates: [],
        })
    })
})

after(() => env.cleanup())

function localIso(d) {
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${d.getFullYear()}-${m}-${day}`
}

function nextDate(jsDay) {
    const d = new Date()
    d.setDate(d.getDate() + 7)
    while (d.getDay() !== jsDay) d.setDate(d.getDate() + 1)
    return d
}

function tryBook(jsDay) {
    const d = nextDate(jsDay)
    const date = localIso(d)
    const id = `booking-${jsDay}-12345678`
    const holdId = `p1_${date}_09-00`
    const db = env.unauthenticatedContext().firestore()
    const batch = writeBatch(db)
    batch.set(doc(db, `organisations/grace/slotHolds/${holdId}`), {
        pastorId: 'p1',
        date,
        slot: '09:00',
        status: 'pending',
        bookingId: id,
    })
    batch.set(doc(db, `organisations/grace/bookings/${id}`), {
        pastorId: 'p1',
        appointmentTypeId: '33333333-3333-4333-8333-333333333333',
        visitorName: 'Test Visitor',
        visitorEmail: 'v@example.com',
        visitorPhone: null,
        contactMethod: 'email',
        meetingMode: 'physical',
        date,
        slot: '09:00',
        scheduledFor: Timestamp.fromDate(new Date(`${date}T09:00:00`)),
        status: 'pending',
        notes: null,
        bookingReference: 'ABCDEF123456',
        createdAt: serverTimestamp(),
        holdId,
    })
    return batch.commit()
}

test('Monday is bookable', () => assertSucceeds(tryBook(1)))
test('Sunday is rejected', () => assertFails(tryBook(0)))
test('Saturday is rejected', () => assertFails(tryBook(6)))