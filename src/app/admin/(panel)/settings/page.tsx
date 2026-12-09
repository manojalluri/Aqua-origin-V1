"use client";
import { useState } from "react";
import { api, changed, useApi, useSubmit } from "@/lib/client";
import { PERMISSION_LABEL, PERMISSIONS, type Permission, type SessionUser } from "@/lib/shared";
import { Alert, Button, Card, CardTitle, Check, Confirm, ErrorState, Input, Loading, Modal, PageHeader, Pill, Select, Tabs, useToast } from "@/components/ui";

type Company = { name: string; phone: string; email: string; address: string; notify_on_publish: boolean };
type Admin = { id: number; name: string; mobile: string; role: "admin" | "super_admin"; permissions: Permission[]; is_active: boolean };

function Profile({ me, part }: { me: SessionUser; part: "profile" | "prefs" }) {
  const [name, setName] = useState(me.name);
  const [prefs, setPrefs] = useState({ badge: me.prefs.badge !== false, popup: me.prefs.popup !== false });
  const f = useSubmit();
  const toast = useToast();
  return (
    <Card>
      <CardTitle>{part === "profile" ? "Admin profile" : "Notification preferences"}</CardTitle>
      <form noValidate className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        f.run(async () => { await api("admin/settings/profile", "PUT", { name, prefs }); changed(); toast(part === "profile" ? "Profile saved" : "Preferences saved"); });
      }}>
        {part === "profile" ? (
          <>
            <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} error={f.fields.name} />
            <Input label="Mobile number" value={me.mobile} disabled />
          </>
        ) : (
          <>
            <Check label="Show a badge for new selling requests" checked={prefs.badge} onChange={(e) => setPrefs({ ...prefs, badge: e.target.checked })} />
            <Check label="Show a pop-up when a new request arrives" checked={prefs.popup} onChange={(e) => setPrefs({ ...prefs, popup: e.target.checked })} />
          </>
        )}
        <Alert>{f.error}</Alert>
        <Button type="submit" busy={f.busy}>{part === "profile" ? "Save profile" : "Save preferences"}</Button>
      </form>
    </Card>
  );
}

function Password() {
  const [d, setD] = useState({ current: "", password: "", confirm: "" });
  const f = useSubmit();
  const toast = useToast();
  return (
    <Card>
      <CardTitle>Change password</CardTitle>
      <form noValidate className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        f.run(async () => {
          if (d.password !== d.confirm) throw new Error("The new passwords do not match.");
          await api("admin/settings/password", "POST", { current: d.current, password: d.password });
          setD({ current: "", password: "", confirm: "" });
          toast("Password changed");
        });
      }}>
        <Input label="Current password" type="password" autoComplete="current-password" value={d.current} onChange={(e) => setD({ ...d, current: e.target.value })} error={f.fields.current} />
        <Input label="New password" type="password" autoComplete="new-password" value={d.password} onChange={(e) => setD({ ...d, password: e.target.value })} error={f.fields.password} />
        <Input label="Confirm new password" type="password" autoComplete="new-password" value={d.confirm} onChange={(e) => setD({ ...d, confirm: e.target.value })} />
        <Alert>{f.error}</Alert>
        <Button type="submit" busy={f.busy}>Change password</Button>
      </form>
    </Card>
  );
}

