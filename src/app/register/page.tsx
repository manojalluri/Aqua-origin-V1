"use client";
import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff, Lock, Mail, Smartphone, User } from "lucide-react";
import { api, useApi, useSubmit } from "@/lib/client";
import { hasErrors, validateConfirmPassword, validateEmail, validateMobile, validateOtp, validatePassword, validateProfileFields } from "@/lib/validation";
import { AuthFrame } from "@/components/AuthFrame";
import { LocationFields } from "@/components/LocationFields";
import { OtpField } from "@/components/OtpField";
import { Alert, Button, ErrorState, Input, Loading, Textarea } from "@/components/ui";

export default function Register() {
  const info = useApi<{ otp: boolean }>("public/info");
  const [d, setD] = useState({ name: "", mobile: "", email: "", password: "", confirmPassword: "", village: "", mandal: "", district: "", state: "Andhra Pradesh", address: "", otp: "" });
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const f = useSubmit();

  const update = (patch: Partial<typeof d>) => {
    setD((prev) => ({ ...prev, ...patch }));
    for (const k of Object.keys(patch)) f.clearField(k);
  };

  const bind = (key: keyof typeof d) => ({
    name: key,
    value: d[key],
    error: f.fields[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      update({ [key]: key === "mobile" ? e.target.value.replace(/\D/g, "") : e.target.value }),
  });

  const validate = () => {
    const errors = validateProfileFields(d);
    const mobileErr = validateMobile(d.mobile);
    if (mobileErr) errors.mobile = mobileErr;
    const emailErr = validateEmail(d.email);
    if (emailErr) errors.email = emailErr;
    const pwErr = validatePassword(d.password);
    if (pwErr) errors.password = pwErr;
    const confirmErr = validateConfirmPassword(d.password, d.confirmPassword);
    if (confirmErr) errors.confirmPassword = confirmErr;
    if (info.data?.otp) {
      const otpErr = validateOtp(d.otp);
      if (otpErr) errors.otp = otpErr;
    }
    return errors;
  };

  const toggle = (shown: boolean, setShown: (v: boolean) => void, label: string) => (
    <button type="button" aria-label={label} onClick={() => setShown(!shown)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-mist">
      {shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
    </button>
  );

  return (
    <AuthFrame title="Create your account" sub="All fields are required.">
      {info.loading ? <Loading /> : info.error ? <ErrorState message={info.error} retry={info.reload} /> : (
        <form noValidate method="post" className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const errors = validate();
            if (hasErrors(errors)) {
              f.fail("Please check the highlighted fields.", errors);
              return;
            }
            f.run(async () => {
              await api("auth/register", "POST", d);
              window.location.assign("/home?welcome=1");
            });
          }}>
          <Input icon={User} label="Farmer full name" autoComplete="name" placeholder="Enter your full name" {...bind("name")} />
          <Input icon={Smartphone} label="Mobile number" type="tel" inputMode="numeric" maxLength={10} autoComplete="username" placeholder="10-digit number" {...bind("mobile")} />
          <Input icon={Mail} label="Email address" type="email" autoComplete="email" placeholder="you@example.com" hint="Used to recover your password if you forget it." {...bind("email")} />
          <Input icon={Lock} label="Password" type={showPw ? "text" : "password"} autoComplete="new-password"
            hint="At least 8 characters, with a letter and a number."
            action={toggle(showPw, setShowPw, showPw ? "Hide password" : "Show password")} {...bind("password")} />
          <Input icon={Lock} label="Confirm password" type={showConfirm ? "text" : "password"} autoComplete="new-password"
            action={toggle(showConfirm, setShowConfirm, showConfirm ? "Hide confirm password" : "Show confirm password")} {...bind("confirmPassword")} />
          <LocationFields value={d} errors={f.fields} onChange={update} />
          <Textarea label="Full address" autoComplete="street-address" placeholder="Door no, street / landmark, pincode" {...bind("address")} />
          {info.data?.otp && (
            <OtpField path="auth/otp" payload={{ mobile: d.mobile, purpose: "register" }} value={d.otp} error={f.fields.otp}
              onChange={(otp) => update({ otp })} onTargetError={(msg) => f.fail("Please check the highlighted fields.", { ...f.fields, mobile: msg })} />
          )}
          <Alert>{f.error}</Alert>
          <Button type="submit" busy={f.busy} className="w-full" size="lg">Create account</Button>
        </form>
      )}
      <p className="mt-4 text-center text-sm">
        Already registered? <Link href="/login" className="font-bold text-sea">Sign in</Link>
      </p>
    </AuthFrame>
  );
}
