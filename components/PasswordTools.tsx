"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type Props = { authenticated?: boolean; initialEmail?: string };

export default function PasswordTools({ authenticated = false, initialEmail = "" }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [open, setOpen] = useState(false);

  useEffect(() => { setEmail(initialEmail); }, [initialEmail]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !busy) setOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, busy]);

  async function sendReset() {
    if (!supabase || !email.trim()) {
      setMessage("Inserisci l'indirizzo email.");
      return;
    }
    setBusy(true);
    setMessage("");
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin + "/reset-password",
    });
    setBusy(false);
    setMessage(error
      ? "Non è stato possibile inviare l'email: " + error.message
      : "Se l'indirizzo è registrato, riceverai un'email con il link per reimpostare la password. Controlla anche la cartella spam.");
  }

  async function changePassword() {
    if (!supabase || !email.trim()) {
      setMessage("Email account non disponibile. Esci e accedi di nuovo.");
      return;
    }
    if (!currentPassword) {
      setMessage("Inserisci la password attuale.");
      return;
    }
    if (newPassword.length < 8) {
      setMessage("La nuova password deve contenere almeno 8 caratteri.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage("Le due nuove password non coincidono.");
      return;
    }
    setBusy(true);
    setMessage("");
    const login = await supabase.auth.signInWithPassword({ email: email.trim(), password: currentPassword });
    if (login.error) {
      setBusy(false);
      setMessage("Password attuale non corretta.");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    setBusy(false);
    if (error) {
      setMessage("Cambio password non riuscito: " + error.message);
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setMessage("Password aggiornata correttamente. La nuova password vale sia per Manager sia per ADMIN.");
  }

  if (!supabase) return null;

  if (authenticated) return <>
    <div className="password-tools-trigger">
      <span className="eyebrow">SICUREZZA ACCOUNT</span>
      <button type="button" className="ghost" onClick={() => { setMessage(""); setOpen(true); }}>
        CAMBIA PASSWORD
      </button>
    </div>
    {open && <div className="password-modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !busy) setOpen(false);
    }}>
      <section className="password-modal" role="dialog" aria-modal="true" aria-labelledby="password-modal-title">
        <button type="button" className="password-modal-close" aria-label="Chiudi" disabled={busy} onClick={() => setOpen(false)}>×</button>
        <span className="eyebrow">SICUREZZA ACCOUNT</span>
        <h2 id="password-modal-title">Cambia password</h2>
        <p className="muted">La password è unica per Manager e ADMIN perché utilizzano lo stesso account.</p>
        <label htmlFor="password-current">Password attuale</label>
        <input id="password-current" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
        <label htmlFor="password-new">Nuova password</label>
        <input id="password-new" type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
        <label htmlFor="password-confirm">Conferma nuova password</label>
        <input id="password-confirm" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
        <button type="button" className="gold" disabled={busy} onClick={changePassword}>{busy ? "ATTENDI…" : "SALVA NUOVA PASSWORD"}</button>
        <div className="password-reset-secondary">
          <button type="button" className="ghost" disabled={busy} onClick={sendReset}>INVIA LINK DI RESET VIA EMAIL</button>
        </div>
        {message && <p className="message" role="status">{message}</p>}
      </section>
    </div>}
  </>;

  return <section className="password-tools">
    <span className="eyebrow">SICUREZZA ACCOUNT</span>
    <h2>Password dimenticata?</h2>
    <p className="muted">Inserisci l'email del tuo account. Ti invieremo un link per creare una nuova password.</p>
    <label htmlFor="password-reset-email">Email account</label>
    <input id="password-reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nome@ristorante.it" />
    <button type="button" className="ghost" disabled={busy} onClick={sendReset}>{busy ? "INVIO…" : "INVIA LINK DI RESET"}</button>
    {message && <p className="message" role="status">{message}</p>}
  </section>;
}
