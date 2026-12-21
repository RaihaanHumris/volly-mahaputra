"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Menu, Shield, X } from "lucide-react";
import { useState } from "react";
import type { SessionUser } from "@/lib/auth";

export function Navbar({ user }: { user: SessionUser | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const dashboardHref =
    user?.role === "admin"
      ? "/admin"
      : user?.role === "referee"
      ? "/referee"
      : "/team";

  const dashboardLabel =
    user?.role === "admin"
      ? "Panel Admin"
      : user?.role === "referee"
      ? "Panel Wasit"
      : "Portal Tim";

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
            <Shield className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div className="leading-tight">
            <p className="font-display text-sm font-extrabold tracking-tight text-[#0F172A] sm:text-base">
              Volly Mahaputra
            </p>
            <p className="text-[11px] font-medium text-[#64748B]">Tournament Manager</p>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-[#475569] md:flex">
          <Link href="/#live" className="hover:text-[#0F172A]">Live Score</Link>
          <Link href="/#klasemen" className="hover:text-[#0F172A]">Klasemen</Link>
          <Link href="/#jadwal" className="hover:text-[#0F172A]">Jadwal</Link>
          <Link href="/#mvp" className="hover:text-[#0F172A]">Pemain Terbaik</Link>
          <Link href="/#profil" className="hover:text-[#0F172A]">Profil</Link>
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {user ? (
            <>
              <Link
                href={dashboardHref}
                className="rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF]"
              >
                {dashboardLabel}
              </Link>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC]"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} />
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link
                href="/register"
                className="rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1E40AF]"
              >
                Daftar Tim
              </Link>
              <Link
                href="/login"
                className="rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                Login
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg border border-[#E2E8F0] p-2 text-[#0F172A] md:hidden"
          aria-label="Toggle Menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium text-[#475569]">
            <Link href="/#live" onClick={() => setOpen(false)}>Live Score</Link>
            <Link href="/#klasemen" onClick={() => setOpen(false)}>Klasemen</Link>
            <Link href="/#jadwal" onClick={() => setOpen(false)}>Jadwal</Link>
            <Link href="/#mvp" onClick={() => setOpen(false)}>Pemain Terbaik</Link>
            <Link href="/#profil" onClick={() => setOpen(false)}>Profil</Link>
            <div className="mt-2 flex gap-2 border-t border-[#E2E8F0] pt-3">
              {user ? (
                <>
                  <Link
                    href={dashboardHref}
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-lg bg-[#1D4ED8] py-2 text-center font-semibold text-white"
                  >
                    {dashboardLabel}
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="rounded-lg border border-[#E2E8F0] px-4 py-2 font-medium text-[#475569]"
                  >
                    Keluar
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/register"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-lg bg-[#1D4ED8] py-2 text-center font-semibold text-white"
                  >
                    Daftar Tim
                  </Link>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-lg border border-[#CBD5E1] py-2 text-center font-semibold text-[#0F172A]"
                  >
                    Login
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
