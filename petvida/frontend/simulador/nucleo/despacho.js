  async function solicitar(metodo, url, body, headers = {}) {
    await new Promise((r) => setTimeout(r, 90 + Math.random() * 120)); // latencia de red simulada
    const u = new URL(url, 'https://sim.kuravet.bo');
    const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    try {
      for (const r of R) {
        if (r.metodo !== metodo) continue;
        const m = r.re.exec(u.pathname);
        if (!m) continue;
        const ctx = contexto(h);
        if (r.roles) requiere(ctx, r.roles, metodo, u.pathname);
        const token = (h.authorization || '').slice(7);
        const out = r.fn({ ctx, p: m.groups ?? {}, body: body ?? {}, query: u.searchParams, token });
        const [status, data] = Array.isArray(out) ? out : [200, out];
        return { status, data: JSON.parse(JSON.stringify(data)) };
      }
      return { status: 404, data: { error: 'ruta_inexistente', mensaje: `Route ${metodo}:${u.pathname} not found` } };
    } catch (e) {
      if (e instanceof E) return { status: e.status, data: { error: e.error, mensaje: e.message } };
      console.error(e);
      return { status: 500, data: { error: 'interno', mensaje: 'Error interno del simulador' } };
    }
  }
