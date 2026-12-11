import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUpRight, Check, ChevronRight, Clock3, ExternalLink, Gift, Loader2, Radio, RefreshCw, ScanLine } from "lucide-react";

type PlatformKey = "epic" | "steam" | "playstation";
type Status = "available" | "upcoming" | "ended";
type Game = { id: string; title: string; description: string; image: string; startDate: string | null; endDate: string | null; status: Status; url: string; source?: string };
type Feed = { games: Game[]; fetchedAt: string; live: boolean; error?: string; attribution?: string };
type PsPlusFeed = { current: Game[]; upcoming: Game[]; fetchedAt: string; live: boolean; sourceUrl: string; attribution: string };

const formatter = new Intl.DateTimeFormat("es-ES", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
const dateLabel = (date: string | null) => date ? formatter.format(new Date(date)).replace(".", "") : "Sin fecha";
const statusLabel: Record<Status, string> = { available: "Disponible ahora", upcoming: "Próximo", ended: "Finalizado" };
const config: Record<PlatformKey, { name: string; kicker: string; description: string; accent: string; link: string }> = {
  epic: { name: "Epic Games", kicker: "REGALOS DE EPIC GAMES", description: "Los juegos gratis de Epic, con fechas claras y enlace directo para reclamarlos.", accent: "cian", link: "https://store.epicgames.com/es-ES/free-games" },
  steam: { name: "Steam", kicker: "REGALOS DE STEAM", description: "Giveaways y juegos gratuitos detectados para Steam, listos para revisar y reclamar.", accent: "azul", link: "https://store.steampowered.com/" },
  playstation: { name: "PlayStation", kicker: "REGALOS DE PLAYSTATION", description: "Oportunidades gratuitas para PS4 y PS5 reunidas en un solo radar.", accent: "violeta", link: "https://store.playstation.com/" },
};

function countdown(target: string | null, current = Date.now()) {
  if (!target) return "--:--:--";
  const seconds = Math.max(0, Math.floor((new Date(target).getTime() - current) / 1000));
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600).toString().padStart(2, "0");
  const minutes = Math.floor((seconds % 3600) / 60).toString().padStart(2, "0");
  const secs = (seconds % 60).toString().padStart(2, "0");
  return days > 0 ? `${days}d ${hours}h ${minutes}m ${secs}s` : `${hours}:${minutes}:${secs}`;
}

function Nav({ active }: { active?: PlatformKey }) {
  return <nav className="topbar container"><a href="/" className="wordmark" aria-label="GameDrop Radar inicio"><span>GAME</span><b>DROP</b></a><div className="platform-nav"><a href="/" className={!active ? "active" : ""}>Para qué sirve</a><a href="/epic" className={active === "epic" ? "active" : ""}>Epic Games</a><a href="/steam" className={active === "steam" ? "active" : ""}>Steam</a><a href="/playstation" className={active === "playstation" ? "active" : ""}>PlayStation</a></div><div className="nav-right"><span className="live-status online"><Radio size={14} /> En vivo</span><button className="icon-button" aria-label="Actualizar catálogo"><RefreshCw size={17} /></button></div></nav>;
}

function GameCard({ game }: { game: Game }) {
  const available = game.status === "available";
  return <article className={`game-card ${available ? "is-available" : ""}`}><div className="card-image-wrap">{game.image ? <img src={game.image} alt="" className="card-image" /> : <div className="card-image placeholder-image"><Gift size={34} /></div>}<div className="status-pill"><span className="status-dot" />{statusLabel[game.status]}</div><div className="card-number">{available ? "01" : "02"}</div></div><div className="card-content"><div className="card-date"><Clock3 size={13} /> {available ? `Termina ${dateLabel(game.endDate)}` : `Publicado ${dateLabel(game.startDate)}`}</div><h3>{game.title}</h3><p>{game.description.length > 130 ? `${game.description.slice(0, 130)}…` : game.description}</p><a href={game.url} target="_blank" rel="noreferrer" className="claim-link">{available ? "Ver cómo reclamar" : "Ver oportunidad"}<ArrowUpRight size={16} /></a></div></article>;
}

function PsPlusSection({ data, loading }: { data: PsPlusFeed; loading: boolean }) {
  return <section className="ps-plus-section container"><div className="ps-plus-heading"><div><div className="eyebrow small"><span className="mini-bar" /> APARTADO ESPECIAL</div><h2>PlayStation Plus <em>Essential.</em></h2><p>Los juegos mensuales incluidos en el plan Essential, tomados del anuncio oficial de PlayStation Blog.</p></div><a href={data.sourceUrl} target="_blank" rel="noreferrer" className="source-link">Fuente oficial <ExternalLink size={13} /></a></div><div className="ps-plus-columns"><div><div className="ps-plus-label"><span className="status-dot" /> ACTUALES</div>{loading ? <div className="ps-plus-loading"><Loader2 className="spin" size={20} /> Consultando PlayStation Blog…</div> : data.current.length ? <div className="ps-plus-games">{data.current.map((game) => <GameCard game={game} key={game.id} />)}</div> : <div className="empty-state ps-plus-empty"><span>No hay títulos actuales confirmados.</span></div>}</div><div><div className="ps-plus-label upcoming-label"><Clock3 size={14} /> PRÓXIMOS</div>{data.upcoming.length ? <div className="ps-plus-games">{data.upcoming.map((game) => <GameCard game={game} key={game.id} />)}</div> : <div className="empty-state ps-plus-empty"><span>Sony todavía no ha anunciado los próximos juegos Essential.</span><small>Este bloque se actualizará automáticamente cuando aparezca el anuncio oficial.</small></div>}</div></div><div className="ps-plus-credit">{data.attribution} · Última comprobación {data.fetchedAt ? formatter.format(new Date(data.fetchedAt)) : "pendiente"}</div></section>;
}

