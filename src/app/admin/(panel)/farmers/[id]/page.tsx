"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Eye, EyeOff, Phone } from "lucide-react";
import { api, useApi, useSubmit } from "@/lib/client";
import { fmtDate, num, type Status } from "@/lib/shared";
import { hasErrors, validateConfirmPassword, validateMobile, validatePassword } from "@/lib/validation";
import { Alert, btn, Button, Card, CardTitle, Confirm, DataTable, Details, Empty, ErrorState, Input, Loading, Modal, PageHeader, Pill, StatusBadge, useToast } from "@/components/ui";

export default function Farmer() {
  const { id } = useParams<{ id: string }>();
  const { data: x, error, loading, reload } = useApi(`admin/farmers/${id}`);
  const [dialog, setDialog] = useState<"active" | "password" | "mobile" | null>(null);
  const [value, setValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPw, setShowPw] = useState(false);
  const f = useSubmit();
  const toast = useToast();
  const open = (d: typeof dialog) => (f.reset(), setValue(""), setConfirm(""), setShowPw(false), setDialog(d));
  const done = async (msg: string) => { await reload(); setDialog(null); toast(msg); };

  if (loading) return <Loading />;
  if (error || !x) return <ErrorState message={error!} retry={reload} />;

  return (
    <div className="space-y-4">
      <PageHeader title={x.name} back="/admin/farmers" sub={`Registered ${fmtDate(x.created_at)}`}>
        <a href={`tel:+91${x.mobile}`} className={btn("primary", "sm")}><Phone className="size-4" aria-hidden /> Call</a>
        <Button variant="secondary" size="sm" onClick={() => open("password")}>Reset password</Button>
        <Button variant="secondary" size="sm" onClick={() => open("mobile")}>Change mobile</Button>
        <Button variant={x.is_active ? "danger" : "success"} size="sm" onClick={() => open("active")}>{x.is_active ? "Deactivate" : "Activate"}</Button>
      </PageHeader>
      <Card className="max-w-2xl">
        <CardTitle action={<Pill className={x.is_active ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-700"}>{x.is_active ? "Active" : "Deactivated"}</Pill>}>Registered information</CardTitle>
        {x.photo && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={x.photo} alt="" className="mb-2 size-20 rounded-full object-cover" />
        )}
        <Details items={[
          ["Full name", x.name], ["Mobile number", x.mobile], ["Email address", x.email || "Not provided"], ["Village", x.village], ["Mandal", x.mandal],
          ["District", x.district], ["State", x.state], ["Full address", x.address],
        ]} />
      </Card>
      <section>
        <CardTitle>Selling requests</CardTitle>
        {x.requests.length === 0 ? <Empty title="No selling requests yet." /> : (
          <DataTable<any>
            rows={x.requests}
            keyOf={(r) => r.id}
            columns={[
              { label: "Request ID", cell: (r) => <span className="font-bold">{r.request_number}</span> },
              { label: "Count", cell: (r) => r.prawn_count },
              { label: "Qty (KG)", cell: (r) => num(r.quantity_kg) },
              { label: "Harvest", cell: (r) => fmtDate(r.expected_harvest_date) },
              { label: "Submitted", cell: (r) => fmtDate(r.created_at) },
              { label: "Status", cell: (r) => <StatusBadge status={r.status as Status} /> },
              { label: "Action", cell: (r) => x.canOpenRequests ? <Link href={`/admin/requests/${r.id}`} className={btn("secondary", "sm")}>View Details</Link> : "–" },
            ]}
          />
        )}
      </section>

      {dialog === "active" && (
        <Confirm title={x.is_active ? "Deactivate account?" : "Activate account?"} confirm={x.is_active ? "Deactivate" : "Activate"}
          variant={x.is_active ? "danger" : "success"} busy={f.busy} error={f.error} onClose={() => setDialog(null)}
          onConfirm={() => f.run(async () => {
            await api(`admin/farmers/${id}/active`, "POST", { active: !x.is_active });
            await done("Account updated");
          })}>
          <p>{x.is_active ? `${x.name} will be signed out and cannot sign in or send requests.` : `${x.name} will be able to sign in again.`}</p>
        </Confirm>
      )}
      {(dialog === "password" || dialog === "mobile") && (
        <Modal title={dialog === "password" ? "Reset password" : "Change mobile number"} onClose={() => setDialog(null)}>
          <Alert kind="warning">Confirm the farmer&rsquo;s identity by phone before making this change. They will be signed out.</Alert>
          <form noValidate className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            const errs: Record<string, string> = {};
            if (dialog === "password") {
              const pwErr = validatePassword(value);
              if (pwErr) errs.password = pwErr;
              const confirmErr = validateConfirmPassword(value, confirm);
              if (confirmErr) errs.confirmPassword = confirmErr;
            } else {
              const mobileErr = validateMobile(value);
              if (mobileErr) errs.mobile = mobileErr;
            }
            if (hasErrors(errs)) {
              f.fail("Please check the highlighted fields.", errs);
              return;
            }
            f.run(async () => {
              await api(`admin/farmers/${id}/account`, "POST", { [dialog]: value });
              await done(dialog === "password" ? "Password reset" : "Mobile number changed");
            });
          }}>
            {dialog === "password" ? (
              <>
                <Input label="New temporary password" type={showPw ? "text" : "password"} value={value}
                  onChange={(e) => { setValue(e.target.value); f.clearField("password"); }} error={f.fields.password}
                  autoComplete="off" hint="At least 8 characters, with a letter and a number."
                  action={
                    <button type="button" aria-label={showPw ? "Hide password" : "Show password"} onClick={() => setShowPw(!showPw)} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-mist">
                      {showPw ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
                    </button>
                  } />
                <Input label="Confirm temporary password" type={showPw ? "text" : "password"} value={confirm}
                  onChange={(e) => { setConfirm(e.target.value); f.clearField("confirmPassword"); }} error={f.fields.confirmPassword} autoComplete="off" />
              </>
            ) : (
              <Input label="New mobile number" inputMode="numeric" maxLength={10} value={value}
                onChange={(e) => { setValue(e.target.value.replace(/\D/g, "")); f.clearField("mobile"); }} error={f.fields.mobile} />
            )}
            <Alert>{f.error}</Alert>
            <Button type="submit" busy={f.busy} className="w-full">Save</Button>
          </form>
        </Modal>
      )}
    </div>
  );
}
