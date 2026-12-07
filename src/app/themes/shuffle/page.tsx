import type { Metadata } from "next";
import { randomBytes } from "node:crypto";
import { getTagVocabulary, listThemesForTab } from "@/lib/queries";
import { getParticipantId } from "@/lib/participant";
import { ThemesView } from "../_shared/ThemesView";

export const metadata: Metadata = { title: "テーマ一覧", robots: { index: false } };

// ランダムタブ。開くたびに並びの種を作り直すため動的描画
// (以前の「ランダムに開く」(要望#4575)の置き換え。/themes/random は外部リンク用に残す)
export const dynamic = "force-dynamic";

export default async function ShuffleThemesPage() {
  const seed = randomBytes(6).toString("hex");
  const participantId = await getParticipantId();
  const [tagVocabulary, items] = await Promise.all([
    getTagVocabulary(),
    listThemesForTab("shuffle", participantId, 0, undefined, undefined, undefined, "or", [], seed),
  ]);
  return (
    <ThemesView
      tab="shuffle"
      seed={seed}
      items={items}
      tagVocabulary={tagVocabulary}
      personalize={false}
    />
  );
}
