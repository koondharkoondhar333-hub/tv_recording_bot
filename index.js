import "dotenv/config";
import { Telegraf, Markup } from "telegraf";
import { startRecording, isRecording } from "./recorder.js";

const token = process.env.BOT_TOKEN;
if (!token) throw new Error("BOT_TOKEN is missing. Copy .env.example to .env and set it.");

const bot = new Telegraf(token);
const requiredChannels = (process.env.REQUIRED_CHANNELS || "")
  .split(",").map(x => x.trim()).filter(Boolean);

const channels = [
  { id: "pogo", name: "Pogo", url: process.env.POGO_STREAM_URL },
  { id: "other", name: "Other channel", url: process.env.OTHER_STREAM_URL }
].filter(c => Boolean(c.url));

const durations = [5, 10, 15, 20, 30, 45, 60, 90, 120];
const selections = new Map();

async function joined(userId) {
  for (const channel of requiredChannels) {
    try {
      const m = await bot.telegram.getChatMember(channel, userId);
      if (["left", "kicked"].includes(m.status) ||
          (m.status === "restricted" && !m.is_member)) return false;
    } catch (e) {
      console.error("Membership check failed for", channel, e.message);
      return false; // bot must be admin/member in each required channel
    }
  }
  return true;
}

async function showJoin(ctx) {
  const rows = requiredChannels.map(c => [{
    text: `Join ${c}`,
    url: `https://t.me/${c.replace("@", "")}`
  }]);
  rows.push([{ text: "✅ Verify", callback_data: "verify" }]);
  return ctx.reply("Bot use karne se pehle required channels join karein:", {
    reply_markup: { inline_keyboard: rows }
  });
}

async function gate(ctx) {
  if (await joined(ctx.from.id)) return true;
  await showJoin(ctx);
  return false;
}

bot.start(async ctx => {
  if (!(await gate(ctx))) return;
  await ctx.reply("📺 TV Recording Bot", Markup.inlineKeyboard([
    [Markup.button.callback("🎬 Recording", "record")],
    [Markup.button.callback("👤 My Account", "account")]
  ]));
});

bot.action("verify", async ctx => {
  await ctx.answerCbQuery();
  if (!(await joined(ctx.from.id))) return ctx.reply("❌ Pehle sab required channels join karein.");
  await ctx.reply("✅ Membership verified. /start dabayein.");
});

bot.action("record", async ctx => {
  await ctx.answerCbQuery();
  if (!(await gate(ctx))) return;
  if (!channels.length) return ctx.reply("Admin ne abhi koi authorized stream configure nahi ki.");
  const rows = channels.map(c => [Markup.button.callback(c.name, `ch:${c.id}`)]);
  await ctx.reply("📺 Channel select karein:", Markup.inlineKeyboard(rows));
});

bot.action(/^ch:(.+)$/, async ctx => {
  await ctx.answerCbQuery();
  if (!(await gate(ctx))) return;
  const ch = channels.find(c => c.id === ctx.match[1]);
  if (!ch) return ctx.reply("Channel unavailable.");
  selections.set(ctx.from.id, ch.id);
  const rows = durations.map(n => [Markup.button.callback(`${n} minutes`, `dur:${n}`)]);
  await ctx.reply(`Selected: ${ch.name}\nRecording duration select karein:`,
    Markup.inlineKeyboard(rows));
});

bot.action(/^dur:(\d+)$/, async ctx => {
  await ctx.answerCbQuery();
  if (!(await gate(ctx))) return;
  const minutes = Number(ctx.match[1]);
  if (!durations.includes(minutes)) return ctx.reply("Invalid duration.");
  const id = selections.get(ctx.from.id);
  const ch = channels.find(c => c.id === id);
  if (!ch) return ctx.reply("Pehle channel select karein.");
  if (isRecording(ctx.from.id)) return ctx.reply("Aapki ek recording pehle se chal rahi hai.");

  await ctx.reply(`⏺ ${ch.name} recording shuru ho rahi hai (${minutes} min).`);
  try {
    const result = await startRecording({
      userId: ctx.from.id,
      streamUrl: ch.url,
      minutes
    });
    if (result.sizeMb > Number(process.env.MAX_TELEGRAM_MB || 49)) {
      await ctx.reply(
        `Recording complete (${result.sizeMb} MB), lekin Telegram Bot API upload limit ke andar nahi hai. ` +
        "Is setup mein badi file automatically send nahi ho sakti."
      );
      return;
    }
    await ctx.replyWithDocument(
      { source: result.path },
      { caption: `✅ ${ch.name} recording complete — ${minutes} minutes` }
    );
  } catch (e) {
    console.error(e);
    await ctx.reply(`❌ Recording failed: ${e.message}`);
  }
});

bot.action("account", async ctx => {
  await ctx.answerCbQuery();
  await ctx.reply(`Telegram ID: ${ctx.from.id}`);
});

bot.catch((err) => console.error("Bot error:", err));
bot.launch();
console.log("TV recording bot started.");

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
