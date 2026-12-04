import Link from "next/link";
import { requireProfile } from "@/lib/auth";
import { MainNav, AdminSubnav } from "@/components/nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await requireProfile();
  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-line bg-panel">
        <div className="mx-auto max-w-6xl px-4 h-14 flex items-center gap-6">
          <Link href="/" className="font-semibold text-navy">
            GrantBridge
          </Link>
          <MainNav />
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-muted">
              {profile.email} · <span className="font-mono text-xs uppercase">{profile.role}</span>
            </span>
            <form action="/auth/signout" method="post">
              <button className="text-navy underline">Sign out</button>
            </form>
          </div>
        </div>
      </header>
      <AdminSubnav isAdmin={profile.role === "admin"} />
      <main className="mx-auto w-full max-w-6xl px-4 py-8 flex-1">{children}</main>
      <footer className="border-t border-line text-xs text-muted px-4 py-3 text-center">
        I-LEAD GrantBridge · QuickBooks is read, never written ·{" "}
        <a href="mailto:dc@i-leadusa.org?subject=GrantBridge%20support" className="text-navy underline">Support</a> ·{" "}
        <Link href="/legal/terms" className="underline">Terms</Link> · <Link href="/legal/privacy" className="underline">Privacy</Link>
      </footer>
    </div>
  );
}
