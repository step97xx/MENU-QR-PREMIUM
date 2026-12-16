"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { supabase } from "../../lib/supabase";

type Client = {
  id: string;
  email: string;
  registeredAt: string | null;
  lastSignInAt: string | null;
  restaurant: { id: string; name: string; slug: string; is_published: boolean } | null;
  subscription: { status: string; trial_ends_at: string | null; price_cents: number | null; currency: string | null } | null;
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

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return clients;
    return clients.filter((client) =>
      client.email.toLowerCase().includes(term) ||
      (client.restaurant?.name || "").toLowerCase().includes(term)
    );
  }, [clients, search]);

  const today = new Date();
  const soon = clients.filter((client) => {
    const end = client.subscription?.trial_ends_at;
    if (!end || !["active", "trialing"].includes(client.subscription?.status || "")) return false;
    const days = (new Date(end).getTime() - today.getTime()) / 86400000;
    return days >= 0 && days <= 30;
  }).length;
  const active = clients.filter((c) => c.subscription?.status === "active").length;
  const trials = clients.filter((c) => c.subscription?.status === "trialing").length;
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
        </> : <>
          <p className="muted">Area riservata all'amministratore.</p>
          <div className="admin-stats">
            <div><small>Clienti registrati</small><strong>{clients.length}</strong></div>
            <div><small>Abbonamenti attivi</small><strong>{active}</strong></div>
            <div><small>In prova</small><strong>{trials}</strong></div>
            <div><small>Scadenze prova entro 30 giorni</small><strong>{soon}</strong></div>
            <div><small>Scaduti / annullati</small><strong>{expired}</strong></div>
          </div>
          <label htmlFor="client-search">Cerca cliente o ristorante</label>
          <input id="client-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Email o nome attività..." />
          {loading && <p>Caricamento clienti…</p>}
          {error && <p className="message" role="alert">{error}</p>}
          {diagnostics && <div className="message" role="alert"><strong>Dettaglio tecnico:</strong><p>Ristoranti: {diagnostics.restaurants || "—"}</p><p>Abbonamenti: {diagnostics.subscriptions || "—"}</p></div>}
          {!loading && !error && <div className="admin-table-wrap">
            <table className="admin-table">
              <thead><tr><th>Cliente</th><th>Ristorante</th><th>Registrazione</th><th>Abbonamento</th><th>Fine prova</th><th>Menu</th></tr></thead>
              <tbody>
                {filtered.map((client) => <tr key={client.id}>
                  <td>{client.email}</td>
                  <td>{client.restaurant?.name || "Non creato"}</td>
                  <td>{dateLabel(client.registeredAt)}</td>
                  <td>{statusLabel(client.subscription?.status)}</td>
                  <td>{dateLabel(client.subscription?.trial_ends_at)}</td>
                  <td>{client.restaurant ? <a href={"/menu/" + client.restaurant.slug} target="_blank" rel="noreferrer">Apri menu</a> : "—"}</td>
                </tr>)}
                {filtered.length === 0 && <tr><td colSpan={6}>Nessun cliente trovato.</td></tr>}
              </tbody>
            </table>
          </div>}
          <p className="muted admin-note">Nota: il database attuale espone la data di fine prova (trial_ends_at), ma non una data di rinnovo/scadenza Stripe. Per mostrare anche le prossime scadenze degli abbonamenti paganti servirà salvare nel database la data di fine periodo Stripe.</p>
          <button type="button" className="ghost" onClick={async () => { await supabase?.auth.signOut(); setClients([]); setNeedsLogin(true); setError(""); }}>Esci da ADMIN</button>
        </>}
        <a className="ghost link" href="/">Torna al Manager</a>
      </div>
    </section>
  </main>;
}
