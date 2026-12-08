import Link from "next/link";
import { requireAdmin } from "@/lib/supabase-server";
import SignOutButton from "@/components/SignOutButton";

// All pages under this layout are admin-only. requireAdmin() re-verifies
// the admin on the server for every request (in addition to the
// middleware gate), so no admin page can render for a non-admin.
export const dynamic = "force-dynamic";

const NAV = [
  { href: "/", label: "Overview" },
  { href: "/users", label: "Users" },
  { href: "/requests", label: "Requests" },
  { href: "/sessions", label: "Sessions" },
  { href: "/reviews", label: "Reviews" },
  { href: "/audit", label: "Audit log" },
];

export default async function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  await requireAdmin();
  return (
    <>
      <nav className="topnav" aria-label="Admin navigation">
        <Link href="/" className="brand">
          SkillSwap Admin
        </Link>
        {NAV.map((item) => (
          <Link key={item.href} href={item.href} className="nav-link">
            {item.label}
          </Link>
        ))}
        <SignOutButton />
      </nav>
      <main className="main">{children}</main>
    </>
  );
}
