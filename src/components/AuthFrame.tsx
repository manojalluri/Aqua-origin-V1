import { BellRing, IndianRupee, Send } from "lucide-react";
import { Logo } from "./Logo";

const POINTS = [
  { icon: IndianRupee, title: "Count-wise prices", text: "The latest price per KG, published by Aqua Origin.", tone: "bg-aqua-soft text-ocean" },
  { icon: Send, title: "Sell in a few taps", text: "Send your harvest details straight to our team.", tone: "bg-flame-soft text-flame" },
  { icon: BellRing, title: "Stay updated", text: "Know when your request is reviewed and accepted.", tone: "bg-emerald-50 text-emerald-700" },
];

export function AuthFrame({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto grid min-h-dvh max-w-6xl content-center items-center gap-8 px-4 py-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:px-8">
      <div className="text-center lg:text-left">
        <Logo size={46} tagline />
        <p className="mt-5 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl lg:mt-8 lg:text-5xl">
          Fair Prices.
          <br />
          <span className="text-brand-grad">Direct Selling.</span>
        </p>
        <p className="mx-auto mt-3 max-w-md text-muted lg:mx-0 lg:mt-4 lg:text-lg">
          Clear count-wise prices and simple selling requests for shrimp farmers.
        </p>
        <ul className="mt-8 hidden max-w-lg gap-3 lg:grid">
          {POINTS.map((p, i) => (
            <li key={p.title} className="flex items-center gap-4 rounded-2xl border border-line bg-white/90 p-4 shadow-card" style={{ marginLeft: i * 28 }}>
              <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${p.tone}`}><p.icon className="size-5" aria-hidden /></span>
              <span>
                <span className="block font-bold">{p.title}</span>
                <span className="block text-sm text-muted">{p.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mx-auto w-full max-w-md">
        <div className="rounded-3xl border border-line bg-white p-6 shadow-lift sm:p-8">
          <h1 className="text-2xl font-extrabold">{title}</h1>
          <p className="mb-5 mt-1 text-sm text-muted">{sub}</p>
          {children}
        </div>
        <p className="mt-5 text-center text-xs text-muted">© {new Date().getFullYear()} Aqua Origin</p>
      </div>
    </main>
  );
}
