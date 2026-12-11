import { fetchPsPlusEssential, json } from "../_lib/feeds";

export const onRequestGet: PagesFunction = async () => {
  try { return json(await fetchPsPlusEssential()); }
  catch (error) { console.error("[GameDrop Radar] PS Plus feed failed", error); return json({ current: [], upcoming: [], fetchedAt: new Date().toISOString(), live: false, sourceUrl: "https://blog.playstation.com/category/ps-plus/", attribution: "PlayStation Blog" }, 502); }
};
