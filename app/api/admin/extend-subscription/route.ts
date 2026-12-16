import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_EMAIL = "step.xx@hotmail.com";

export async function POST(request: Request) {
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
  const lookup = await fetch(`${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=user_id,status,trial_ends_at`, {
    headers, cache: "no-store",
  });
  if (!lookup.ok) {
    return NextResponse.json({ error: "Non riesco a leggere l'abbonamento del cliente." }, { status: 502 });
  }
  const rows = await lookup.json();
  const existing = rows[0] || null;
  const now = new Date();
  const oldExpiry = existing?.trial_ends_at ? new Date(existing.trial_ends_at) : null;
  const base = oldExpiry && !Number.isNaN(oldExpiry.getTime()) && oldExpiry > now ? oldExpiry : now;
  const newExpiry = new Date(base.getTime() + (days as number) * 24 * 60 * 60 * 1000).toISOString();
  const payload = {
    user_id: userId,
    status: existing?.status === "active" ? "active" : "trialing",
    trial_ends_at: newExpiry,
    updated_at: now.toISOString(),
  };
  const save = await fetch(`${supabaseUrl}/rest/v1/subscriptions?on_conflict=user_id`, {
    method: "POST",
    headers: { ...headers, Prefer: "resolution=merge-duplicates,return=representation" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (!save.ok) {
    const details = await save.text();
    console.error("Admin subscription extension failed", save.status, details);
    return NextResponse.json({ error: "Salvataggio non riuscito. Controlla la tabella subscriptions e il vincolo univoco su user_id." }, { status: 502 });
  }
  return NextResponse.json({ success: true, trial_ends_at: newExpiry, daysAdded: days });
}
