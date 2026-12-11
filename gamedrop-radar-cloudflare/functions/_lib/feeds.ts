const EPIC_FREE_GAMES_URL = "https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?country=ES&locale=es-ES&allowCountries=ES";
const GAMERPOWER_URL = "https://www.gamerpower.com/api/giveaways";

export type PlatformKey = "epic" | "steam" | "playstation";
export type NormalizedGame = { id: string; title: string; description: string; image: string; startDate: string | null; endDate: string | null; status: "available" | "upcoming" | "ended"; url: string; source: string };
export type FeedPayload = { games: NormalizedGame[]; fetchedAt: string; live: boolean; attribution?: string; error?: string };
export type PsPlusPayload = { current: NormalizedGame[]; upcoming: NormalizedGame[]; fetchedAt: string; live: boolean; sourceUrl: string; attribution: string };

type EpicElement = { id?: string; title?: string; description?: string; productSlug?: string; urlSlug?: string; keyImages?: Array<{ type?: string; url?: string }>; price?: { totalPrice?: { discountPrice?: number } }; promotions?: { promotionalOffers?: Array<{ promotionalOffers?: Array<{ startDate?: string; endDate?: string }> }>; upcomingPromotionalOffers?: Array<{ promotionalOffers?: Array<{ startDate?: string; endDate?: string }> }> } };
type GamerPowerItem = { id?: number; title?: string; description?: string; thumbnail?: string; image?: string; open_giveaway_url?: string; published_date?: string; end_date?: string };

const headers = { "User-Agent": "GameDropRadar/1.0", Accept: "application/json" };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "public, max-age=60" } });