function CompanyForm({ company, editable }: { company: Company; editable: boolean }) {
  const [d, setD] = useState(company);
  const f = useSubmit();
  const toast = useToast();
  const bind = (k: "name" | "phone" | "email" | "address") => ({
    value: d[k], disabled: !editable, error: f.fields[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setD({ ...d, [k]: e.target.value }),
  });
  return (
    <Card>
      <CardTitle>Company information</CardTitle>
      <form noValidate className="space-y-3" onSubmit={(e) => {
        e.preventDefault();
        f.run(async () => { await api("admin/settings/company", "PUT", d); toast("Company information saved"); });
      }}>
        <Input label="Company name" {...bind("name")} />
        <Input label="Contact phone" hint="Shown to farmers for help and password resets." {...bind("phone")} />
        <Input label="Email" type="email" {...bind("email")} />
        <Input label="Address" {...bind("address")} />
        <Check label="Tick “notify farmers” by default when publishing prices" disabled={!editable} checked={d.notify_on_publish}
          onChange={(e) => setD({ ...d, notify_on_publish: e.target.checked })} />
        <Alert>{f.error}</Alert>
        {editable ? <Button type="submit" busy={f.busy}>Save company information</Button> : <p className="text-sm text-muted">Only a Super Admin can change this.</p>}
      </form>
    </Card>
  );
}

const BLANK = { name: "", mobile: "", password: "", role: "admin" as Admin["role"], permissions: [...PERMISSIONS] as Permission[] };

function Accounts({ admins, myId, reload }: { admins: Admin[]; myId: number; reload: () => Promise<void> }) {
  const [form, setForm] = useState<(typeof BLANK & { id?: number }) | null>(null);
  const [toggle, setToggle] = useState<Admin | null>(null);
  const f = useSubmit();
  const toast = useToast();
  const done = async (msg: string) => { await reload(); setForm(null); setToggle(null); toast(msg); };

  return (
    <Card>
      <CardTitle action={<Button size="sm" onClick={() => (f.reset(), setForm(BLANK))}>Add administrator</Button>}>Account management</CardTitle>
      <ul className="divide-y divide-line">
        {admins.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div>
              <p className="font-bold">{a.name} {a.id === myId && <span className="font-normal text-muted">(you)</span>}</p>
              <p className="text-sm text-muted">
                {a.mobile} · {a.role === "super_admin" ? "Super Admin: complete access" : `Admin: ${a.permissions.map((p) => PERMISSION_LABEL[p]).join(", ") || "view dashboard only"}`}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <Pill className={a.is_active ? "bg-green-100 text-green-800" : "bg-slate-200 text-slate-700"}>{a.is_active ? "Active" : "Deactivated"}</Pill>
              {a.id !== myId && (
                <>
                  <Button variant="ghost" size="sm" onClick={() => (f.reset(), setForm({ id: a.id, name: a.name, mobile: a.mobile, password: "", role: a.role, permissions: a.permissions }))}>Edit access</Button>
                  <Button variant="ghost" size="sm" onClick={() => (f.reset(), setToggle(a))}>{a.is_active ? "Deactivate" : "Activate"}</Button>
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
      {form && (
        <Modal title={form.id ? `Edit ${form.name}` : "Add administrator"} onClose={() => setForm(null)}>
          <form noValidate className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            f.run(async () => {
              const { id, name, mobile, password, role, permissions } = form;
              if (id) await api(`admin/settings/admins/${id}`, "PATCH", { role, permissions, password: password || undefined });
              else await api("admin/settings/admins", "POST", { name, mobile, password, role, permissions });
              await done(id ? "Access updated" : "Administrator added");
            });
          }}>
            {!form.id && (
              <>
                <Input label="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={f.fields.name} />
                <Input label="Mobile number" inputMode="numeric" maxLength={10} value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, "") })} error={f.fields.mobile} />
              </>
            )}
            <Input label={form.id ? "New password" : "Password"} optional={!!form.id} type="password" autoComplete="new-password" value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })} error={f.fields.password} />
            <Select label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Admin["role"] })}>
              <option value="admin">Admin</option>
              <option value="super_admin">Super Admin</option>
            </Select>
            {form.role === "admin" && (
              <fieldset>
                <legend className="text-sm font-semibold">Permissions</legend>
                {PERMISSIONS.map((p) => (
                  <Check key={p} label={PERMISSION_LABEL[p]} checked={form.permissions.includes(p)}
                    onChange={(e) => setForm({ ...form, permissions: e.target.checked ? [...form.permissions, p] : form.permissions.filter((x) => x !== p) })} />
                ))}
              </fieldset>
            )}
            <Alert>{f.error}</Alert>
            <Button type="submit" busy={f.busy} className="w-full">Save</Button>
          </form>
        </Modal>
      )}
      {toggle && (
        <Confirm title={`${toggle.is_active ? "Deactivate" : "Activate"} ${toggle.name}?`} confirm={toggle.is_active ? "Deactivate" : "Activate"}
          variant={toggle.is_active ? "danger" : "primary"} busy={f.busy} error={f.error} onClose={() => setToggle(null)}
          onConfirm={() => f.run(async () => { await api(`admin/settings/admins/${toggle.id}`, "PATCH", { active: !toggle.is_active }); await done("Account updated"); })}>
          <p>{toggle.is_active ? "They will be signed out immediately." : "They will be able to sign in again."}</p>
        </Confirm>
      )}
    </Card>
  );
}

type Tab = "profile" | "password" | "company" | "prefs" | "accounts";

export default function Settings() {
  const { data, error, loading, reload } = useApi<{ me: SessionUser; company: Company; admins: Admin[] | null }>("admin/settings");
  const [tab, setTab] = useState<Tab>("profile");
  if (loading) return <Loading />;
  if (error || !data) return <ErrorState message={error!} retry={reload} />;
  const tabs: [Tab, string][] = [["profile", "Admin profile"], ["password", "Change password"], ["company", "Company information"], ["prefs", "Notification preferences"]];
  if (data.admins) tabs.push(["accounts", "Account management"]);
  return (
    <>
      <PageHeader title="Settings" sub="Profile, company and admin access" />
      <div className="mb-3.5"><Tabs label="Settings section" options={tabs} value={tab} onChange={setTab} /></div>
      <div className={tab === "accounts" ? "max-w-4xl" : "max-w-xl"}>
        {(tab === "profile" || tab === "prefs") && <Profile key={tab} me={data.me} part={tab} />}
        {tab === "password" && <Password />}
        {tab === "company" && <CompanyForm company={data.company} editable={data.me.role === "super_admin"} />}
        {tab === "accounts" && data.admins && <Accounts admins={data.admins} myId={data.me.id} reload={reload} />}
      </div>
    </>
  );
}
