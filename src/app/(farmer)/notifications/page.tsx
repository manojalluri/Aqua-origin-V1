"use client";
import Link from "next/link";
import { useState } from "react";
import { api, changed, useApi, useSubmit } from "@/lib/client";
import { CATEGORIES, FARMER_CATEGORY_LABEL, fmtDateTime, type Category } from "@/lib/shared";
import { Alert, Button, cx, Empty, ErrorState, Loading, PageHeader, Pill } from "@/components/ui";

type Item = { id: number; title: string; body: string; category: Category; published_at: string; read: boolean };

export default function Notifications() {
  const { data, error, loading, reload } = useApi<{ items: Item[] }>("farmer/notifications", 20000);
  const [filter, setFilter] = useState<Category | "all">("all");
  const act = useSubmit();
  if (loading) return <Loading rows={4} />;
  if (error || !data) return <ErrorState message={error!} retry={reload} />;
  const items = data.items.filter((n) => filter === "all" || n.category === filter);
  const unread = data.items.filter((n) => !n.read).length;
  const markRead = (path: string) => act.run(async () => { await api(path, "POST"); changed(); });

  return (
    <>
      <PageHeader title="Notifications" sub={unread ? `${unread} unread` : "All read"}>
        {unread > 0 && <Button variant="secondary" size="sm" busy={act.busy} onClick={() => markRead("farmer/notifications/read-all")}>Mark all as read</Button>}
      </PageHeader>
      <div className="mb-3 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by category">
        {(["all", ...CATEGORIES] as const).map((c) => (
          <button key={c} aria-pressed={filter === c} onClick={() => setFilter(c)}
            className={cx("min-h-9 shrink-0 rounded-full border px-3.5 text-sm font-semibold", filter === c ? "border-ocean bg-ocean text-white" : "border-line bg-white")}>
            {c === "all" ? "All" : FARMER_CATEGORY_LABEL[c]}
          </button>
        ))}
      </div>
      <Alert>{act.error}</Alert>
      {items.length === 0 ? (
        <Empty title="You're all caught up!">{filter === "all" ? "New updates from Aqua Origin will appear here." : "Nothing in this category."}</Empty>
      ) : (
        <ul className="space-y-3">
          {items.map((n) => (
            <li key={n.id} className={cx("rounded-2xl border bg-white p-4", n.read ? "border-line" : "border-blue-200 border-l-4 border-l-flame shadow-card")}>
              <Link href={`/notifications/${n.id}`} className="block">
                <div className="flex items-start justify-between gap-2">
                  <p className={cx("font-bold", n.read && "font-semibold text-muted")}>{n.title}</p>
                  <Pill className={n.read ? "bg-slate-100 text-slate-600" : "bg-amber-200 text-amber-950"}>{n.read ? "Read" : "Unread"}</Pill>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{n.body}</p>
                <p className="mt-2 text-xs text-muted">{FARMER_CATEGORY_LABEL[n.category]} · {fmtDateTime(n.published_at)}</p>
              </Link>
              {!n.read && (
                <button onClick={() => markRead(`farmer/notifications/${n.id}/read`)} className="mt-1 min-h-8 text-sm font-semibold text-sea">Mark as read</button>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
