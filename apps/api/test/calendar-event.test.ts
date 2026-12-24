import { test } from "node:test";
import assert from "node:assert/strict";
import type { CalendarBooking } from "../src/modules/calendar-invites/booking-event.ts";

/** What goes into the calendar event and the "Google Takvim'e ekle" link. */
const event = await import("../src/modules/calendar-invites/booking-event.ts");
const { guestApproved } = await import("../src/lib/mail/templates/booking.ts");

const day = (v: string) => new Date(`${v}T00:00:00.000Z`);
const booking = (over: Partial<CalendarBooking> = {}): CalendarBooking => ({
  id: "cmbooking0001",
  status: "APPROVED",
  guestName: "Ayşe Deneme",
  guestEmail: "ayse@example.com",
  guestCount: 6,
  startDate: day("2027-06-12"),
  endDate: day("2027-06-12"),
  startTime: null,
  endTime: null,
  captainId: "8b0f5c4e-1111-4222-8333-944455550001",
  bookingPayment: null,
  boat: {
    title: "Mavi <b>Rüya</b>",
    latitude: 41.0763,
    longitude: 29.0444,
    owner: { email: "kaptan@example.com" },
    featureValues: [
      { featureKey: "city", value: "İstanbul" },
      { featureKey: "marina", value: "Bebek" },
      { featureKey: "country", value: "Türkiye" },
    ],
  },
  ...over,
});

test("without hours the event takes whole days, the end is the day after", () => {
  assert.deepEqual(event.eventTimes(booking()), { allDay: true, start: "2027-06-12", end: "2027-06-13" });
  assert.deepEqual(event.eventTimes(booking({ endDate: day("2027-06-30") })), { allDay: true, start: "2027-06-12", end: "2027-07-01" });
  const oneHour = booking({ startTime: "10:00" });
  assert.equal(event.eventTimes(oneHour).allDay, true);
  assert.match(event.googleEvent(oneHour, "GUEST", "a@example.com").description, /Saat: 10:00/);
});

test("with hours it is timed, in Istanbul time", () => {
  const e = event.googleEvent(booking({ startTime: "14:00", endTime: "18:30" }), "GUEST", "ayse@example.com");
  assert.deepEqual(e.start, { dateTime: "2027-06-12T14:00:00", date: null, timeZone: "Europe/Istanbul" });
  assert.deepEqual(e.end, { dateTime: "2027-06-12T18:30:00", date: null, timeZone: "Europe/Istanbul" });
});

test("a night tour ends the next day", () => {
  const night = event.eventTimes(booking({ startDate: day("2027-12-31"), endDate: day("2027-12-31"), startTime: "22:00", endTime: "02:00" }));
  assert.deepEqual(night, { allDay: false, start: "2027-12-31T22:00:00", end: "2028-01-01T02:00:00" });
  assert.equal(event.eventTimes(booking({ startTime: "20:00", endTime: "00:00" })).end, "2027-06-13T00:00:00");
  const twoDays = event.eventTimes(booking({ endDate: day("2027-06-13"), startTime: "22:00", endTime: "02:00" }));
  assert.equal(twoDays.end, "2027-06-13T02:00:00");
});

test("the captain sees the first name only: no surname, phone or e-mail", () => {
  const text = JSON.stringify(event.googleEvent(booking(), "CAPTAIN", "kaptan@example.com"));
  assert.match(text, /Ayşe/);
  assert.doesNotMatch(text, /Deneme|ayse@example\.com|telefon/i);
  const guest = event.googleEvent(booking(), "GUEST", "ayse@example.com");
  assert.deepEqual(guest.attendees, [{ email: "ayse@example.com" }]);
  assert.doesNotMatch(JSON.stringify(guest), /kaptan@example\.com/);
  assert.equal(guest.guestsCanSeeOtherGuests, false);
});

test("place, map, link, and the captain's text as text", () => {
  const e = event.googleEvent(booking(), "CAPTAIN", "kaptan@example.com");
  assert.equal(e.location, "Bebek, İstanbul, Türkiye");
  assert.match(e.description, /query=41\.0763,29\.0444/);
  assert.match(e.description, /\/rezervasyonlar/);
  assert.match(e.description, /Mavi &lt;b&gt;Rüya/);
  assert.match(e.description, /^Ödeme bekleniyor/);
  const paid = booking({ bookingPayment: { status: "PAID" } } as Partial<CalendarBooking>);
  assert.match(event.googleEvent(paid, "GUEST", "a@example.com").description, /^Kesinleşti/);
});

test("event ids: stable, different per recipient, in Google's alphabet", () => {
  const id = event.calendarEventId("b1", "CAPTAIN");
  assert.equal(id, event.calendarEventId("b1", "CAPTAIN"));
  assert.notEqual(id, event.calendarEventId("b1", "GUEST"));
  assert.match(id, /^[a-v0-9]{5,1024}$/);
});

test("the link opens the same event; other countries are left out", () => {
  const url = new URL(event.addToCalendarUrl(booking({ startTime: "22:00", endTime: "02:00" })));
  assert.equal(url.origin + url.pathname, "https://calendar.google.com/calendar/render");
  assert.equal(url.searchParams.get("dates"), "20270612T220000/20270613T020000");
  assert.equal(url.searchParams.get("ctz"), "Europe/Istanbul");
  assert.equal(new URL(event.addToCalendarUrl(booking())).searchParams.get("dates"), "20270612/20270613");
  assert.equal(event.isInTurkiye(booking()), true);
  const greek = booking();
  greek.boat.featureValues = [{ featureKey: "country", value: "Yunanistan" }];
  assert.equal(event.isInTurkiye(greek), false);
});

test("the approval e-mail carries the link with the hint next to it", () => {
  const data = { id: "cmbooking0001", rejectionNote: null, captainName: null, boatTitle: "Mavi Rüya", guestName: "Ayşe Deneme", guestCount: 6, startDate: day("2027-06-12"), endDate: day("2027-06-12"), startTime: null, endTime: null, rentalType: "DAILY", totalPrice: 5000, currency: "TRY", message: null } as unknown as Parameters<typeof guestApproved>[0];
  const mail = guestApproved({ ...data, calendarUrl: "https://calendar.google.com/calendar/render?action=TEMPLATE&dates=1/2" });
  assert.match(mail.html, /Takviminde görmüyorsan: <a href="https:\/\/calendar\.google\.com[^"]+"[^>]*>Google Takvim(&#39;|')e ekle/);
  assert.match(mail.text, /Takviminde görmüyorsan: Google Takvim'e ekle: https:\/\/calendar\.google\.com/);
  assert.doesNotMatch(guestApproved(data).html, /calendar\.google/);
});
