"use client";
import { useEffect, useState } from "react";
import { api, useSubmit } from "@/lib/client";
import { validateEmail, validateMobile } from "@/lib/validation";
import { Alert, Button, Input } from "./ui";

/** "Send code" button plus the code input (supports mobile SMS or email recovery). */
export function OtpField({ path, payload, value, onChange, error, onTargetError, target = "mobile" }: {
  path: string; payload: Record<string, string>; value: string; onChange: (v: string) => void;
  error?: string; onTargetError?: (msg: string) => void; target?: "mobile" | "email";
}) {
  const [wait, setWait] = useState(0);
  const [sent, setSent] = useState(false);
  const send = useSubmit();
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  return (
    <div className="space-y-2">
      <Button variant="secondary" busy={send.busy} disabled={wait > 0}
        onClick={() => {
          const err = target === "email"
            ? validateEmail(payload.email ?? "")
            : validateMobile(payload.mobile ?? "");
          if (err) {
            onTargetError?.(err);
            send.fail(err, { [target]: err });
            return;
          }
          send.run(async () => {
            await api(path, "POST", payload);
            setSent(true);
            setWait(30);
          });
        }}>
        {wait ? `Code sent. Resend in ${wait}s` : "Send verification code"}
      </Button>
      {sent && !send.error && (
        <Alert kind="success">
          {target === "email"
            ? "If an account exists for that email, a 6-digit verification code has been sent."
            : "Verification code sent to your mobile number."}
        </Alert>
      )}
      <Alert>{send.fields[target] ?? send.error}</Alert>
      <Input label="Verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6-digit code"
        value={value} onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))} error={error}
        hint="Enter the 6-digit code (valid for 10 minutes)." />
    </div>
  );
}
