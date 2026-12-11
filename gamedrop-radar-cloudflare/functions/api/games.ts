import { fetchPlatform, json, type PlatformKey } from "../_lib/feeds";

export const onRequestGet: PagesFunction = async ({ request }) => {
  const platform = new URL(request.url).searchParams.get("platform") as PlatformKey;
  const selected: PlatformKey = platform === "steam" || platform === "playstation" ? platform : "epic";
  try { return json(await fetchPlatform(selected)); }
  catch (error) { console.error(`[GameDrop Radar] ${selected} feed failed`, error); return json({ games: [], fetchedAt: new Date().toISOString(), live: false, error: "No se pudo consultar esta plataforma ahora mismo." }, 502); }
};
