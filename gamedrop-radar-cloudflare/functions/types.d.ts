type PagesFunction<Env = unknown> = (context: { request: Request; env: Env; params?: Record<string, string>; next?: () => Promise<Response> }) => Response | Promise<Response>;
