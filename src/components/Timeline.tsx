import { fmtDateTime, STATUS_LABEL, type Status } from "@/lib/shared";

export type Event = { status: Status; farmer_message: string; created_at: string };
export function Timeline({ events }: { events: Event[] }) {
  return (
    <ol className="space-y-3 border-l-2 border-line pl-4">
      {events.map((e, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[1.4rem] top-1.5 size-2.5 rounded-full bg-sea" aria-hidden />
          <p className="font-semibold">{STATUS_LABEL[e.status]}</p>
          <p className="text-xs text-muted">{fmtDateTime(e.created_at)}</p>
          {e.farmer_message && <p className="mt-1 rounded-lg bg-mist px-3 py-2 text-sm">{e.farmer_message}</p>}
        </li>
      ))}
    </ol>
  );
}
