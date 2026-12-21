"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ExternalLink,
  KeyRound,
  LogOut,
  Menu,
  RefreshCw,
  X,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "./BrandLogo";

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  badge?: string | number;
  href?: string;
}

interface DashboardUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "referee" | "team_manager";
}

const ROLE_META: Record<DashboardUser["role"], { label: string; color: string }> = {
  admin: { label: "Admin Panitia", color: "bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]" },
  referee: { label: "Wasit / Scorer", color: "bg-[#F0FDF4] text-[#15803D] border-[#BBF7D0]" },
  team_manager: { label: "Manajer Tim", color: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]" },
};

export function DashboardShell({
  roleLabel,
  title,
  subtitle,
  navItems,
  activeId,
  onSelect,
  onRefresh,
  refreshing,
  headerAction,
  children,
}: {
  roleLabel: string;
  title: string;
  subtitle: string;
  navItems: NavItem[];
  activeId: string;
  onSelect?: (id: string) => void;
  onRefresh?: () => void;
  refreshing?: boolean;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [pwOpen, setPwOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwMsg, setPwMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [pwBusy, setPwBusy] = useState(false);

  async function submitChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwBusy(true);
    setPwMsg(null);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = await res.json();
      if (!res.ok) setPwMsg({ type: "err", text: json.error ?? "Gagal mengganti password." });
      else {
        setPwMsg({ type: "ok", text: "Password berhasil diperbarui." });
        setCurrentPassword("");
        setNewPassword("");
      }
    } finally {
      setPwBusy(false);
    }
  }

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.user) setUser(json.user);
      })
      .catch(() => undefined);
  }, []);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const initials = (user?.name ?? roleLabel)
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  const roleMeta = user ? ROLE_META[user.role] : null;

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center justify-between border-b border-[#E2E8F0] px-5">
        <Link href="/" onClick={() => setDrawerOpen(false)}>
          <BrandLogo size="sm" subtitle={roleLabel} />
        </Link>
        <button
          onClick={() => setDrawerOpen(false)}
          className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] lg:hidden"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#94A3B8]">
          Menu Navigasi
        </p>
        {navItems.map((item) => {
          const isActive = item.id === activeId;
          const className = `group flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
            isActive
              ? "bg-[#EFF6FF] text-[#1D4ED8]"
              : "text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          }`;
          const inner = (
            <>
              <span className="flex items-center gap-2.5 truncate">
                <item.icon
                  className={`h-[18px] w-[18px] shrink-0 ${
                    isActive ? "text-[#1D4ED8]" : "text-[#94A3B8] group-hover:text-[#475569]"
                  }`}
                  strokeWidth={1.8}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.badge !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                    isActive ? "bg-[#1D4ED8] text-white" : "bg-[#F1F5F9] text-[#475569]"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </>
          );

          if (item.href) {
            return (
              <Link key={item.id} href={item.href} onClick={() => setDrawerOpen(false)} className={className}>
                {inner}
              </Link>
            );
          }
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelect?.(item.id);
                setDrawerOpen(false);
              }}
              className={className}
            >
              {inner}
            </button>
          );
        })}

        <div className="pt-4">
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#94A3B8]">
            Pintasan
          </p>
          <Link
            href="/"
            target="_blank"
            className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]"
          >
            <ExternalLink className="h-4 w-4 text-[#94A3B8]" strokeWidth={1.75} />
            Lihat Portal Publik
          </Link>
        </div>
      </nav>

      {/* Account Footer */}
      <div className="border-t border-[#E2E8F0] p-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F172A] text-xs font-bold text-white">
              {initials || "VM"}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold text-[#0F172A]">{user?.name ?? roleLabel}</p>
              <p className="truncate text-[11px] text-[#64748B]">{user?.email ?? "Memuat akun..."}</p>
            </div>
          </div>
          {roleMeta && (
            <span className={`mt-2 inline-block rounded-md border px-2 py-0.5 text-[10px] font-semibold ${roleMeta.color}`}>
              {roleMeta.label}
            </span>
          )}
          <div className="mt-2.5 grid grid-cols-2 gap-1.5">
            <button
              onClick={() => {
                setPwMsg(null);
                setPwOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#475569] hover:border-[#1D4ED8] hover:text-[#1D4ED8]"
            >
              <KeyRound className="h-3 w-3" strokeWidth={1.8} />
              Password
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2 py-1.5 text-[11px] font-semibold text-[#475569] hover:bg-[#FEF2F2] hover:border-[#FECACA] hover:text-[#DC2626]"
            >
              <LogOut className="h-3 w-3" strokeWidth={1.8} />
              Keluar
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 lg:border-r lg:border-[#E2E8F0]">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="fixed inset-0 bg-[#0F172A]/40" onClick={() => setDrawerOpen(false)} />
          <aside className="fixed inset-y-0 left-0 z-10 w-72 max-w-[85vw] border-r border-[#E2E8F0] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[#E2E8F0] bg-white/95 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setDrawerOpen(true)}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC] lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate font-display text-base font-extrabold tracking-tight text-[#0F172A] sm:text-lg">
                {title}
              </h1>
              <p className="hidden truncate text-xs text-[#64748B] sm:block">{subtitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {onRefresh && (
              <button
                onClick={onRefresh}
                disabled={refreshing}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#475569] hover:bg-[#F8FAFC] disabled:opacity-60"
                title="Muat ulang data"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} strokeWidth={1.8} />
                <span className="hidden sm:inline">Refresh</span>
              </button>
            )}
            {headerAction}
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>

      {/* Change Password Modal */}
      {pwOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4">
          <form onSubmit={submitChangePassword} className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0F172A]">Ganti Password</h2>
              <button type="button" onClick={() => setPwOpen(false)}>
                <X className="h-5 w-5 text-[#64748B]" />
              </button>
            </div>
            {pwMsg && (
              <div
                className={`mb-3 rounded-lg px-3 py-2 text-xs font-semibold ${
                  pwMsg.type === "ok"
                    ? "bg-[#F0FDF4] text-[#15803D] border border-[#BBF7D0]"
                    : "bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]"
                }`}
              >
                {pwMsg.text}
              </div>
            )}
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Password Saat Ini</label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase text-[#475569]">Password Baru (min. 6)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD5E1] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setPwOpen(false)}
                className="flex-1 rounded-lg border border-[#CBD5E1] py-2 text-sm font-semibold"
              >
                Tutup
              </button>
              <button
                type="submit"
                disabled={pwBusy}
                className="flex-1 rounded-lg bg-[#1D4ED8] py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {pwBusy ? "Menyimpan..." : "Simpan"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: "default" | "brand" | "live" | "win" | "amber";
}) {
  const toneClass =
    tone === "brand"
      ? "bg-[#EFF6FF] text-[#1D4ED8]"
      : tone === "live"
      ? "bg-[#FEF2F2] text-[#DC2626]"
      : tone === "win"
      ? "bg-[#F0FDF4] text-[#15803D]"
      : tone === "amber"
      ? "bg-[#FFFBEB] text-[#B45309]"
      : "bg-[#F1F5F9] text-[#475569]";

  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.04em] text-[#64748B]">{label}</p>
          <p className="mt-1.5 font-display text-2xl font-extrabold tabular-nums text-[#0F172A] sm:text-3xl">
            {value}
          </p>
          {hint && <p className="mt-1 truncate text-xs text-[#64748B]">{hint}</p>}
        </div>
        <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneClass}`}>
          <Icon className="h-5 w-5" strokeWidth={1.8} />
        </span>
      </div>
    </div>
  );
}
