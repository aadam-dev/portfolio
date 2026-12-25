import { cookies } from "next/headers";

/** How this browser likes the Office: read on the server, so the page never flashes the other look. */
export const MODE_COOKIE = "office_look";
export const MENU_COOKIE = "office_menu";
export type Mode = "light" | "dark";
export async function look(): Promise<{ mode: Mode; menu: boolean }> {
  const c = await cookies();
  return { mode: c.get(MODE_COOKIE)?.value === "dark" ? "dark" : "light", menu: c.get(MENU_COOKIE)?.value !== "closed" };
}
