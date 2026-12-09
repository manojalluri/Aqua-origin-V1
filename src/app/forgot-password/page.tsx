"use client";
import Link from "next/link";
import { useState } from "react";
import { Phone } from "lucide-react";
import { api, useApi, useSubmit } from "@/lib/client";
import { AuthFrame } from "@/components/AuthFrame";
import { OtpField } from "@/components/OtpField";
import { Alert, btn, Button, ErrorState, Input, Loading } from "@/components/ui";

export default function Forgot() {
  const info = useApi<{ otp: boolean; company: { phone: string } }>("public/info");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  const f = useSubmit();

  return (
    <AuthFrame title="Forgot password" sub="Set a new password for your farmer account.">
      {info.loading ? <Loading rows={1} /> : info.error ? <ErrorState message={info.error} retry={info.reload} /> : done ? (
        <Alert kind="success">Password updated. You can sign in now.</Alert>
      ) : !info.data!.otp ? (
        <div className="space-y-3">
          <Alert kind="info">Online password reset (SMS code) is not available yet. Contact Aqua Origin and our team will set a new password after confirming your identity.</Alert>
          {info.data!.company.phone ? (
            <a href={`tel:${info.data!.company.phone}`} className={btn("primary", "lg") + " w-full"}>
              <Phone className="size-5" aria-hidden /> Call {info.data!.company.phone}
            </a>
          ) : (
            <p className="text-sm text-muted">The company phone number has not been added yet. Please contact your Aqua Origin representative.</p>
          )}
        </div>
      ) : (
        <form noValidate method="post" className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            f.run(async () => {
              await api("auth/reset-password", "POST", { mobile, otp, password });
              setDone(true);
            });
          }}>
          <Input label="Registered mobile number" type="tel" inputMode="numeric" maxLength={10} value={mobile}
            onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))} error={f.fields.mobile} />
          <OtpField path="auth/otp" payload={{ mobile, purpose: "reset" }} value={otp} onChange={setOtp} error={f.fields.otp} />
          <Input label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} error={f.fields.password} />
          <Alert>{f.error}</Alert>
          <Button type="submit" busy={f.busy} className="w-full">Set new password</Button>
        </form>
      )}
      <p className="mt-4 text-center text-sm"><Link href="/login" className="font-bold text-sea">Back to sign in</Link></p>
    </AuthFrame>
  );
}
