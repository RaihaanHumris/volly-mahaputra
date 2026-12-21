"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, LogIn, Shield } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Login gagal.");
        return;
      }
      const role = json.user?.role;
      if (role === "admin") router.push("/admin");
      else if (role === "referee") router.push("/referee");
      else router.push("/team");
      router.refresh();
    } catch {
      setError("Gagal terhubung ke server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="bg-mahaputra-grid flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <Link
          href="/"
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#475569] hover:text-[#0F172A]"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
          Kembali ke Beranda
        </Link>

        <div className="card-mahaputra p-6 sm:p-8">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
              <Shield className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Login Volly Mahaputra</h1>
              <p className="text-xs text-[#64748B]">Admin Panitia · Wasit / Scorer · Manajer Tim</p>
            </div>
          </div>

          {error && (
            <div className="mb-4 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm font-medium text-[#DC2626]">
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]">
                Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@mahaputra.id"
                className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-[#475569]">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-[#CBD5E1] px-3.5 py-2.5 text-sm outline-none focus:border-[#1D4ED8]"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1E40AF] disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" strokeWidth={1.75} />
              {loading ? "Memproses..." : "Masuk"}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-[#475569]">
            Belum punya akun tim?{" "}
            <Link href="/register" className="font-semibold text-[#1D4ED8] hover:underline">
              Daftar Manajer Tim
            </Link>
          </p>

          <div className="mt-6 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#475569]">
            <p className="font-semibold text-[#0F172A]">Akun demo (setelah menjalankan seed):</p>
            <p className="mt-1 tabular-nums">Admin: admin@mahaputra.id / admin123</p>
            <p className="tabular-nums">Wasit: wasit1@mahaputra.id / wasit123</p>
            <p className="tabular-nums">Manajer: manajer@mahaputra.id / manajer123</p>
          </div>
        </div>
      </div>
    </main>
  );
}