function firstOffer(element: EpicElement) { return { current: element.promotions?.promotionalOffers?.[0]?.promotionalOffers?.[0], upcoming: element.promotions?.upcomingPromotionalOffers?.[0]?.promotionalOffers?.[0] }; }
function normalizeElement(element: EpicElement, now: number): NormalizedGame | null {
  if (!element.id || !element.title || element.price?.totalPrice?.discountPrice !== 0) return null;
  const { current, upcoming } = firstOffer(element); const offer = current ?? upcoming; if (!offer?.endDate && !offer?.startDate) return null;
  const startDate = offer.startDate ?? null; const endDate = offer.endDate ?? null; const start = startDate ? new Date(startDate).getTime() : 0; const end = endDate ? new Date(endDate).getTime() : Number.MAX_SAFE_INTEGER;
  const status = current && end > now ? "available" : start > now ? "upcoming" : "ended"; const image = element.keyImages?.find(i => i.type === "OfferImageWide")?.url ?? element.keyImages?.find(i => i.type === "DieselStoreFrontWide")?.url ?? element.keyImages?.[0]?.url ?? "";
  return { id: element.id, title: element.title, description: element.description || "Una nueva oportunidad para ampliar tu biblioteca sin pagar.", image, startDate, endDate, status, url: `https://store.epicgames.com/es-ES/p/${element.productSlug || element.urlSlug || element.id}`, source: "Epic Games" };
}
async function fetchEpicGames(): Promise<FeedPayload> {
  const response = await fetch(EPIC_FREE_GAMES_URL, { headers }); if (!response.ok) throw new Error(`Epic ${response.status}`);
  const payload = await response.json() as { data?: { Catalog?: { searchStore?: { elements?: EpicElement[] } } } }; const now = Date.now();
  const games = (payload.data?.Catalog?.searchStore?.elements ?? []).map(e => normalizeElement(e, now)).filter((g): g is NormalizedGame => Boolean(g && g.status !== "ended"));
  games.sort((a, b) => (a.status === "available" ? -1 : 1) - (b.status === "available" ? -1 : 1) || (a.endDate ?? "").localeCompare(b.endDate ?? ""));
  return { games, fetchedAt: new Date().toISOString(), live: true };
}
function parseDate(value?: string) { if (!value || value.toUpperCase() === "N/A") return null; const parsed = new Date(value.replace(" ", "T") + (value.includes("Z") ? "" : "Z")); return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString(); }
function normalizeGamerPower(item: GamerPowerItem, platform: PlatformKey, now: number): NormalizedGame | null {
  if (!item.id || !item.title) return null; const endDate = parseDate(item.end_date); const startDate = parseDate(item.published_date); const status = endDate && new Date(endDate).getTime() < now ? "ended" : "available";
  const title = item.title.replace(/\s+\((Steam|PS4|PS5)\) Giveaway$/i, "").replace(/\s+Giveaway$/i, "");
  return { id: `${platform}-${item.id}`, title, description: item.description || `Regalo detectado para ${platform === "steam" ? "Steam" : "PlayStation"}.`, image: item.thumbnail || item.image || "", startDate, endDate, status, url: item.open_giveaway_url || "https://www.gamerpower.com/", source: "GamerPower" };
}
async function fetchGamerPower(platform: "steam" | "playstation"): Promise<FeedPayload> {
  const ids = platform === "steam" ? ["steam"] : ["ps4", "ps5"]; const responses = await Promise.all(ids.map(async id => { const r = await fetch(`${GAMERPOWER_URL}?platform=${id}&type=game`, { headers }); if (!r.ok) throw new Error(`GamerPower ${r.status}`); const d = await r.json() as GamerPowerItem[]; return Array.isArray(d) ? d : []; }));
  const now = Date.now(); const games = Array.from(new Map(responses.flat().map(i => normalizeGamerPower(i, platform, now)).filter((g): g is NormalizedGame => Boolean(g)).map(g => [g.id, g])).values()); games.sort((a, b) => (a.endDate ?? "9999").localeCompare(b.endDate ?? "9999"));
  return { games, fetchedAt: new Date().toISOString(), live: true, attribution: "Datos de GamerPower" };
}
function decodeHtml(value: string) { return value.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#8217;|&#x27;/g, "’").replace(/&ndash;|&#8211;/g, "–").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim(); }
export async function fetchPsPlusEssential(): Promise<PsPlusPayload> {
  const rssResponse = await fetch("https://blog.playstation.com/category/ps-plus/feed/", { headers }); if (!rssResponse.ok) throw new Error(`PlayStation RSS ${rssResponse.status}`); const rss = await rssResponse.text();
  const items = rss.split("<item>").slice(1).map(item => ({ title: decodeHtml(item.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/s)?.[1] ?? item.match(/<title>(.*?)<\/title>/s)?.[1] ?? ""), link: item.match(/<link>(.*?)<\/link>/s)?.[1]?.trim() ?? "", published: item.match(/<pubDate>(.*?)<\/pubDate>/s)?.[1] ?? "" }));
  const monthly = items.find(i => /PlayStation Plus Monthly Games for/i.test(i.title)); if (!monthly?.link) throw new Error("No hay anuncio mensual de PS Plus"); const articleResponse = await fetch(monthly.link, { headers: { "User-Agent": headers["User-Agent"] } }); if (!articleResponse.ok) throw new Error(`PlayStation Blog ${articleResponse.status}`); const article = await articleResponse.text();
  const articleMain = article.split(/Last chance to add the PlayStation Plus Monthly Games/i)[0]; const headings = Array.from(articleMain.matchAll(/<h[2-3][^>]*>(.*?)<\/h[2-3]>/gis)).map(m => decodeHtml(m[1])).filter(h => /\bPS[45]\b/i.test(h)); const publishedDate = monthly.published ? new Date(monthly.published).toISOString() : new Date().toISOString(); const year = new Date(publishedDate).getUTCFullYear(); const endMatch = article.match(/to\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s+([A-Z][a-z]+\s+\d{1,2})/i); let endDate: string | null = null; if (endMatch) { const candidate = new Date(`${endMatch[1]} ${year} 23:59:59 UTC`); if (candidate.getTime() < new Date(publishedDate).getTime()) candidate.setUTCFullYear(year + 1); endDate = candidate.toISOString(); }
  const current = headings.map((h, i) => ({ id: `ps-plus-${year}-${i}`, title: h.split("|")[0].trim(), description: "Juego mensual incluido en el plan PlayStation Plus Essential.", image: "", startDate: publishedDate, endDate, status: "available" as const, url: monthly.link, source: "PlayStation Blog" })); return { current, upcoming: [], fetchedAt: new Date().toISOString(), live: true, sourceUrl: monthly.link, attribution: "Anuncio oficial de PlayStation Blog" };
}
export async function fetchPlatform(platform: PlatformKey): Promise<FeedPayload> { return platform === "epic" ? fetchEpicGames() : fetchGamerPower(platform); }
export { json };
