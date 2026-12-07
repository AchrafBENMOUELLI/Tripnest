import { describe, expect, it } from "vitest";
import type { ChatMessage } from "@/types";
import { byDay, lastSeenId, markMineRead, mergeMessages } from "./chat";

const msg = (id: number, senderId: number, createdAt: string, readAt: string | null = null): ChatMessage => ({
  id,
  body: `m${id}`,
  senderId,
  createdAt,
  readAt,
});

describe("mergeMessages", () => {
  it("keeps each message once, in the order written, whichever way it arrived", () => {
    const list = [msg(1, 3, "2027-01-10T10:00:00Z"), msg(3, 2, "2027-01-10T10:02:00Z")];
    const merged = mergeMessages(list, [msg(2, 3, "2027-01-10T10:01:00Z"), msg(3, 2, "2027-01-10T10:02:00Z")]);
    expect(merged.map((m) => m.id)).toEqual([1, 2, 3]);
  });
});

describe("markMineRead / lastSeenId", () => {
  it('marks my messages read up to that moment, and puts "Seen" under my last one', () => {
    const list = [msg(1, 3, "2027-01-10T10:00:00Z"), msg(2, 2, "2027-01-10T10:01:00Z"), msg(3, 3, "2027-01-10T10:02:00Z")];
    expect(lastSeenId(list, 3)).toBeNull();
    const read = markMineRead(list, 3, "2027-01-10T10:05:00Z");
    expect(read.map((m) => m.readAt)).toEqual(["2027-01-10T10:05:00Z", null, "2027-01-10T10:05:00Z"]);
    expect(lastSeenId(read, 3)).toBe(3);
  });

  it("doesn't mark a message written after the other person read", () => {
    const read = markMineRead([msg(1, 3, "2027-01-10T10:06:00Z")], 3, "2027-01-10T10:05:00Z");
    expect(read[0].readAt).toBeNull();
  });
});

describe("byDay", () => {
  it("groups by day and names today and yesterday", () => {
    const now = new Date(2027, 0, 10, 15, 0);
    const at = (day: number, hour: number) => new Date(2027, 0, day, hour).toISOString();
    const groups = byDay([msg(1, 3, at(8, 9)), msg(2, 2, at(9, 9)), msg(3, 3, at(10, 9)), msg(4, 2, at(10, 11))], now);
    expect(groups.map((g) => [g.when, g.messages.length])).toEqual([
      ["earlier", 1],
      ["yesterday", 1],
      ["today", 2],
    ]);
  });
});
