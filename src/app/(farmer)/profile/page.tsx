"use client";
import { useState } from "react";
import { Camera, Eye, EyeOff, LogOut, Phone, User } from "lucide-react";
import { api, changed, useApi, useSubmit } from "@/lib/client";
import { fmtDate } from "@/lib/shared";
import { hasErrors, validateConfirmPassword, validateEmail, validateMobile, validateOtp, validatePassword, validateProfileFields } from "@/lib/validation";
import { LocationFields } from "@/components/LocationFields";
import { OtpField } from "@/components/OtpField";
import { Alert, btn, Button, Card, CardTitle, Confirm, Details, ErrorState, Input, Loading, Modal, PageHeader, Textarea, useToast } from "@/components/ui";

type Profile = { name: string; mobile: string; email: string; created_at: string; village: string; mandal: string; district: string; state: string; address: string; photo: string | null; otp: boolean };
const FIELDS = ["name", "email", "village", "mandal", "district", "state", "address"] as const;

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
  const [form, setForm] = useState({ mobile: "", otp: "", password: "", confirmPassword: "", current: "" });
  const [showPw, setShowPw] = useState(false);
  const f = useSubmit();
  const toast = useToast();
  const open = (d: typeof dialog) => (f.reset(), setShowPw(false), setForm({ mobile: "", otp: "", password: "", confirmPassword: "", current: "" }), setDialog(d));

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
          <form noValidate className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            const errs = validateProfileFields({
              name: edit.name ?? "",
              state: edit.state ?? "",
              district: edit.district ?? "",
              mandal: edit.mandal ?? "",
              village: edit.village ?? "",
              address: edit.address ?? "",
            });
            const emailErr = validateEmail(edit.email ?? "");
            if (emailErr) errs.email = emailErr;
            if (hasErrors(errs)) {
              f.fail("Please check the highlighted fields.", errs);
              return;
            }
            save(undefined, edit);
          }}>
            <Input label="Full name" name="name" value={edit.name} error={f.fields.name}
              onChange={(e) => { setEdit({ ...edit, name: e.target.value }); f.clearField("name"); }} />
            <Input label="Email address" name="email" type="email" value={edit.email ?? ""} error={f.fields.email}
              onChange={(e) => { setEdit({ ...edit, email: e.target.value }); f.clearField("email"); }} />
            <LocationFields
              value={{ state: edit.state, district: edit.district, mandal: edit.mandal, village: edit.village }}
              errors={f.fields}
              onChange={(patch) => {
                setEdit({ ...edit, ...patch });
                for (const k of Object.keys(patch)) f.clearField(k);
              }}
            />
            <Textarea label="Full address" name="address" value={edit.address} error={f.fields.address}
              onChange={(e) => { setEdit({ ...edit, address: e.target.value }); f.clearField("address"); }} />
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
            ["Full name", p.name], ["Mobile number", p.mobile], ["Email address", p.email || "Not set"], ["Village", p.village], ["Mandal", p.mandal],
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
              const errs: Record<string, string> = {};
              const mobileErr = validateMobile(form.mobile);
              if (mobileErr) errs.mobile = mobileErr;
              const otpErr = validateOtp(form.otp);
              if (otpErr) errs.otp = otpErr;
              if (!form.password) errs.password = "Password is required";
              if (hasErrors(errs)) {
                f.fail("Please check the highlighted fields.", errs);
                return;
              }
              f.run(async () => {
                await api("farmer/profile/mobile", "POST", { mobile: form.mobile, otp: form.otp, password: form.password });
                await reload();
                setDialog(null);
                toast("Mobile number updated");
              });
            }}>
              <Input label="New mobile number" type="tel" inputMode="numeric" maxLength={10} value={form.mobile} error={f.fields.mobile}
                onChange={(e) => { setForm({ ...form, mobile: e.target.value.replace(/\D/g, "") }); f.clearField("mobile"); }} />
              <OtpField target="mobile" path="farmer/profile/otp" payload={{ mobile: form.mobile }} value={form.otp} error={f.fields.otp}
                onChange={(otp) => { setForm((x) => ({ ...x, otp })); f.clearField("otp"); }}
                onTargetError={(msg) => f.fail("Please check the highlighted fields.", { ...f.fields, mobile: msg })} />
              <Input label="Your password" type="password" value={form.password} error={f.fields.password}
                onChange={(e) => { setForm({ ...form, password: e.target.value }); f.clearField("password"); }} />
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
            const errs: Record<string, string> = {};
            if (!form.current) errs.current = "Enter your current password";
            const pwErr = validatePassword(form.password);
            if (pwErr) errs.password = pwErr;
            else if (form.current === form.password) errs.password = "Choose a different password from your current one";
            const confirmErr = validateConfirmPassword(form.password, form.confirmPassword);
            if (confirmErr) errs.confirmPassword = confirmErr;
            if (hasErrors(errs)) {
              f.fail("Please check the highlighted fields.", errs);
              return;
            }
            f.run(async () => {
              await api("farmer/password", "POST", { current: form.current, password: form.password, confirmPassword: form.confirmPassword });
              setDialog(null);
              toast("Password changed");
            });
          }}>
            <Input label="Current password" type="password" autoComplete="current-password" value={form.current} error={f.fields.current}
              onChange={(e) => { setForm({ ...form, current: e.target.value }); f.clearField("current"); }} />
            <Input label="New password" type={showPw ? "text" : "password"} autoComplete="new-password"
              hint="At least 8 characters, with a letter and a number."
              action={
                <button type="button" aria-label={showPw ? "Hide password" : "Show password"} onClick={() => setShowPw(!showPw)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-mist">
                  {showPw ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                </button>
              }
              value={form.password} error={f.fields.password}
              onChange={(e) => { setForm({ ...form, password: e.target.value }); f.clearField("password"); }} />
            <Input label="Confirm new password" type={showPw ? "text" : "password"} autoComplete="new-password"
              value={form.confirmPassword} error={f.fields.confirmPassword}
              onChange={(e) => { setForm({ ...form, confirmPassword: e.target.value }); f.clearField("confirmPassword"); }} />
            <Alert>{f.error}</Alert>
            <Button type="submit" busy={f.busy} className="w-full">Change password</Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
