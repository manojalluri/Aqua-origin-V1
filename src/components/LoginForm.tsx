"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Eye, EyeOff, Lock, Smartphone } from "lucide-react";
import { api, useSubmit } from "@/lib/client";
import { validateMobile } from "@/lib/validation";
import { Alert, Button, Input } from "./ui";

export function LoginForm({ endpoint, next, forgot }: { endpoint: string; next: string; forgot?: boolean }) {
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const f = useSubmit();
  return (
    <form noValidate method="post" className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fields: Record<string, string> = {};
        const mobileErr = validateMobile(mobile);
        if (mobileErr) fields.mobile = mobileErr;
        if (!password) fields.password = "Password is required";
        if (Object.keys(fields).length) {
          f.fail("Please check the highlighted fields.", fields);
          return;
        }
        f.run(async () => {
          await api(endpoint, "POST", { mobile: mobile.trim(), password });
          window.location.assign(next);
        });
      }}>
      <Input icon={Smartphone} label="Mobile number" name="mobile" type="tel" inputMode="numeric" autoComplete="username" maxLength={10} placeholder="10-digit number"
        value={mobile} onChange={(e) => { setMobile(e.target.value.replace(/\D/g, "")); f.clearField("mobile"); }} error={f.fields.mobile} />
      <Input icon={Lock} label="Password" name="password" type={show ? "text" : "password"} autoComplete="current-password" placeholder="Your password"
        value={password} onChange={(e) => { setPassword(e.target.value); f.clearField("password"); }} error={f.fields.password}
        action={
          <button type="button" aria-label={show ? "Hide password" : "Show password"} onClick={() => setShow(!show)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-mist">
            {show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        } />
      {forgot && (
        <p className="text-right text-sm">
          <Link href="/forgot-password" className="font-semibold text-sea">Forgot password?</Link>
        </p>
      )}
      <Alert>{f.error}</Alert>
      <Button type="submit" variant="cta" busy={f.busy} className="w-full" size="lg">Login <ArrowRight className="size-5" aria-hidden /></Button>
    </form>
  );
}
