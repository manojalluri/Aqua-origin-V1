"use client";
import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff, Lock, Mail, Phone, Smartphone } from "lucide-react";
import { api, useApi, useSubmit } from "@/lib/client";
import { hasErrors, validateConfirmPassword, validateEmail, validateMobile, validateOtp, validatePassword } from "@/lib/validation";
import { AuthFrame } from "@/components/AuthFrame";
import { OtpField } from "@/components/OtpField";
import { Alert, btn, Button, ErrorState, Input, Loading, Tabs, Textarea } from "@/components/ui";

export default function Forgot() {
  const info = useApi<{ otp: boolean; emailReset: boolean; company: { phone: string } }>("public/info");
  const [channel, setChannel] = useState<"email" | "sms">("email");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [note, setNote] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [done, setDone] = useState<"reset" | "request" | null>(null);
  const f = useSubmit();

  const toggle = (shown: boolean, setShown: (v: boolean) => void, label: string) => (
    <button type="button" aria-label={label} onClick={() => setShown(!shown)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-mist">
      {shown ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
    </button>
  );

  const canEmail = !!info.data?.emailReset;
  const canSms = !!info.data?.otp;
  const activeChannel: "email" | "sms" | "request" =
    canEmail && canSms ? channel : canEmail ? "email" : canSms ? "sms" : "request";

  return (
    <AuthFrame title="Forgot password" sub="Recover your farmer account using your registered email.">
      {info.loading ? <Loading rows={1} /> : info.error ? <ErrorState message={info.error} retry={info.reload} /> : done === "reset" ? (
        <div className="space-y-3">
          <Alert kind="success">Password updated successfully. You can sign in with your new password now.</Alert>
          <Link href="/login" className={btn("cta", "lg") + " w-full"}>Go to sign in</Link>
        </div>
      ) : done === "request" ? (
        <div className="space-y-3">
          <Alert kind="success">
            If an account exists for {email || mobile}, our team has received your password reset request and will contact you shortly.
          </Alert>
          {info.data!.company.phone && (
            <a href={`tel:${info.data!.company.phone}`} className={btn("primary", "lg") + " w-full"}>
              <Phone className="size-5" aria-hidden /> Call Aqua Origin ({info.data!.company.phone})
            </a>
          )}
        </div>
      ) : activeChannel === "request" ? (
        <div className="space-y-3">
          <Alert kind="info">
            Enter your registered email address below and the Aqua Origin team will verify your identity and reset your password.
          </Alert>
          <form noValidate method="post" className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const errors: Record<string, string> = {};
              const emailErr = validateEmail(email);
              if (emailErr) errors.email = emailErr;
              if (note.trim().length > 200) errors.note = "Note is too long";
              if (hasErrors(errors)) {
                f.fail("Please check the highlighted fields.", errors);
                return;
              }
              f.run(async () => {
                await api("auth/request-password-reset", "POST", { email: email.trim().toLowerCase(), note: note.trim() });
                setDone("request");
              });
            }}>
            <Input icon={Mail} label="Registered email address" name="email" type="email" autoComplete="email" placeholder="you@example.com"
              value={email} onChange={(e) => { setEmail(e.target.value); f.clearField("email"); }} error={f.fields.email} />
            <Textarea label="Note for our team" name="note" optional maxLength={200} placeholder="Optional (e.g. mobile number or village name)"
              value={note} onChange={(e) => { setNote(e.target.value); f.clearField("note"); }} error={f.fields.note} />
            <Alert>{f.error}</Alert>
            <Button type="submit" busy={f.busy} className="w-full" size="lg">Request password reset</Button>
          </form>
          {info.data!.company.phone && (
            <a href={`tel:${info.data!.company.phone}`} className={btn("secondary", "md") + " w-full"}>
              <Phone className="size-4" aria-hidden /> Or call {info.data!.company.phone}
            </a>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {canEmail && canSms && (
            <Tabs label="Recovery method" options={[["email", "Email code"], ["sms", "SMS code"]]} value={channel}
              onChange={(v) => { setChannel(v); setOtp(""); f.reset(); }} />
          )}
          <form noValidate method="post" className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const errors: Record<string, string> = {};
              if (activeChannel === "email") {
                const emailErr = validateEmail(email);
                if (emailErr) errors.email = emailErr;
              } else {
                const mobileErr = validateMobile(mobile);
                if (mobileErr) errors.mobile = mobileErr;
              }
              const otpErr = validateOtp(otp);
              if (otpErr) errors.otp = otpErr;
              const pwErr = validatePassword(password);
              if (pwErr) errors.password = pwErr;
              const confirmErr = validateConfirmPassword(password, confirmPassword);
              if (confirmErr) errors.confirmPassword = confirmErr;
              if (hasErrors(errors)) {
                f.fail("Please check the highlighted fields.", errors);
                return;
              }
              f.run(async () => {
                if (activeChannel === "email") {
                  await api("auth/reset-password-email", "POST", { email: email.trim().toLowerCase(), otp: otp.trim(), password, confirmPassword });
                } else {
                  await api("auth/reset-password", "POST", { mobile: mobile.trim(), otp: otp.trim(), password, confirmPassword });
                }
                setDone("reset");
              });
            }}>
            {activeChannel === "email" ? (
              <>
                <Input icon={Mail} label="Registered email address" name="email" type="email" autoComplete="email" placeholder="you@example.com"
                  value={email} onChange={(e) => { setEmail(e.target.value); f.clearField("email"); }} error={f.fields.email} />
                <OtpField target="email" path="auth/email-otp" payload={{ email: email.trim().toLowerCase() }} value={otp} error={f.fields.otp}
                  onChange={(v) => { setOtp(v); f.clearField("otp"); }}
                  onTargetError={(msg) => f.fail("Please check the highlighted fields.", { ...f.fields, email: msg })} />
              </>
            ) : (
              <>
                <Input icon={Smartphone} label="Registered mobile number" name="mobile" type="tel" inputMode="numeric" maxLength={10} placeholder="10-digit number"
                  value={mobile} onChange={(e) => { setMobile(e.target.value.replace(/\D/g, "")); f.clearField("mobile"); }} error={f.fields.mobile} />
                <OtpField target="mobile" path="auth/otp" payload={{ mobile, purpose: "reset" }} value={otp} error={f.fields.otp}
                  onChange={(v) => { setOtp(v); f.clearField("otp"); }}
                  onTargetError={(msg) => f.fail("Please check the highlighted fields.", { ...f.fields, mobile: msg })} />
              </>
            )}
            <Input icon={Lock} label="New password" name="password" type={showPw ? "text" : "password"} autoComplete="new-password"
              hint="At least 8 characters, with a letter and a number."
              action={toggle(showPw, setShowPw, showPw ? "Hide password" : "Show password")}
              value={password} onChange={(e) => { setPassword(e.target.value); f.clearField("password"); }} error={f.fields.password} />
            <Input icon={Lock} label="Confirm new password" name="confirmPassword" type={showConfirm ? "text" : "password"} autoComplete="new-password"
              action={toggle(showConfirm, setShowConfirm, showConfirm ? "Hide confirm password" : "Show confirm password")}
              value={confirmPassword} onChange={(e) => { setConfirmPassword(e.target.value); f.clearField("confirmPassword"); }} error={f.fields.confirmPassword} />
            <Alert>{f.error}</Alert>
            <Button type="submit" busy={f.busy} className="w-full" size="lg">Set new password</Button>
          </form>
        </div>
      )}
      <p className="mt-4 text-center text-sm"><Link href="/login" className="font-bold text-sea">Back to sign in</Link></p>
    </AuthFrame>
  );
}
