// Read-only "salon owner view" for demo pages (public/owner-view.js).
// Shows a day's bookings so a prospect can book in the chat and watch it arrive.
// No password, so it never returns a customer's name, mobile, notes or photos.
// Each booking carries a one-way hash of its reference: the visitor's browser
// hashes the references it booked itself and shows those names from its own memory.
// Real clients use the password-protected /admin.html instead.
import { createHash } from "node:crypto";
import { findBusiness } from "../businesses.mjs";
import { isDate, addDays, nowIn, staffName, toMin, fromMin } from "../booking/calendar.mjs";
import { listBookings } from "../booking/store.mjs";
import { json } from "../booking/http.mjs";

export const refHash = (biz, id) => createHash("sha256").update(`${biz}:${id}`).digest("hex").slice(0, 16);

export default async (req) => {
  if (req.method !== "GET") return json(405, { error: "Use GET." });
  const url = new URL(req.url);
  const key = String(url.searchParams.get("b") || "").toLowerCase();
  const business = findBusiness(key);
  if (!business?.booking || business.ownerView === false) return json(404, { error: "No owner view for this business." });

  const now = nowIn(business.timezone);
  const today = now.date;
  const date = url.searchParams.get("date") || today;
  const maxAhead = business.booking.daysAhead || 30;
  if (!isDate(date) || date < addDays(today, -7) || date > addDays(today, maxAhead)) {
    return json(400, { error: "Choose a date from the last week up to " + maxAhead + " days ahead." });
  }

  const named = !!business.booking.stylists?.length;
  const bookings = (await listBookings(key, date)).map(b => ({
    h: refHash(key, b.id),
    time: b.time,
    end: fromMin(toMin(b.time) + (b.minutes || 0)),
    service: b.service,
    staff: staffName(business, b.staff),
    price: b.price || "",
    status: b.status,
    source: b.source,                 // chat, whatsapp or owner
    free: !!b.redoOf,
    moved: !!b.rescheduledFrom,
    createdAt: b.createdAt,
  }));

  return json(200, {
    name: business.name, date, today, now: fromMin(now.minutes), prospect: !!business.prospect,
    staffLabel: business.booking.staffLabel || "Staff", named, bookings,
  });
};

export const config = { path: "/api/demo-bookings" };
