"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "../../lib/supabase";

export default function ResetPasswordPage() {
  const [ready, setReady] = useState(false);
  const [hasSession, setHasSession] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) { setReady(true); return; }
    let alive = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      if (session) setHasSession(true);
      setReady(true);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (!alive) return;
      setHasSession(!!data.session);
      setReady(true);
    });
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  async function savePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    if (password.length < 8) { setMessage("La password deve contenere almeno 8 caratteri."); return; }
    if (password !== confirmPassword) { setMessage("Le due password non coincidono."); return; }
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { setMessage("Reimpostazione non riuscita: " + error.message); return; }
    setPassword("");
    setConfirmPassword("");
    setMessage("Password reimpostata correttamente. Ora puoi accedere con la nuova password.");
    await supabase.auth.signOut({ scope: "local" });
    setHasSession(false);
  }

  return <main className="wrap">
    <header><div className="mark">MENU <span>QR</span> PREMIUM</div><p>RECUPERO ACCESSO</p></header>
    <section className="panel auth">
      <h1>Reimposta password</h1>
      {!supabase ? <p className="message">Configurazione Supabase mancante.</p> :
        !ready ? <p className="muted">Verifica del link in corso…</p> :
        hasSession ? <form onSubmit={savePassword}>
          <p className="muted">Scegli una nuova password di almeno 8 caratteri.</p>
          <label htmlFor="reset-new-password">Nuova password</label>
          <input id="reset-new-password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} required />
          <label htmlFor="reset-confirm-password">Conferma nuova password</label>
          <input id="reset-confirm-password" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
          <button type="submit" className="gold" disabled={busy}>{busy ? "SALVATAGGIO…" : "SALVA NUOVA PASSWORD"}</button>
        </form> :
        <p className="message">Il link non è valido o è scaduto. Torna al Manager o ad ADMIN e richiedi un nuovo link di reset.</p>}
      {message && <p className="message" role="status">{message}</p>}
      <p><Link href="/">Torna al Manager</Link> · <Link href="/admin">Vai ad ADMIN</Link></p>
    </section>
  </main>;
}
