"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { api, changed, useApi } from "@/lib/client";
import { FARMER_CATEGORY_LABEL, fmtDateTime, type Category } from "@/lib/shared";
import { btn, Card, ErrorState, Loading, PageHeader } from "@/components/ui";

type Item = { id: number; title: string; body: string; category: Category; published_at: string; request_id: number | null; read: boolean };

export default function Notification() {
  const { id } = useParams<{ id: string }>();
  const { data, error, loading, reload } = useApi<Item>(`farmer/notifications/${id}`);
  const unread = data && !data.read;
  // Opening a notification marks it as read.
  useEffect(() => {
    if (unread) api(`farmer/notifications/${id}/read`, "POST").then(changed).catch(() => {});
  }, [unread, id]);

  return (
    <>
      <PageHeader title="Notification" back="/notifications" />
      {loading ? <Loading rows={1} /> : error || !data ? <ErrorState message={error!} retry={reload} /> : (
        <Card>
          <p className="text-xs font-semibold text-muted">{FARMER_CATEGORY_LABEL[data.category]} · {fmtDateTime(data.published_at)}</p>
          <h2 className="mt-1 text-lg font-bold">{data.title}</h2>
          <p className="mt-3 whitespace-pre-line break-words">{data.body}</p>
          {data.request_id && <Link href={`/requests/${data.request_id}`} className={btn("primary") + " mt-4"}>View request</Link>}
          {data.category === "price_update" && <Link href="/prices" className={btn("primary") + " mt-4"}>View prices</Link>}
        </Card>
      )}
    </>
  );
}
