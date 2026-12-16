import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_EMAIL = "step.xx@hotmail.com";

export async function POST(request: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !anonKey || !serviceKey) {
      return NextResponse.json({ error: "Configurazione Supabase incompleta." }, { status: 500 });
    }

    const authorization = request.headers.get("authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!token) return NextResponse.json({ error: "Accesso richiesto." }, { status: 401 });

    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!authResponse.ok) return NextResponse.json({ error: "Sessione non valida." }, { status: 401 });
    const currentUser = await authResponse.json();
    if ((currentUser.email || "").toLowerCase() !== ADMIN_EMAIL) {
      return NextResponse.json({ error: "Non autorizzato." }, { status: 403 });
    }

    let body: { userId?: string; days?: number };
    try { body = await request.json(); } catch {
      return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
    }
    const userId = body.userId;
    const days = body.days;
    if (!userId || typeof userId !== "string" || !Number.isInteger(days) || (days as number) < 1 || (days as number) > 30) {
      return NextResponse.json({ error: "Seleziona un cliente e un numero di giorni da 1 a 30." }, { status: 400 });
    }

    const headers = {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
    };
    const lookup = await fetch(
      `${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=user_id,status,trial_ends_at`,
      { headers, cache: "no-store" }
    );
    if (!lookup.ok) {
      const details = await lookup.text();
      console.error("Admin subscription lookup failed", lookup.status, details);
      return NextResponse.json({ error: `Lettura abbonamento fallita (HTTP ${lookup.status}).` }, { status: 502 });
    }

    const rows = await lookup.json();
    const existing = rows[0] || null;
    if (!existing) {
      return NextResponse.json({
        error: "Questo cliente non ha ancora una riga in subscriptions. Non è stata modificata alcuna scadenza."
      }, { status: 409 });
    }

    const now = new Date();
    const oldExpiry = existing.trial_ends_at ? new Date(existing.trial_ends_at) : null;
    const base = oldExpiry && !Number.isNaN(oldExpiry.getTime()) && oldExpiry > now ? oldExpiry : now;
    const newExpiry = new Date(base.getTime() + (days as number) * 86400000).toISOString();

    const save = await fetch(
      `${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}`,
      {
        method: "PATCH",
        headers: { ...headers, Prefer: "return=representation" },
        body: JSON.stringify({
          status: existing.status === "active" ? "active" : "trialing",
          trial_ends_at: newExpiry,
          updated_at: now.toISOString(),
        }),
        cache: "no-store",
      }
    );
    if (!save.ok) {
      const details = await save.text();
      console.error("Admin subscription extension failed", save.status, details);
      return NextResponse.json({
        error: `Aggiornamento scadenza fallito (HTTP ${save.status}). Dettaglio: ${details.slice(0, 350)}`
      }, { status: 502 });
    }
    const savedRows = await save.json();
    if (!savedRows?.length) {
      return NextResponse.json({ error: "Nessuna riga aggiornata: verifica user_id e permessi Supabase." }, { status: 409 });
    }

    return NextResponse.json({ success: true, trial_ends_at: newExpiry, daysAdded: days });
  } catch (error) {
    console.error("Admin subscription extension error", error);
    return NextResponse.json({ error: "Errore imprevisto durante l'estensione dell'abbonamento." }, { status: 500 });
  }
}
