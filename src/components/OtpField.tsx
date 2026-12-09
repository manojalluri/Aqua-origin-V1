"use client";
import { useEffect, useState } from "react";
import { api, useSubmit } from "@/lib/client";
import { Alert, Button, Input } from "./ui";

/** "Send code" button plus the code input. */
export function OtpField({ path, payload, value, onChange, error }: {
  path: string; payload: Record<string, string>; value: string; onChange: (v: string) => void; error?: string;
}) {
  const [wait, setWait] = useState(0);
  const send = useSubmit();
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  return (
    <div className="space-y-2">
      <Button variant="secondary" busy={send.busy} disabled={wait > 0}
        onClick={() => send.run(async () => { await api(path, "POST", payload); setWait(30); })}>
        {wait ? `Code sent. Resend in ${wait}s` : "Send verification code"}
      </Button>
      <Alert>{send.fields.mobile ?? send.error}</Alert>
      <Input label="Verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} error={error} />
    </div>
  );
}
