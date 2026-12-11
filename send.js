import webpush from "web-push";

export default async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") return res.status(200).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });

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

    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const { subscription, title, message, delaySeconds = 0 } = body;

    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ error: "Valid push subscription required." });
    }

    // Vercel Hobby 10s limit سے بچنے کے لیے 8.5 سیکنڈ ڈیلے (موبائل پر ~10 سیکنڈ میں پہنچے گا)
    const safeDelay = Math.min(Math.max(Number(delaySeconds) || 0, 0), 8.5);
    if (safeDelay > 0) {
      await new Promise((resolve) => setTimeout(resolve, safeDelay * 1000));
    }

    const payload = JSON.stringify({
      title: title || "FUEL TOKEN REMINDER",
      body: message || "آپ کا ٹائم ہو گیا ہے، فیول (پیٹرول) لے لیں!",
      icon: "/icon-192.png",
      data: { url: "/" },
    });

    await webpush.sendNotification(subscription, payload, { urgency: "high", TTL: 3600 });
    return res.status(200).json({ success: true });
  } catch (err) {
    return res.status(500).json({ error: err?.message || "Push failed" });
  }
};
