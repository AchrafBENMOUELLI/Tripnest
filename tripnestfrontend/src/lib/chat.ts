import type { ChatMessage } from "@/types";

/**
 * Adds messages to a conversation: once each (a message can come back from the send action and
 * from the live connection), in the order they were written.
 */
export function mergeMessages(list: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  const byId = new Map(list.map((msg) => [msg.id, msg]));
  for (const msg of incoming) byId.set(msg.id, { ...byId.get(msg.id), ...msg });
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

/** The other person read everything I sent until `readAt`. */
export function markMineRead(list: ChatMessage[], meId: number, readAt: string): ChatMessage[] {
  return list.map((msg) => (msg.senderId === meId && !msg.readAt && msg.createdAt <= readAt ? { ...msg, readAt } : msg));
}

/** My last message, if the other person has read it: "Seen" goes under it. */
export function lastSeenId(list: ChatMessage[], meId: number): number | null {
  const last = list.findLast((msg) => msg.senderId === meId);
  return last?.readAt ? last.id : null;
}

/** Day key of a moment, in the reader's time zone ("2027-01-10"). */
const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Messages grouped by day, for the date lines between them. `now` decides "today" and "yesterday". */
export function byDay(list: ChatMessage[], now = new Date()): { day: string; when: "today" | "yesterday" | "earlier"; messages: ChatMessage[] }[] {
  const today = dayKey(now.toISOString());
  const yesterday = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1, 12).toISOString());
  const groups: { day: string; when: "today" | "yesterday" | "earlier"; messages: ChatMessage[] }[] = [];
  for (const msg of list) {
    const day = dayKey(msg.createdAt);
    const last = groups.at(-1);
    if (last?.day === day) last.messages.push(msg);
    else groups.push({ day, when: day === today ? "today" : day === yesterday ? "yesterday" : "earlier", messages: [msg] });
  }
  return groups;
}
