"use client";
import Link from "next/link";
import { useState } from "react";
import { Lock, Smartphone, User } from "lucide-react";
import { api, useApi, useSubmit } from "@/lib/client";
import { AuthFrame } from "@/components/AuthFrame";
import { OtpField } from "@/components/OtpField";
import { Alert, Button, ErrorState, Input, Loading, Textarea } from "@/components/ui";

export default function Register() {
  const info = useApi<{ otp: boolean }>("public/info");
  const [d, setD] = useState({ name: "", mobile: "", password: "", confirmPassword: "", village: "", mandal: "", district: "", state: "Andhra Pradesh", address: "", otp: "" });
  const f = useSubmit();
  const bind = (key: keyof typeof d) => ({
    name: key,
    value: d[key],
    error: f.fields[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setD({ ...d, [key]: key === "mobile" ? e.target.value.replace(/\D/g, "") : e.target.value }),
  });

  return (
    <AuthFrame title="Create your account" sub="All fields are required.">
      {info.loading ? <Loading /> : info.error ? <ErrorState message={info.error} retry={info.reload} /> : (
        <form noValidate method="post" className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            f.run(async () => {
              await api("auth/register", "POST", d);
              window.location.assign("/home?welcome=1");
            });
          }}>
          <Input icon={User} label="Farmer full name" autoComplete="name" {...bind("name")} />
          <Input icon={Smartphone} label="Mobile number" type="tel" inputMode="numeric" maxLength={10} autoComplete="username" {...bind("mobile")} />
          <Input icon={Lock} label="Password" type="password" autoComplete="new-password" hint="At least 8 characters, with a letter and a number." {...bind("password")} />
          <Input icon={Lock} label="Confirm password" type="password" autoComplete="new-password" {...bind("confirmPassword")} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Village" {...bind("village")} />
            <Input label="Mandal" {...bind("mandal")} />
            <Input label="District" {...bind("district")} />
            <Input label="State" {...bind("state")} />
          </div>
          <Textarea label="Full address" autoComplete="street-address" {...bind("address")} />
          {info.data?.otp && (
            <OtpField path="auth/otp" payload={{ mobile: d.mobile, purpose: "register" }} value={d.otp} error={f.fields.otp}
              onChange={(otp) => setD((x) => ({ ...x, otp }))} />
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
