"use client";
import Link from "next/link";
import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { api, changed, useApi, useSubmit } from "@/lib/client";
import { fmtDate, inr, num, todayIST } from "@/lib/shared";
import type { PriceData } from "@/components/Prices";
import { Alert, btn, Button, Card, CardTitle, Confirm, Details, Empty, ErrorState, Input, Loading, PageHeader, Select, Textarea } from "@/components/ui";

type Profile = { name: string; mobile: string; address: string; village: string; mandal: string; district: string; state: string };
const newKey = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;

export default function Sell() {
  const profile = useApi<Profile>("farmer/profile");
  const counts = useApi<{ counts: { count: number }[] }>("farmer/counts");
  const prices = useApi<PriceData>("farmer/prices");
  const [d, setD] = useState({ prawnCount: "", quantityKg: "", harvestDate: "", message: "" });
  const [key, setKey] = useState(newKey);
  const [review, setReview] = useState(false);
  const [done, setDone] = useState<{ id: number; request_number: string } | null>(null);
  const [missing, setMissing] = useState<Record<string, string>>({});
  const f = useSubmit();
  const errors = { ...f.fields, ...missing };

  if (done)
    return (
      <Card className="mx-auto max-w-md text-center">
        <CheckCircle2 className="mx-auto size-16 text-green-700" aria-hidden />
        <h1 className="mt-3 text-xl font-bold">Your selling request has been submitted successfully!</h1>
        <p className="mt-2 text-muted">Thank you for choosing Aqua Origin. Our team will contact you shortly.</p>
        <p className="mt-4 text-sm text-muted">Request ID</p>
        <p data-testid="request-number" className="text-2xl font-extrabold tracking-wide text-deep">{done.request_number}</p>
        <div className="mt-5 grid gap-2">
          <Link href={`/requests/${done.id}`} className={btn("primary")}>View this request</Link>
          <Link href="/home" className={btn("secondary")}>Back to home</Link>
        </div>
      </Card>
    );

  if (profile.loading || counts.loading) return <Loading rows={3} />;
  if (!profile.data || !counts.data)
    return <ErrorState message={(profile.error ?? counts.error)!} retry={() => (profile.reload(), counts.reload())} />;
  const p = profile.data;
  const price = prices.data?.list && !prices.data.list.expired ? prices.data.prices.find((x) => x.count === Number(d.prawnCount)) : undefined;

  const set = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setD({ ...d, [k]: e.target.value });
    setMissing({});
    setKey(newKey());
  };

  const check = (e: React.FormEvent) => {
    e.preventDefault();
    f.reset();
    const m: Record<string, string> = {};
    if (!d.prawnCount) m.prawnCount = "Select a prawn count";
    if (!(Number(d.quantityKg) > 0)) m.quantityKg = "Enter the quantity in KG";
    if (!d.harvestDate) m.harvestDate = "Choose the expected harvesting date";
    else if (d.harvestDate < todayIST()) m.harvestDate = "The date cannot be in the past";
    setMissing(m);
    if (!Object.keys(m).length) setReview(true);
  };

  const submit = async () => {
    await f.run(async () => {
      const out = await api("farmer/requests", "POST", {
        prawnCount: Number(d.prawnCount), quantityKg: Number(d.quantityKg), harvestDate: d.harvestDate, message: d.message, clientKey: key,
      });
      setDone(out);
      changed();
    });
    setReview(false);
  };

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="Sell Your Prawns" sub="Check your details, then tell us what you have." />
      <Card>
        <CardTitle action={<Link href="/profile" className="text-sm font-semibold text-sea">Edit profile</Link>}>Your details</CardTitle>
        <Details items={[
          ["Farmer name", p.name], ["Mobile number", p.mobile], ["Full address", p.address],
          ["Village", p.village], ["Mandal", p.mandal], ["District", p.district], ["State", p.state],
        ]} />
      </Card>

      {counts.data.counts.length === 0 ? (
        <Empty title="Selling requests are paused.">No prawn counts are open right now. Please check again later.</Empty>
      ) : (
        <Card>
          <CardTitle>Prawn details</CardTitle>
          <form noValidate onSubmit={check} className="space-y-3">
            <Select label="Prawn count" name="prawnCount" value={d.prawnCount} onChange={set("prawnCount")} error={errors.prawnCount}
              hint={price ? `Current price: ${inr(price.price)} per KG. The final price is confirmed by Aqua Origin.` : undefined}>
              <option value="">Select count</option>
              {counts.data.counts.map((c) => <option key={c.count} value={c.count}>{c.count} Count</option>)}
            </Select>
            <Input label="Approximate available quantity (KG)" name="quantityKg" type="number" inputMode="decimal" min={1} step="any"
              value={d.quantityKg} onChange={set("quantityKg")} error={errors.quantityKg} />
            <Input label="Expected harvesting date" name="harvestDate" type="date" min={todayIST()} value={d.harvestDate} onChange={set("harvestDate")} error={errors.harvestDate} />
            <Textarea label="Additional message" name="message" optional maxLength={500} value={d.message} onChange={set("message")} error={errors.message} />
            <Alert>{f.error}</Alert>
            <Button type="submit" variant="accent" size="lg" className="w-full">Submit Selling Request</Button>
          </form>
        </Card>
      )}

      {review && (
        <Confirm title="Send this request?" confirm="Yes, submit" busy={f.busy} onConfirm={submit} onClose={() => setReview(false)}>
          <Details items={[
            ["Prawn count", `${d.prawnCount} Count`], ["Quantity", `${num(d.quantityKg)} KG`],
            ["Harvest date", fmtDate(d.harvestDate)], ["We will call", p.mobile],
          ]} />
        </Confirm>
      )}
    </div>
  );
}
