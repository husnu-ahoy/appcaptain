import { test } from "node:test";
import assert from "node:assert/strict";
import {
  BookingStatus,
  bookingForCaptain,
  conversationForCaptain,
  guestContactVisible,
  type BookingDTO,
  type GuestConversationDTO,
} from "../src/index";

/** The captain learns a guest's phone and e-mail only with a standing booking. Everyone here is made up. */

const booking = (status: BookingStatus) =>
  ({ id: "b1", status, guestName: "Ayşe Deneme", guestEmail: "ayse@example.com", guestPhone: "0532 000 00 00" }) as BookingDTO;

const conversation = (status: BookingStatus | null) =>
  ({
    id: "c1",
    guestName: "Ayşe Deneme",
    guestEmail: "ayse@example.com",
    booking: status ? { id: "b1", status, startDate: "2030-06-01", endDate: "2030-06-01" } : null,
  }) as GuestConversationDTO;

test("only a standing booking shows the guest's contact", () => {
  const shown = Object.values(BookingStatus).filter(guestContactVisible);
  assert.deepEqual(shown.sort(), [BookingStatus.APPROVED, BookingStatus.COMPLETED].sort());
  assert.equal(guestContactVisible(null), false);
  assert.equal(guestContactVisible(undefined), false);
  assert.equal(guestContactVisible("SOMETHING_NEW"), false, "an unknown status hides, never shows");
});

test("a booking handed to the captain carries phone and e-mail only when it stands", () => {
  for (const status of Object.values(BookingStatus)) {
    const seen = bookingForCaptain(booking(status));
    const visible = status === BookingStatus.APPROVED || status === BookingStatus.COMPLETED;
    assert.deepEqual(
      [seen.guestEmail, seen.guestPhone, seen.guestContactVisible],
      visible ? ["ayse@example.com", "0532 000 00 00", true] : [null, null, false],
      status
    );
    assert.equal(seen.guestName, "Ayşe Deneme", "the name is always there");
    assert.ok(visible || !JSON.stringify(seen).includes("ayse@example.com"), `${status}: nothing else leaks the address`);
  }
});

test("a conversation shows the guest's e-mail only with its standing booking", () => {
  assert.equal(conversationForCaptain(conversation(null)).guestEmail, null, "a question before any booking");
  assert.equal(conversationForCaptain(conversation(BookingStatus.PENDING)).guestEmail, null);
  assert.equal(conversationForCaptain(conversation(BookingStatus.OFFERED)).guestEmail, null);
  assert.equal(conversationForCaptain(conversation(BookingStatus.CANCELLED)).guestEmail, null);
  assert.equal(conversationForCaptain(conversation(BookingStatus.APPROVED)).guestEmail, "ayse@example.com");
  assert.equal(conversationForCaptain(conversation(BookingStatus.COMPLETED)).guestEmail, "ayse@example.com");
});
