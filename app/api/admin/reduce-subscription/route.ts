import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const ADMIN_EMAIL = "step.xx@hotmail.com";

async function authorize(request: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) return { error: "Configurazione Supabase incompleta.", status: 500 as const };
  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return { error: "Accesso richiesto.", status: 401 as const };
  const response = await fetch(`${url}/auth/v1/user`, { headers: { apikey: anon, Authorization: `Bearer ${token}` }, cache: "no-store" });
  if (!response.ok) return { error: "Sessione non valida.", status: 401 as const };
  const user = await response.json();
  if ((user.email || "").toLowerCase() !== ADMIN_EMAIL) return { error: "Non autorizzato.", status: 403 as const };
  return { url, service };
}

export async function POST(request: Request) {
  const auth = await authorize(request);
  if ("error" in auth) return NextResponse.json({ error: auth.error }, { status: auth.status });
  let body: { userId?: string; days?: number };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }
  const { userId, days } = body;
  if (!userId || typeof userId !== "string" || !Number.isInteger(days) || (days as number) < 1 || (days as number) > 30) {
    return NextResponse.json({ error: "Seleziona un cliente e da 1 a 30 giorni." }, { status: 400 });
  }
  const headers = { apikey: auth.service, Authorization: `Bearer ${auth.service}`, "Content-Type": "application/json" };
  const lookup = await fetch(`${auth.url}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=user_id,status,trial_ends_at`, { headers, cache: "no-store" });
  if (!lookup.ok) return NextResponse.json({ error: "Non riesco a leggere l'abbonamento." }, { status: 502 });
  const rows = await lookup.json();
  if (!rows.length || !rows[0].trial_ends_at) return NextResponse.json({ error: "Il cliente non ha una scadenza da modificare." }, { status: 409 });
  const oldDate = new Date(rows[0].trial_ends_at);
  if (Number.isNaN(oldDate.getTime())) return NextResponse.json({ error: "Data di scadenza non valida." }, { status: 409 });
  const newDate = new Date(oldDate.getTime() - (days as number) * 86400000);
  const save = await fetch(`${auth.url}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}`, {
    method: "PATCH", headers: { ...headers, Prefer: "return=representation" },
    body: JSON.stringify({ trial_ends_at: newDate.toISOString(), updated_at: new Date().toISOString() }), cache: "no-store",
  });
  if (!save.ok) return NextResponse.json({ error: "Non riesco a salvare la nuova scadenza." }, { status: 502 });
  return NextResponse.json({ success: true, trial_ends_at: newDate.toISOString(), daysReduced: days });
}
