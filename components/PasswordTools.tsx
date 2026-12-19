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

  useEffect(() => { setEmail(initialEmail); }, [initialEmail]);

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

  return <section className="card password-tools">
    <span className="eyebrow">SICUREZZA ACCOUNT</span>
    <h2>{authenticated ? "Cambia password" : "Password dimenticata?"}</h2>
    {authenticated ? <>
      <p className="muted">La password è unica per Manager e ADMIN perché utilizzano lo stesso account.</p>
      <label htmlFor="password-current">Password attuale</label>
      <input id="password-current" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
      <label htmlFor="password-new">Nuova password</label>
      <input id="password-new" type="password" autoComplete="new-password" minLength={8} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
      <label htmlFor="password-confirm">Conferma nuova password</label>
      <input id="password-confirm" type="password" autoComplete="new-password" minLength={8} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
      <button type="button" className="gold" disabled={busy} onClick={changePassword}>{busy ? "ATTENDI…" : "CAMBIA PASSWORD"}</button>
      <div className="password-reset-secondary">
        <button type="button" className="ghost" disabled={busy} onClick={sendReset}>INVIA LINK DI RESET VIA EMAIL</button>
      </div>
    </> : <>
      <p className="muted">Inserisci l'email del tuo account. Ti invieremo un link per creare una nuova password.</p>
      <label htmlFor="password-reset-email">Email account</label>
      <input id="password-reset-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="nome@ristorante.it" />
      <button type="button" className="ghost" disabled={busy} onClick={sendReset}>{busy ? "INVIO…" : "INVIA LINK DI RESET"}</button>
    </>}
    {message && <p className="message" role="status">{message}</p>}
  </section>;
}
