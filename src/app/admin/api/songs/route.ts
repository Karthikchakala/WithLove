import { z } from "zod";
import { track } from "@/features/events/schema";
import { isOwnerRequest } from "@/lib/auth";

const results = z.object({
  results: z.array(
    z.object({ trackId: z.number(), trackName: z.string(), artistName: z.string(), artworkUrl100: z.string(), previewUrl: z.string() }).nullable().catch(null),
  ),
});

/** Apple allows about 20 searches a minute, so results are remembered for a day. */
export async function GET(request: Request) {
  if (!(await isOwnerRequest())) return new Response(null, { status: 404 });
  const term = new URL(request.url).searchParams.get("q")?.trim().slice(0, 100);
  if (!term) return Response.json([]);
  const query = new URLSearchParams({ term, media: "music", entity: "song", country: "IN", limit: "8" });
  const reply = await fetch(`https://itunes.apple.com/search?${query}`, {
    next: { revalidate: 86_400 },
    signal: AbortSignal.timeout(8000),
  }).catch(() => null);
  if (!reply?.ok) return new Response("Search unavailable", { status: 502 });
  const found = results.safeParse(await reply.json());
  if (!found.success) return new Response("Search unavailable", { status: 502 });
  return Response.json(
    found.data.results.flatMap((r) => {
      const song = r && track.safeParse({ id: r.trackId, title: r.trackName, artist: r.artistName, artwork: r.artworkUrl100, preview: r.previewUrl });
      return song?.success ? [song.data] : [];
    }),
  );
}
