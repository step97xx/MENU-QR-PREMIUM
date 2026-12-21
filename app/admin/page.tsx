"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";
import PasswordTools from "../../components/PasswordTools";
import QRCode from "qrcode";

type Client = {
  id: string;
  email: string;
  registeredAt: string | null;
  lastSignInAt: string | null;
  isBlocked: boolean;
  restaurant: { id: string; name: string; slug: string; is_published: boolean } | null;
  subscription: { status: string; activated_at: string | null; trial_ends_at: string | null; price_cents: number | null; currency: string | null } | null;
};

function dateLabel(value: string | null | undefined) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("it-IT");
}

function statusLabel(status?: string) {
  if (!status) return "Nessun abbonamento";
  const labels: Record<string, string> = {
    active: "Attivo", trialing: "In prova", expired: "Scaduto",
    cancelled: "Annullato", past_due: "Pagamento in ritardo",
  };
  return labels[status] || status;
}

export default function AdminPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [diagnostics, setDiagnostics] = useState<{ restaurants?: string; subscriptions?: string } | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [extensionDays, setExtensionDays] = useState<Record<string, number>>({});
  const [reductionDays, setReductionDays] = useState<Record<string, number>>({});
  const [activationDates, setActivationDates] = useState<Record<string, string>>({});
  const [updatingClient, setUpdatingClient] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [qrPreview, setQrPreview] = useState<{ name: string; slug: string; dataUrl: string } | null>(null);
  const [qrLoading, setQrLoading] = useState<string | null>(null);

  async function showRestaurantQr(client: Client) {
    if (!client.restaurant) return;
    setQrLoading(client.id);
    try {
      const menuUrl = `${window.location.origin}/menu/${client.restaurant.slug}`;
      const dataUrl = await QRCode.toDataURL(menuUrl, { width: 420, margin: 2, errorCorrectionLevel: "H" });
      setQrPreview({ name: client.restaurant.name, slug: client.restaurant.slug, dataUrl });
    } catch {
      setActionMessage("Non è stato possibile generare il QR code del ristorante.");
    } finally {
      setQrLoading(null);
    }
  }

  async function loadClients(accessToken: string) {
    setLoading(true);
    setError("");
    setDiagnostics(null);
    const response = await fetch("/api/admin/clients", {
      headers: { Authorization: "Bearer " + accessToken },
      cache: "no-store",
    });
    const result = await response.json();
    if (!response.ok) {
      setError(result.error || "Errore durante il caricamento.");
      setDiagnostics(result.diagnostics || null);
      setClients([]);
    } else {
      setClients(result.clients || []);
      setNeedsLogin(false);
    }
    setLoading(false);
  }

  useEffect(() => {
    let alive = true;
    async function checkSession() {
      if (!supabase) {
        setError("Configurazione Supabase mancante.");
        setLoading(false);
        return;
      }
      const { data } = await supabase.auth.getSession();
      if (!alive) return;
      if (!data.session) {
        setNeedsLogin(true);
        setLoading(false);
        return;
      }
      setEmail(data.session.user.email || "");
      await loadClients(data.session.access_token);
    }
    checkSession();
    return () => { alive = false; };
  }, []);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setError("Configurazione Supabase mancante.");
      return;
    }
    setSigningIn(true);
    setError("");
    const { data, error: loginError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (loginError || !data.session) {
      setError(loginError?.message || "Accesso non riuscito. Controlla email e password.");
      setSigningIn(false);
      return;
    }
    setPassword("");
    await loadClients(data.session.access_token);
    setSigningIn(false);
  }

  async function extendSubscription(clientId: string, accessToken: string) {
    const days = extensionDays[clientId] || 1;
    if (!Number.isInteger(days) || days < 1 || days > 30) {
      setActionMessage("Scegli un numero di giorni da 1 a 30.");
      return;
    }
    setUpdatingClient(clientId);
    setActionMessage("");
    try {
      const response = await fetch("/api/admin/extend-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + accessToken },
        body: JSON.stringify({ userId: clientId, days }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Aggiornamento non riuscito.");
      setActionMessage("Abbonamento aggiornato: nuova scadenza " + dateLabel(result.trial_ends_at) + ".");
      await loadClients(accessToken);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : "Errore durante l'aggiornamento.");
    } finally {
      setUpdatingClient(null);
    }
  }

  async function saveActivationDate(clientId: string) {
    const date = activationDates[clientId];
    if (!date || !/^\\d{4}-\\d{2}-\\d{2}$/.test(date)) {
      setActionMessage("Inserisci una data di attivazione valida.");
      return;
    }
    const { data } = await supabase!.auth.getSession();
    if (!data.session) { setNeedsLogin(true); setError("Sessione scaduta. Accedi di nuovo."); return; }
    setUpdatingClient(clientId);
    setActionMessage("");
    try {
      const response = await fetch("/api/admin/activation-date", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + data.session.access_token },
        body: JSON.stringify({ userId: clientId, date }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Modifica data non riuscita.");
      setActionMessage("Data di attivazione aggiornata: " + dateLabel(result.activated_at) + ". Nessun pagamento Stripe è stato modificato.");
      await loadClients(data.session.access_token);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : "Errore durante il salvataggio.");
    } finally { setUpdatingClient(null); }
  }

  async function changeClientAccess(clientId: string, block: boolean) {
    const verb = block ? "BLOCCARE" : "SBLOCCARE";
    if (!window.confirm("Confermi di " + verb + " questo cliente?")) return;
    const { data } = await supabase!.auth.getSession();
    if (!data.session) { setNeedsLogin(true); setError("Sessione scaduta. Accedi di nuovo."); return; }
    setUpdatingClient(clientId);
    setActionMessage("");
    try {
      const response = await fetch("/api/admin/client-access", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + data.session.access_token },
        body: JSON.stringify({ userId: clientId, blocked: block }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Operazione non riuscita.");
      setActionMessage(block ? "Cliente bloccato." : "Cliente sbloccato.");
      await loadClients(data.session.access_token);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : "Errore durante l'operazione.");
    } finally { setUpdatingClient(null); }
  }

  async function deleteClient(client: Client) {
    if (client.email.toLowerCase() === "step.xx@hotmail.com") {
      setActionMessage("L'account amministratore principale è protetto.");
      return;
    }
    if (!window.confirm("Vuoi eliminare definitivamente l'account di " + client.email + "? Verranno annullati gli abbonamenti e cancellati i dati del ristorante.")) return;
    const confirmation = window.prompt("Per confermare, scrivi ELIMINA in maiuscolo.");
    if (confirmation !== "ELIMINA") { setActionMessage("Eliminazione annullata."); return; }
    const { data } = await supabase!.auth.getSession();
    if (!data.session) { setNeedsLogin(true); setError("Sessione scaduta. Accedi di nuovo."); return; }
    setUpdatingClient(client.id);
    setActionMessage("Eliminazione account in corso…");
    try {
      const response = await fetch("/api/admin/delete-client", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + data.session.access_token },
        body: JSON.stringify({ userId: client.id }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Eliminazione non riuscita.");
      setActionMessage("Account " + client.email + " eliminato e abbonamenti annullati.");
      await loadClients(data.session.access_token);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : "Errore durante l'eliminazione.");
    } finally { setUpdatingClient(null); }
  }

  async function reduceSubscription(clientId: string) {
    const days = reductionDays[clientId] || 1;
    if (!Number.isInteger(days) || days < 1 || days > 30) { setActionMessage("Scegli da 1 a 30 giorni da ridurre."); return; }
    if (!window.confirm("Confermi di ridurre la scadenza di " + days + " giorni?")) return;
    const { data } = await supabase!.auth.getSession();
    if (!data.session) { setNeedsLogin(true); setError("Sessione scaduta. Accedi di nuovo."); return; }
    setUpdatingClient(clientId);
    setActionMessage("");
    try {
      const response = await fetch("/api/admin/reduce-subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + data.session.access_token },
        body: JSON.stringify({ userId: clientId, days }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Riduzione non riuscita.");
      setActionMessage("Scadenza ridotta. Nuova data: " + dateLabel(result.trial_ends_at) + ".");
      await loadClients(data.session.access_token);
    } catch (err) {
      setActionMessage(err instanceof Error ? err.message : "Errore durante la riduzione.");
    } finally { setUpdatingClient(null); }
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const matching = !term ? clients : clients.filter((client) =>
      client.email.toLowerCase().includes(term) ||
      (client.restaurant?.name || "").toLowerCase().includes(term)
    );
    return [...matching].sort((a, b) => {
      const dateA = a.subscription?.trial_ends_at ? new Date(a.subscription.trial_ends_at).getTime() : Number.POSITIVE_INFINITY;
      const dateB = b.subscription?.trial_ends_at ? new Date(b.subscription.trial_ends_at).getTime() : Number.POSITIVE_INFINITY;
      const validA = Number.isFinite(dateA) ? dateA : Number.POSITIVE_INFINITY;
      const validB = Number.isFinite(dateB) ? dateB : Number.POSITIVE_INFINITY;
      return validA - validB;
    });
  }, [clients, search]);

  const today = new Date();
  const soon = clients.filter((client) => {
    const end = client.subscription?.trial_ends_at;
    if (!end || !["active", "trialing"].includes(client.subscription?.status || "")) return false;
    const days = (new Date(end).getTime() - today.getTime()) / 86400000;
    return days >= 0 && days <= 30;
  }).length;
  const active = clients.filter((c) => c.subscription?.status === "active").length;
  const expired = clients.filter((c) => ["expired", "cancelled"].includes(c.subscription?.status || "")).length;

  return <main className="wrap admin-wrap">
    <section className="panel">
      <div className="card">
        <span className="eyebrow">MENU QR PREMIUM</span>
        <h1>ADMIN · Gestione clienti</h1>
        {needsLogin ? <>
          <p className="muted">Accesso amministratore indipendente dal Manager.</p>
          <form onSubmit={handleLogin}>
            <label htmlFor="admin-email">Email amministratore</label>
            <input id="admin-email" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <label htmlFor="admin-password">Password</label>
            <input id="admin-password" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
            <button type="submit" disabled={signingIn}>{signingIn ? "Accesso in corso…" : "Accedi ad ADMIN"}</button>
          </form>
          {error && <p className="message" role="alert">{error}</p>}
          <PasswordTools initialEmail={email} />
        </> : <>
          <p className="muted">Area riservata all'amministratore.</p>
          <PasswordTools authenticated initialEmail={email} />
          <div className="admin-stats">
            <div><small>Clienti registrati</small><strong>{clients.length}</strong></div>
          </div>
          <label htmlFor="client-search">Cerca cliente o ristorante</label>
          <input id="client-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Email o nome attività..." />
          {loading && <p>Caricamento clienti…</p>}
          {error && <p className="message" role="alert">{error}</p>}
          {diagnostics && <div className="message" role="alert"><strong>Dettaglio tecnico:</strong><p>Ristoranti: {diagnostics.restaurants || "—"}</p><p>Abbonamenti: {diagnostics.subscriptions || "—"}</p></div>}
          {!loading && !error && <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Cliente</th><th>Ristorante</th><th>Registrazione</th><th>Data attivazione</th><th>Scadenza abbonamento</th><th>Estendi</th><th>Riduci</th><th>Accesso cliente</th><th>QR Code</th><th>Elimina</th></tr></thead>
              <tbody>
                {filtered.map((client) => <tr key={client.id}>
                  <td>{client.email}</td>
                  <td>{client.restaurant?.name || "Non creato"}</td>
                  <td>{dateLabel(client.registeredAt)}</td>
                  <td className="admin-extend-cell">
                    <input
                      type="date"
                      aria-label={"Data attivazione per " + client.email}
                      value={activationDates[client.id] ?? (client.subscription?.activated_at ? new Date(client.subscription.activated_at).toISOString().slice(0, 10) : "")}
                      onChange={(event) => setActivationDates((current) => ({ ...current, [client.id]: event.target.value }))}
                    />
                    <button type="button" className="ghost" disabled={updatingClient === client.id || !client.subscription} onClick={() => saveActivationDate(client.id)}>Salva data</button>
                  </td>
                  <td>{dateLabel(client.subscription?.trial_ends_at)}</td>
                  <td className="admin-extend-cell">
                    <select aria-label={"Giorni da aggiungere per " + client.email} value={extensionDays[client.id] || 1} onChange={(event) => setExtensionDays((current) => ({ ...current, [client.id]: Number(event.target.value) }))}>
                      {Array.from({ length: 30 }, (_, index) => index + 1).map((days) => <option key={days} value={days}>{days} {days === 1 ? "giorno" : "giorni"}</option>)}
                    </select>
                    <button type="button" disabled={updatingClient === client.id} className="ghost" onClick={async () => { const { data } = await supabase!.auth.getSession(); if (!data.session) { setNeedsLogin(true); setError("Sessione scaduta. Accedi di nuovo."); return; } await extendSubscription(client.id, data.session.access_token); }}>Aggiungi</button>
                  </td>
                  <td className="admin-extend-cell">
                    <select aria-label={"Giorni da ridurre per " + client.email} value={reductionDays[client.id] || 1} onChange={(event) => setReductionDays((current) => ({ ...current, [client.id]: Number(event.target.value) }))}>
                      {Array.from({ length: 30 }, (_, index) => index + 1).map((days) => <option key={days} value={days}>{days} {days === 1 ? "giorno" : "giorni"}</option>)}
                    </select>
                    <button type="button" className="ghost" disabled={updatingClient === client.id || !client.subscription?.trial_ends_at} onClick={() => reduceSubscription(client.id)}>Riduci</button>
                  </td>
                  <td><button type="button" className={client.isBlocked ? "ghost" : "danger"} disabled={updatingClient === client.id} onClick={() => changeClientAccess(client.id, !client.isBlocked)}>{client.isBlocked ? "Sblocca" : "Blocca"}</button></td>
                  <td>{client.restaurant ? <button type="button" className="ghost admin-qr-button" disabled={qrLoading === client.id} onClick={() => showRestaurantQr(client)}>{qrLoading === client.id ? "Generazione…" : "Visualizza QR code"}</button> : "—"}</td>
                  <td>{client.email.toLowerCase() === "step.xx@hotmail.com" ? "Protetto" : <button type="button" className="delete" disabled={updatingClient === client.id} onClick={() => deleteClient(client)}>Elimina account</button>}</td>
                </tr>)}
                {filtered.length === 0 && <tr><td colSpan={10}>Nessun cliente trovato.</td></tr>}
              </tbody>
            </table>
          </div>}
          {actionMessage && <p className="message" role="status">{actionMessage}</p>}
          {qrPreview && <div className="admin-qr-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setQrPreview(null); }}>
            <section className="admin-qr-modal" role="dialog" aria-modal="true" aria-labelledby="admin-qr-title">
              <button type="button" className="admin-qr-close" aria-label="Chiudi" onClick={() => setQrPreview(null)}>×</button>
              <span className="eyebrow">QR CODE RISTORANTE</span>
              <h2 id="admin-qr-title">{qrPreview.name}</h2>
              <img src={qrPreview.dataUrl} alt={"QR code del menu di " + qrPreview.name} />
              <p className="muted">Scansiona il codice per aprire il menu pubblico.</p>
              <div className="admin-qr-actions">
                <a className="ghost link" href={qrPreview.dataUrl} download={"qr-" + qrPreview.slug + ".png"}>Scarica QR code</a>
                <a className="ghost link" href={"/menu/" + qrPreview.slug} target="_blank" rel="noreferrer">Apri menu</a>
                
              </div>
            </section>
          </div>}
          <p className="muted admin-note">Aggiungi o riduci fino a 30 giorni dalla scadenza. Blocca impedisce nuovi accessi e rinnovi di sessione; non cancella i dati del cliente.</p>
          <button type="button" className="ghost" onClick={async () => { await supabase?.auth.signOut(); setClients([]); setNeedsLogin(true); setError(""); }}>Esci da ADMIN</button>
        </>}
      </div>
    </section>
  </main>;
}
