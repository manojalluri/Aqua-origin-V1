import type { Metadata } from "next";
import { Bell, ClipboardList, IndianRupee } from "lucide-react";
import { LoginForm } from "@/components/LoginForm";
import { Mark } from "@/components/Logo";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };

const PILLS = [[IndianRupee, "Price publishing"], [ClipboardList, "Selling requests"], [Bell, "Farmer alerts"]] as const;

export default function AdminLogin() {
  return (
    <main className="admin-login grid min-h-dvh bg-white lg:grid-cols-[1.15fr_1fr]">
      <section className="relative flex flex-col justify-center overflow-hidden bg-[linear-gradient(160deg,#12b5b0_0%,#0c7c8c_45%,#062f3a_100%)] px-6 pb-28 pt-10 text-white lg:px-[60px] lg:pb-[190px] lg:pt-14">
        <svg width="100%" height="100%" aria-hidden className="absolute left-0 top-0">
          <g fill="#fff"><circle cx="88%" cy="44%" r="62" opacity="0.07" /><circle cx="80%" cy="60%" r="22" opacity="0.14" /><circle cx="86%" cy="68%" r="10" opacity="0.22" /><circle cx="5%" cy="26%" r="16" opacity="0.14" /><circle cx="55%" cy="10%" r="8" opacity="0.25" /></g>
        </svg>
        <svg viewBox="0 0 132 112" fill="none" aria-hidden className="absolute right-4 top-4 w-28 opacity-95 lg:right-11 lg:top-11 lg:w-[230px]">
          <path d="M30 34C52 10 100 14 108 48c6 27-18 48-44 42" stroke="#ff8f6b" strokeWidth="22" strokeLinecap="round" />
          <path d="M52 18l-4 20M74 18l-8 20M94 31L78 44M101 56l-21 1M92 77L76 64" stroke="#e8590c" strokeWidth="3" strokeLinecap="round" />
          <path d="M64 90l-22 14 4-16-18-2 28-8z" fill="#ff8f6b" />
          <circle cx="33" cy="32" r="4.5" fill="#062f3a" />
          <path d="M24 28C12 14 20 4 44 4M24 36C6 36 2 50 8 62M46 44l-6 14M58 46l-3 16M70 52l-8 13" stroke="#ffd0ab" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <div className="relative flex items-center gap-3">
          <span className="grid size-[62px] place-items-center rounded-[20px] bg-white"><Mark size={44} /></span>
          <span>
            <span className="block text-[26px] font-extrabold leading-tight"><span className="text-[#ffc2a6]">Aqua</span> Origin</span>
            <span className="block text-[11px] font-bold tracking-[0.22em] text-[#cdeeec]">PRICE · SELL · TRACK</span>
          </span>
        </div>
        <p className="relative mb-4 mt-8 text-4xl font-extrabold leading-[1.1] tracking-tight lg:mt-[52px] lg:text-[54px]">Fair Prices.<br /><span className="text-[#ffc2a6]">Direct Selling.</span></p>
        <p className="relative mb-6 max-w-[420px] text-[17px] leading-relaxed text-[#d9f3f1]">Publish count-wise prices and manage selling requests from shrimp farmers.</p>
        <ul className="relative flex flex-wrap gap-2.5">
          {PILLS.map(([Icon, text]) => (
            <li key={text} className="flex items-center gap-2 whitespace-nowrap rounded-full border border-white/30 bg-white/15 px-4 py-2.5 text-[13px] font-bold"><Icon className="size-4" aria-hidden />{text}</li>
          ))}
        </ul>
        <svg width="100%" viewBox="0 0 390 56" preserveAspectRatio="none" aria-hidden className="absolute -bottom-px left-0 h-20 lg:h-[130px]">
          <path d="M0 18C60 -4 120 44 200 24S330 0 390 20V56H0Z" fill="#8ee6d8" opacity="0.35" />
          <path d="M0 34C70 8 140 50 220 34S330 16 390 36V56H0Z" fill="#ff7a50" opacity="0.8" />
          <path d="M0 44C70 22 140 56 220 42S330 28 390 46V56H0Z" fill="#fff" />
        </svg>
      </section>
      <div className="flex items-center justify-center p-6 lg:p-10">
        <div className="w-full max-w-[400px]">
          <h1 className="text-[32px] font-extrabold">Welcome back</h1>
          <p className="mb-5 mt-1 text-[15px] text-muted">Admin sign in · Aqua Origin staff only</p>
          <LoginForm endpoint="auth/admin-login" next="/admin" />
          <p className="mt-3 text-center text-xs text-muted">Forgot your password? Ask a Super Admin to reset it.</p>
        </div>
      </div>
    </main>
  );
}
