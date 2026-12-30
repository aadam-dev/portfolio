import { redirect } from "next/navigation";
import { Lock } from "lucide-react";
import { signedIn } from "@/lib/office/auth";
import { look } from "@/lib/office/look";
import { SignedOut } from "../ui/alerts/Live";
import Mark from "@/components/site/Mark";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function Login() {
  if (await signedIn()) redirect("/office");
  const { mode } = await look();
  return (
    <main data-mode={mode} className="office o-desk theme-fixed relative grid min-h-[100dvh] place-items-center overflow-hidden px-4 py-10 text-[var(--foreground)]">
      <SignedOut />
      <div aria-hidden className="o-world pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
      <div className="relative w-full max-w-[380px]">
        <div className="rounded-[28px] bg-[var(--o-panel)] p-2 shadow-[var(--o-shadow-3)]">
          <div className="flex items-center gap-3.5 px-4 pb-5 pt-4">
            <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-[#121110] text-[#f2eee6]"><Mark size={28} accent="#ff5b1f" /></span>
            <div>
              <h1 className="text-[28px] font-normal leading-none tracking-[-0.035em]">Office</h1>
              <p className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-[var(--ink-3)]">
                <Lock className="h-3 w-3" aria-hidden /> Private. Enter your code.
              </p>
            </div>
          </div>
          <LoginForm />
        </div>
        <p className="mx-auto mt-5 max-w-[320px] text-center text-[12px] leading-relaxed text-[var(--ink-3)]">Five wrong codes lock sign-in for 15 minutes. Signing in also stops this browser from being counted as a visitor.</p>
      </div>
    </main>
  );
}
