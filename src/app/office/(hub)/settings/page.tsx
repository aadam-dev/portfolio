import { Send } from "lucide-react";
import { codeSource } from "@/lib/office/auth";
import { chatId, telegramConfigured } from "@/lib/office/telegram";
import { db, dbHealth } from "@/db";
import { pushKey, visitsOn } from "@/lib/office/notify";
import { testTelegram } from "../../actions";
import TelegramPanel, { ThisBrowser } from "../../TelegramPanel";
import DeviceAlerts from "../../ui/alerts/DeviceAlerts";
import CodeForm from "../../ui/CodeForm";
import { Note, Page, PageHead, Setting } from "../../ui/parts";
import { Setup } from "../../ui/Setup";

export const dynamic = "force-dynamic";

export default async function Settings({ searchParams }: { searchParams: Promise<{ test?: string; chat?: string }> }) {
  const { test, chat: chatNote } = await searchParams;
  const chat = telegramConfigured() ? await chatId() : null;
  const fromEnv = !!process.env.TELEGRAM_CHAT_ID?.trim();
  const health = await dbHealth();
  const store = await db();
  const [key, visits] = store ? await Promise.all([pushKey(store).catch(() => null), visitsOn(store).catch(() => true)]) : [null, true];
  const note = test ? (test === "sent" ? "Test sent to Telegram." : `Telegram test failed: ${test}`) : chatNote ? (chatNote === "saved" ? "Chat saved. Updates will go there." : `Chat not saved: ${chatNote}`) : null;
  return (
    <Page>
      <div className="max-w-[1040px]">
        <PageHead title="Settings">The sign-in code, where updates go, and what is connected.</PageHead>
        <div className="space-y-8 md:space-y-6">
          {note && <Note>{note}</Note>}
          <Setting title="Sign-in code" about="The code that opens the Office. Changing it signs out your other devices.">
            <CodeForm source={await codeSource()} />
          </Setting>
          <Setting title="Notifications" about="From the Office app itself, on each device you turn on.">
            <DeviceAlerts pushKey={key} visits={visits} />
          </Setting>
          <Setting title="Telegram updates" about="Messages to your phone about visits, plans, houses and leads.">
            <TelegramPanel token={telegramConfigured()} chat={chat} fromEnv={fromEnv} />
            {telegramConfigured() && chat && (
              <form action={testTelegram} className="mt-4">
                <button className="btn btn-line !h-11 !px-4 !text-[13px]">
                  <Send className="h-4 w-4" aria-hidden /> Send a test update
                </button>
              </form>
            )}
          </Setting>
          <Setting title="This browser" about="Keep your own visits out of the numbers.">
            <ThisBrowser />
          </Setting>
          <Setting title="Connections" about="What the site needs to run, and what is still missing.">
            <Setup tables={health.ok} chat={!!chat} />
          </Setting>
        </div>
      </div>
    </Page>
  );
}
