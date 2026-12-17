// Принимает заявку с формы сайта и отправляет её в Telegram.
// Нужны переменные окружения на Vercel:
//   TELEGRAM_BOT_TOKEN — токен бота от @BotFather
//   TELEGRAM_CHAT_ID   — ID чата, куда присылать заявки (ваш ID или ID группы)

const FIELDS = {
  name: ["Клиент", 120],
  phone: ["Телефон", 40],
  region: ["Область", 60],
  crop: ["Культура", 60],
  volume: ["Объём, т", 20],
  message: ["Комментарий", 1500],
};

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Используйте POST" });
  }

  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return res.status(503).json({ error: "Отправка заявок ещё не настроена." });
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};

  // Скрытое поле-ловушка: люди его не видят, а спам-боты заполняют.
  if (str(body.website, 200)) return res.status(200).json({ ok: true });

  const data = {};
  for (const [key, [, max]] of Object.entries(FIELDS)) data[key] = str(body[key], max);

  if (!data.name || !data.phone) {
    return res.status(400).json({ error: "Укажите имя и телефон." });
  }
  if ((data.phone.match(/\d/g) || []).length < 6) {
    return res.status(400).json({ error: "Проверьте номер телефона." });
  }

  const lines = ["🌾 Новая заявка с сайта"];
  for (const [key, [label]] of Object.entries(FIELDS)) {
    if (data[key]) lines.push(`${label}: ${data[key]}`);
  }
  lines.push("", new Date().toLocaleString("ru-RU", { timeZone: "Asia/Almaty" }) + " (Алматы)");

  try {
    const tg = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: lines.join("\n"), disable_web_page_preview: true }),
    });
    if (!tg.ok) {
      const info = await tg.json().catch(() => ({}));
      console.error("Telegram error", tg.status, info.description);
      return res.status(502).json({ error: "Не удалось отправить заявку." });
    }
    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Telegram request failed", err.message);
    return res.status(502).json({ error: "Не удалось отправить заявку." });
  }
}
