/* metier — sincronização
   Guarda o trabalho do painel na tabela public.metier_workspace.
   Sem sessão, tabela ou rede, cada ferramenta continua salvando no
   localStorage deste navegador. */

(function () {
  "use strict";

  const TABLE = "metier_workspace";

  let ctx = null;
  let missing = false;
  let lastError = null;
  const listeners = new Set();

  const normalize = (value) => String(value || "").trim().toLowerCase();

  const enabled = () => Boolean(ctx && !missing);

  const notify = () => {
    listeners.forEach((fn) => {
      try {
        fn({
          enabled: enabled(),
          missing,
          error: lastError,
          email: ctx ? ctx.email : "",
        });
      } catch (error) {}
    });
  };

  const handleError = (error) => {
    lastError = error || null;
    if (error && (error.code === "PGRST205" || error.status === 404)) {
      missing = true;
    }
    notify();
  };

  const setContext = (next) => {
    const client = (next && next.client) || null;
    const email = normalize(next && next.email);
    const changed = !ctx || ctx.email !== email || ctx.client !== client;

    ctx = client && email ? { client, email } : null;
    if (changed) {
      missing = false;
      lastError = null;
    }
    notify();
  };

  const pull = async (key) => {
    if (!ctx) return { ok: false, reason: "signed-out" };
    if (missing) return { ok: false, reason: "missing" };

    try {
      const { data, error } = await ctx.client
        .from(TABLE)
        .select("payload, updated_at")
        .eq("key", String(key))
        .maybeSingle();

      if (error) {
        handleError(error);
        return { ok: false, reason: missing ? "missing" : error.code || "error", error };
      }

      return { ok: true, row: data || null };
    } catch (error) {
      handleError(error);
      return { ok: false, reason: "network", error };
    }
  };

  const push = async (key, payload) => {
    if (!ctx) return { ok: false, reason: "signed-out" };
    if (missing) return { ok: false, reason: "missing" };

    try {
      const { data, error } = await ctx.client
        .from(TABLE)
        .upsert(
          { key: String(key), payload, updated_by: ctx.email },
          { onConflict: "key" }
        )
        .select("updated_at")
        .maybeSingle();

      if (error) {
        handleError(error);
        return { ok: false, reason: missing ? "missing" : error.code || "error", error };
      }

      return {
        ok: true,
        updatedAt: data && data.updated_at ? String(data.updated_at) : "",
      };
    } catch (error) {
      handleError(error);
      return { ok: false, reason: "network", error };
    }
  };

  window.MetierCloud = {
    setContext,
    pull,
    push,
    enabled,
    missing: () => missing,
    email: () => (ctx ? ctx.email : ""),
    status: () => (enabled() ? "cloud" : missing ? "missing" : "local"),
    onChange(fn) {
      if (typeof fn !== "function") return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
})();
