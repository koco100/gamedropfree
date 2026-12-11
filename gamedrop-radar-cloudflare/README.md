# GameDrop Radar — clon para Cloudflare Pages

Copia independiente de GameDrop Radar preparada para importarse en Cloudflare Pages. El proyecto original de Manus y su dominio no se modifica.

## Configuración de Cloudflare Pages

- **Framework preset:** Vite
- **Build command:** `pnpm install --frozen-lockfile && pnpm run build:cloudflare`
- **Build output directory:** `dist`
- **Root directory:** `/`
- **Node version:** 20 o superior

Al publicar, Cloudflare asignará un subdominio gratuito del tipo `*.pages.dev`. No se necesitan variables secretas.

## Qué incluye

- `/`, `/epic`, `/steam` y `/playstation`.
- Epic filtrado estrictamente a precio `0` y sin promociones caducadas.
- Giveaways de Steam y PlayStation mediante GamerPower.
- Juegos actuales y próximos de PlayStation Plus Essential desde PlayStation Blog.
- API serverless en `functions/api/`.
- Actualización automática del navegador cada 60 segundos, compatible con Pages Functions.
- Endpoint de salud en `/api/health`.

## Nota técnica

Cloudflare Pages no mantiene un proceso Node.js residente ni soporta el mismo modelo SSE persistente que el contenedor original. Por eso este clon consulta las funciones serverless cada minuto. La web sigue disponible bajo demanda sin depender de un servidor que se despierte tras horas de inactividad.
