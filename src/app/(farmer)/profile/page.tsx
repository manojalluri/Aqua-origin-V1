"use client";
import { useState } from "react";
import { Camera, LogOut, Phone, User } from "lucide-react";
import { api, changed, useApi, useSubmit } from "@/lib/client";
import { fmtDate } from "@/lib/shared";
import { OtpField } from "@/components/OtpField";
import { Alert, btn, Button, Card, CardTitle, Confirm, Details, ErrorState, Input, Loading, Modal, PageHeader, Textarea, useToast } from "@/components/ui";

type Profile = { name: string; mobile: string; created_at: string; village: string; mandal: string; district: string; state: string; address: string; photo: string | null; otp: boolean };
const FIELDS = ["name", "village", "mandal", "district", "state", "address"] as const;

/** Shrink the photo on the phone before upload. */
async function shrink(file: File) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 320;
  canvas.getContext("2d")!.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 320, 320);
  return canvas.toDataURL("image/jpeg", 0.8);
}

export default function ProfilePage() {
  const { data: p, error, loading, reload } = useApi<Profile>("farmer/profile");
  const company = useApi<{ company: { phone: string; email: string; address: string } }>("public/info");
  const [edit, setEdit] = useState<Record<string, string> | null>(null);
  const [dialog, setDialog] = useState<"mobile" | "password" | "logout" | null>(null);
  const [form, setForm] = useState({ mobile: "", otp: "", password: "", current: "" });
  const f = useSubmit();
  const toast = useToast();
  const open = (d: typeof dialog) => (f.reset(), setForm({ mobile: "", otp: "", password: "", current: "" }), setDialog(d));

  if (loading) return <Loading />;
  if (error || !p) return <ErrorState message={error!} retry={reload} />;
  const phone = company.data?.company.phone;

  const save = (photo: string | null | undefined, values: Record<string, string>) =>
    f.run(async () => {
      await api("farmer/profile", "PUT", { ...values, photo });
      await reload();
      changed();
      setEdit(null);
      toast("Profile saved");
    });
  const values = () => Object.fromEntries(FIELDS.map((k) => [k, p[k]]));

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <PageHeader title="My Profile" />
      <Card className="flex items-center gap-4">
        {p.photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={p.photo} alt="Your profile photo" className="size-20 rounded-full object-cover" />
        ) : (
          <span className="grid size-20 place-items-center rounded-full bg-aqua-soft"><User className="size-9 text-ocean" aria-hidden /></span>
        )}
        <div>
          <p className="text-lg font-bold">{p.name}</p>
          <label className={btn("secondary", "sm") + " mt-1 cursor-pointer"}>
            <Camera className="size-4" aria-hidden /> {p.photo ? "Change photo" : "Add photo"}
            <input type="file" accept="image/*" className="sr-only"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                try {
                  await save(await shrink(file), values());
                } catch {
                  toast("That image could not be read");
                }
              }} />
          </label>
          {p.photo && <button className="ml-2 text-sm font-semibold text-red-700" onClick={() => save(null, values())}>Remove</button>}
        </div>
      </Card>

      {edit ? (
        <Card>
          <CardTitle>Edit details</CardTitle>
          <form noValidate className="space-y-3" onSubmit={(e) => (e.preventDefault(), save(undefined, edit))}>
            {FIELDS.map((k) => {
              const props = { label: k === "name" ? "Full name" : k === "address" ? "Full address" : k[0].toUpperCase() + k.slice(1), name: k, value: edit[k], error: f.fields[k] };
              return k === "address"
                ? <Textarea key={k} {...props} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />
                : <Input key={k} {...props} onChange={(e) => setEdit({ ...edit, [k]: e.target.value })} />;
            })}
            <Alert>{f.error}</Alert>
            <div className="flex gap-2">
              <Button type="submit" busy={f.busy}>Save changes</Button>
              <Button variant="secondary" onClick={() => (f.reset(), setEdit(null))}>Cancel</Button>
            </div>
          </form>
        </Card>
      ) : (
        <Card>
          <CardTitle action={<Button variant="secondary" size="sm" onClick={() => (f.reset(), setEdit(values()))}>Edit</Button>}>My details</CardTitle>
          <Alert>{f.error}</Alert>
          <Details items={[
            ["Full name", p.name], ["Mobile number", p.mobile], ["Village", p.village], ["Mandal", p.mandal],
            ["District", p.district], ["State", p.state], ["Full address", p.address], ["Account created", fmtDate(p.created_at)],
          ]} />
        </Card>
      )}

      <Card className="grid gap-2">
        <Button variant="secondary" onClick={() => open("mobile")}>Change mobile number</Button>
        <Button variant="secondary" onClick={() => open("password")}>Change password</Button>
        <Button variant="secondary" onClick={() => open("logout")}><LogOut className="size-4" aria-hidden /> Logout</Button>
      </Card>

      {phone && (
        <Card>
          <CardTitle>Contact Aqua Origin</CardTitle>
          <a href={`tel:${phone}`} className={btn("primary") + " w-full"}><Phone className="size-4" aria-hidden /> Call {phone}</a>
          <p className="mt-2 whitespace-pre-line text-center text-sm text-muted">{[company.data?.company.email, company.data?.company.address].filter(Boolean).join("\n")}</p>
        </Card>
      )}

      {dialog === "logout" && (
        <Confirm title="Logout?" confirm="Logout" busy={f.busy} error={f.error} onClose={() => setDialog(null)}
          onConfirm={() => f.run(async () => { await api("auth/logout", "POST"); window.location.assign("/login"); })}>
          <p>You will need your mobile number and password to sign in again.</p>
        </Confirm>
      )}
      {dialog === "mobile" && (
        <Modal title="Change mobile number" onClose={() => setDialog(null)}>
          {!p.otp ? (
            <Alert kind="info">SMS verification is not available yet. Please contact Aqua Origin{phone ? ` on ${phone}` : ""}; our team will update your number after confirming your identity.</Alert>
          ) : (
            <form noValidate className="space-y-3" onSubmit={(e) => {
              e.preventDefault();
              f.run(async () => {
                await api("farmer/profile/mobile", "POST", { mobile: form.mobile, otp: form.otp, password: form.password });
                await reload();
                setDialog(null);
                toast("Mobile number updated");
              });
            }}>
              <Input label="New mobile number" type="tel" inputMode="numeric" maxLength={10} value={form.mobile} error={f.fields.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, "") })} />
              <OtpField path="farmer/profile/otp" payload={{ mobile: form.mobile }} value={form.otp} error={f.fields.otp} onChange={(otp) => setForm((x) => ({ ...x, otp }))} />
              <Input label="Your password" type="password" value={form.password} error={f.fields.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <Alert>{f.error}</Alert>
              <Button type="submit" busy={f.busy} className="w-full">Verify and change</Button>
            </form>
          )}
        </Modal>
      )}
      {dialog === "password" && (
        <Modal title="Change password" onClose={() => setDialog(null)}>
          <form noValidate className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            f.run(async () => {
              await api("farmer/password", "POST", { current: form.current, password: form.password });
              setDialog(null);
              toast("Password changed");
            });
          }}>
            <Input label="Current password" type="password" autoComplete="current-password" value={form.current} error={f.fields.current} onChange={(e) => setForm({ ...form, current: e.target.value })} />
            <Input label="New password" type="password" autoComplete="new-password" value={form.password} error={f.fields.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            <Alert>{f.error}</Alert>
            <Button type="submit" busy={f.busy} className="w-full">Change password</Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
