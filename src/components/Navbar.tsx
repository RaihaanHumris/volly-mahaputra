"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Menu, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { SessionUser } from "@/lib/auth";
import { BrandLogo } from "./BrandLogo";

const NAV_ITEMS = [
  { id: "live", label: "Live Score", mobileLabel: "Live Score" },
  { id: "klasemen", label: "Klasemen", mobileLabel: "Klasemen" },
  { id: "jadwal", label: "Jadwal", mobileLabel: "Jadwal" },
  { id: "mvp", label: "MVP", mobileLabel: "Pemain Terbaik" },
  { id: "profil", label: "Profil", mobileLabel: "Profil" },
] as const;

export function Navbar({ user }: { user: SessionUser | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>("");

  useEffect(() => {
    const sections = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(
      (el): el is HTMLElement => Boolean(el)
    );
    if (sections.length === 0) return;

    const handleHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (hash && NAV_ITEMS.some((i) => i.id === hash)) {
        setActiveSection(hash);
      }
    };
    handleHash();

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      {
        rootMargin: "-25% 0px -55% 0px",
        threshold: [0.1, 0.25, 0.5],
      }
    );

    sections.forEach((sec) => observer.observe(sec));
    window.addEventListener("hashchange", handleHash);
    return () => {
      observer.disconnect();
      window.removeEventListener("hashchange", handleHash);
    };
  }, []);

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
      ? "Dashboard Admin"
      : user?.role === "referee"
      ? "Dashboard Wasit"
      : "Portal Tim";

  return (
    <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6">
        <Link href="/" className="shrink-0">
          <BrandLogo size="md" subtitle="Ende · Flores, NTT" />
        </Link>

        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-1 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] p-1 text-sm font-medium text-[#475569] md:flex"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <Link
                key={item.id}
                href={`/#${item.id}`}
                onClick={() => setActiveSection(item.id)}
                aria-current={isActive ? "location" : undefined}
                className={`rounded-full px-3.5 py-1.5 transition ${
                  isActive
                    ? "bg-white font-semibold text-[#1D4ED8] shadow-2xs ring-1 ring-[#E2E8F0]"
                    : "hover:bg-white hover:text-[#0F172A]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          {user ? (
            <>
              <Link
                href={dashboardHref}
                className="rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-[#1E40AF]"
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
                href="/login"
                className="rounded-lg border border-[#CBD5E1] px-3.5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#F8FAFC]"
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-sm font-semibold text-white shadow-xs hover:bg-[#1E40AF]"
              >
                Daftar Tim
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
          <div className="flex flex-col gap-1 text-sm font-medium text-[#475569]">
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <Link
                  key={item.id}
                  href={`/#${item.id}`}
                  onClick={() => {
                    setActiveSection(item.id);
                    setOpen(false);
                  }}
                  aria-current={isActive ? "location" : undefined}
                  className={`rounded-lg px-3 py-2 transition ${
                    isActive
                      ? "bg-[#EFF6FF] font-semibold text-[#1D4ED8]"
                      : "hover:bg-[#F8FAFC]"
                  }`}
                >
                  {item.mobileLabel}
                </Link>
              );
            })}
            <div className="mt-2 flex gap-2 border-t border-[#E2E8F0] pt-3">
              {user ? (
                <>
                  <Link
                    href={dashboardHref}
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-lg bg-[#1D4ED8] py-2.5 text-center font-semibold text-white"
                  >
                    {dashboardLabel}
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="rounded-lg border border-[#E2E8F0] px-4 py-2.5 font-medium text-[#475569]"
                  >
                    Keluar
                  </button>
                </>
              ) : (
                <>
                  <Link
                    href="/login"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-lg border border-[#CBD5E1] py-2.5 text-center font-semibold text-[#0F172A]"
                  >
                    Login
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-lg bg-[#1D4ED8] py-2.5 text-center font-semibold text-white"
                  >
                    Daftar Tim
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
