/** Medição auxiliar da ligação; não intervém na chamada. */
export function pollConnection<T>(read: () => Promise<T>, result: (value: T | null) => void) {
  let live = true, pending = false, deadline: ReturnType<typeof setTimeout>;
  const go = async () => {
    if (!live || pending) return; pending = true;
    let late = false;
    // getStats não oferece cancelamento. Reporta indisponibilidade, mas não
    // inicia outra medição até esta terminar, para não acumular trabalho.
    deadline = setTimeout(() => { late = true; if (live) result(null); }, 6000);
    try { const value = await read(); if (live && !late) result(value); }
    catch { if (live && !late) result(null); }
    finally { clearTimeout(deadline); pending = false; }
  };
  void go(); const timer = setInterval(() => void go(), 2000);
  return () => { live = false; clearInterval(timer); clearTimeout(deadline); };
}
