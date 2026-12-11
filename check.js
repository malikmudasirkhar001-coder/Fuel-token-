import webpush from "web-push";

const FIREBASE_DB_URL = "https://decision-b42a6-default-rtdb.firebaseio.com";

export default async (req, res) => {
  try {
    const publicKey =
      process.env.VAPID_PUBLIC_KEY ||
      "BELyWEsR-cIw4PquBxuWwdvhVTwgN-dfWMWILSOi4fah8Xeqxc91Fon2HDB_CCia9ZCYbqzGE3i3ym-Y7dU6wdA";
    const privateKey =
      process.env.VAPID_PRIVATE_KEY ||
      "8nvjyWadppFaQAaLUp32RyUBrPwqCXU525TtWD5jl-w";
    const subject =
      process.env.VAPID_SUBJECT || "mailto:malikayesha4191@gmail.com";

    webpush.setVapidDetails(subject, publicKey, privateKey);

    // Firebase سے تمام محفوظ ریمائنڈرز لانا
    const dbRes = await fetch(`${FIREBASE_DB_URL}/fuel_reminders.json`);
    const reminders = await dbRes.json();
    if (!dbRes.ok) throw new Error("Firebase: " + (reminders?.error || dbRes.status));

    if (!reminders) {
      return res.status(200).json({ checked: 0, sent: 0 });
    }

    const nowMs = Date.now();
    let sentCount = 0;

    for (const [id, r] of Object.entries(reminders)) {
      if (r && !r.sent && r.scheduledUtcMs <= nowMs && r.subscription?.endpoint) {
        const payload = JSON.stringify({
          title: "⛽ Fuel Token",
          body: `گاڑی ${r.vehicleNumber}: آج فیول ٹوکن لینا ہے\n${r.providerName} | ${r.reminderTime}`,
          tag: id,
          icon: "/icon-192.png",
          data: { url: "/" },
        });

        try {
          await webpush.sendNotification(r.subscription, payload, { urgency: "high", TTL: 86400 });
          // ڈپلیکیٹ نوٹیفکیشن روکنے کے لیے Firebase میں sent: true کر دیں
          await fetch(`${FIREBASE_DB_URL}/fuel_reminders/${id}.json`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ sent: true, sentAt: new Date().toISOString() }),
          });
          sentCount++;
        } catch (pushErr) {
          console.error("Push error for", id, pushErr?.message);
        }
      }
    }

    return res.status(200).json({ success: true, sent: sentCount });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Cron check failed" });
  }
};