export default function PlatformPage({ platform }: { platform: PlatformKey }) {
  const details = config[platform];
  const [feed, setFeed] = useState<Feed>({ games: [], fetchedAt: "", live: false });
  const [filter, setFilter] = useState<"all" | Status>("all");
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(Date.now());
  const [psPlus, setPsPlus] = useState<PsPlusFeed>({ current: [], upcoming: [], fetchedAt: "", live: false, sourceUrl: "https://blog.playstation.com/category/ps-plus/", attribution: "PlayStation Blog" });
  const [psPlusLoading, setPsPlusLoading] = useState(platform === "playstation");

  const refresh = useCallback(async () => {
    setLoading(true);
    try { const response = await fetch(`/api/games?platform=${platform}&ts=${Date.now()}`); setFeed(await response.json() as Feed); }
    catch { setFeed({ games: [], fetchedAt: new Date().toISOString(), live: false, error: "No se pudo conectar con este radar." }); }
    finally { setLoading(false); }
  }, [platform]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, [platform, refresh]);
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  useEffect(() => {
    if (platform !== "playstation") return;
    const loadPsPlus = () => fetch("/api/ps-plus?ts=" + Date.now()).then((response) => response.json()).then((data: PsPlusFeed) => { setPsPlus(data); setPsPlusLoading(false); }).catch(() => setPsPlusLoading(false));
    loadPsPlus();
    const timer = window.setInterval(loadPsPlus, 60_000);
    return () => window.clearInterval(timer);
  }, [platform]);

  const games = useMemo(() => feed.games.filter((game) => filter === "all" || game.status === filter), [feed.games, filter]);
  const available = feed.games.filter((game) => game.status === "available");
  const next = feed.games.find((game) => game.status === "upcoming") ?? available[0];
  const timeToNext = next?.status === "upcoming" ? countdown(next.startDate, now) : countdown(available[0]?.endDate ?? null, now);
  const empty = !loading && feed.games.length === 0;

  return <main className={`site-shell platform-shell platform-${platform}`}><Nav active={platform} /><section className="platform-hero container"><div><div className="eyebrow"><ScanLine size={15} /> {details.kicker}</div><h1>{details.name}<br /><em>en el radar.</em></h1><p>{details.description}</p><div className="hero-actions"><a href="#catalogo" className="primary-button">Ver oportunidades <ChevronRight size={17} /></a><span className="refresh-note"><Check size={14} /> Actualización automática activa</span></div></div><div className="countdown-panel"><div className="panel-orbit orbit-one" /><div className="panel-orbit orbit-two" /><div className="countdown-label"><Clock3 size={14} /> {next?.status === "upcoming" ? "PRÓXIMO REGALO" : "TERMINA EN"}</div><strong>{timeToNext}</strong><span>{next ? `Siguiente cambio · ${dateLabel(next.endDate)}` : "Esperando una nueva señal"}</span><div className="countdown-footer"><span className="tiny-dot" /> Conexión en vivo · cambios automáticos</div></div></section><section className="signal-strip"><div className="container signal-inner"><span className="signal-kicker">RADAR / {platform === "epic" ? "01" : platform === "steam" ? "02" : "03"}</span><span className="signal-line" /><span className="signal-copy">La fuente se monitoriza y los cambios aparecen aquí sin recargar la página.</span><Gift size={18} className="signal-gift" /></div></section><section id="catalogo" className="catalog container"><div className="section-heading"><div><div className="eyebrow small"><span className="mini-bar" /> CATÁLOGO DETECTADO</div><h2>Oportunidades de {details.name}.</h2></div><div className="heading-meta"><span>{feed.games.length} señales encontradas</span><button onClick={refresh} className="text-button"><RefreshCw size={14} /> Actualizar ahora</button></div></div><div className="filter-row"><div className="filters" role="tablist" aria-label={`Filtrar juegos de ${details.name}`}>{([["all", "Todos"], ["available", "Disponibles"], ["upcoming", "Próximos"], ["ended", "Finalizados"]] as const).map(([key, label]) => <button key={key} className={`filter-chip ${filter === key ? "active" : ""}`} onClick={() => setFilter(key)} role="tab" aria-selected={filter === key}>{label}</button>)}</div><span className="updated-at">{feed.fetchedAt ? `Última señal: ${formatter.format(new Date(feed.fetchedAt))}` : "Esperando datos…"}</span></div>{loading ? <div className="empty-state"><Loader2 className="spin" size={26} /><span>Escaneando {details.name}…</span></div> : empty ? <div className="empty-state"><Radio size={26} /><span>{feed.error || `No hay regalos de ${details.name} activos ahora mismo.`}</span><button onClick={refresh} className="primary-button compact">Reintentar</button></div> : games.length === 0 ? <div className="empty-state"><span>No hay juegos en este filtro.</span></div> : <div className="games-grid">{games.map((game) => <GameCard key={game.id} game={game} />)}</div>}</section>{platform === "playstation" && <PsPlusSection data={psPlus} loading={psPlusLoading} />}<footer className="footer container"><div className="footer-brand"><span className="wordmark"><span>GAME</span><b>DROP</b></span><p>Un radar multiplataforma para no perderte ningún juego gratis.</p></div><div className="footer-note"><span>{feed.attribution || "Datos de la tienda de Epic Games."}</span><a href={details.link} target="_blank" rel="noreferrer">Abrir {details.name} <ExternalLink size={13} /></a></div></footer></main>;
}
