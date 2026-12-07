// Free times for one service on one day, optionally with one stylist.
// Used by the stylist buttons in the chat's time picker. No AI involved.
import { findBusiness } from "../businesses.mjs";
import { findService, findStylist, staffFor, staffName, nowIn, dateProblem } from "../booking/calendar.mjs";
import { availability } from "../booking/store.mjs";
import { json, publicTimes } from "../booking/http.mjs";
import { t, langOf } from "../booking/i18n.mjs";

export default async (req) => {
  if (req.method !== "GET") return json(405, { error: "Use GET." });
  const q = new URL(req.url).searchParams;
  const lang = langOf(q.get("lang"));
  const key = String(q.get("b") || "glow-studio").toLowerCase();
  const business = findBusiness(key);
  if (!business?.booking) return json(404, { error: t(lang, "notAvailable") });

  const service = findService(business, q.get("service"));
  if (!service) return json(400, { error: t(lang, "chooseService") });
  const date = String(q.get("date") || "");
  const now = nowIn(business.timezone);
  const problem = dateProblem(business, date, now, lang);
  if (problem) return json(400, { error: problem });

  let stylist = -1;
  if (q.get("stylist")) {
    stylist = findStylist(business, q.get("stylist"));
    if (stylist < 0 || !staffFor(business, service).includes(stylist)) return json(400, { error: t(lang, "invalid") });
  }
  const times = publicTimes(await availability(key, business, service, date, now, stylist));
  return json(200, { date, times, stylist: stylist >= 0 ? staffName(business, stylist) : null });
};

export const config = { path: "/api/slots" };
