"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { DollarSign, Home, Inbox, LogOut, Megaphone, MoreHorizontal, Package, StickyNote, X } from "lucide-react";
import { useAdminSignOut } from "./useAdminSignOut";

const tabs = [
  { href: "/admin/products", label: "Products", Icon: Package },
  { href: "/admin/inquiries", label: "Inquiries", Icon: Inbox },
  { href: "/admin/content", label: "Content", Icon: StickyNote },
  { href: "/admin/pricing", label: "Pricing", Icon: DollarSign },
];

export default function MobileNav({ userEmail }: { userEmail?: string }) {
  const pathname = usePathname();
  const { signOut, signingOut } = useAdminSignOut();
  const [open, setOpen] = useState(false);

  const tab =
    "flex min-h-[64px] min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[11px] font-semibold leading-none transition-colors";

  return (
    <>
      {open && (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="More">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-black/40"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-cat-paper p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_rgba(40,22,10,.3)]">
            <div className="mb-2 flex items-center justify-between">
              <p className="font-cat-hand text-2xl text-primary-700">{userEmail ?? "More"}</p>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-lg"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <Link
              href="/admin/flyer"
              onClick={() => setOpen(false)}
              aria-current={pathname?.startsWith("/admin/flyer") ? "page" : undefined}
              className="flex min-h-[56px] items-center gap-3 rounded-xl px-3 text-base font-semibold"
            >
              <Megaphone className="h-5 w-5" /> Make a flyer
            </Link>
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="flex min-h-[56px] items-center gap-3 rounded-xl px-3 text-base font-semibold"
            >
              <Home className="h-5 w-5" /> View site
            </Link>
            <button
              type="button"
              onClick={signOut}
              disabled={signingOut}
              aria-label="Sign out"
              className="flex min-h-[56px] w-full items-center gap-3 rounded-xl px-3 text-base font-semibold text-cat-stamp"
            >
              <LogOut className="h-5 w-5" /> Sign out
            </button>
          </div>
        </div>
      )}
      <nav
        aria-label="Admin"
        className="fixed inset-x-0 bottom-0 z-50 grid w-full grid-cols-5 bg-cat-ink pb-[max(env(safe-area-inset-bottom),0.5rem)] text-[#FFF8E8] shadow-[0_-4px_0_rgba(74,46,31,.25)] lg:hidden"
      >
        {tabs.map(({ href, label, Icon }) => {
          const active = pathname?.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`${tab} ${active ? "text-cat-tape" : ""}`}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
              <span className="max-w-full truncate">{label}</span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setOpen(true)} className={tab} aria-haspopup="dialog" aria-label="More">
          <MoreHorizontal className="h-6 w-6" aria-hidden="true" />
          <span>More</span>
        </button>
      </nav>
    </>
  );
}
