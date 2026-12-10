const webpush = require("web-push");

module.exports = async (req, res) => {
  // CORS Headers
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const publicKey = process.env.VAPID_PUBLIC_KEY || "";
    const privateKey = process.env.VAPID_PRIVATE_KEY || "";
    const subject = process.env.VAPID_SUBJECT || "mailto:admin@fueltoken.app";

    if (!publicKey || !privateKey) {
      return res.status(500).json({
        error: "Vercel Environment Variables میں VAPID_PUBLIC_KEY اور VAPID_PRIVATE_KEY سیٹ نہیں ہیں۔",
      });
    }

    webpush.setVapidDetails(subject, publicKey, privateKey);

    // Safe body parsing (prevents undefined error)
    const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
    const { subscription, title, message, url } = body;

    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ error: "Valid push subscription is required." });
    }

    const payload = JSON.stringify({
      title: title || "FUEL TOKEN REMINDER",
      body: message || "آج آپ نے فیول ٹوکن حاصل کرنا ہے۔",
      icon: "/icon-192.png",
      data: { url: url || "/" },
    });

    await webpush.sendNotification(subscription, payload);
    return res.status(200).json({ success: true, message: "Notification sent!" });
  } catch (err) {
    console.error("Push Error:", err);
    return res.status(500).json({
      error: err?.message || "Failed to send notification",
    });
  }
};
