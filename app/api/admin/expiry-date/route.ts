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

  let body: { userId?: string; date?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
  }
  const { userId, date } = body;
  if (!userId || typeof userId !== "string" || !date || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(date)) {
    return NextResponse.json({ error: "Seleziona un cliente e una data valida." }, { status: 400 });
  }

  const parsed = new Date(`${date}T23:59:59.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    return NextResponse.json({ error: "La data inserita non è valida." }, { status: 400 });
  }

  const save = await fetch(
    `${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}`,
    {
      method: "PATCH",
      headers: {
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        "Content-Type": "application/json",
        Prefer: "return=representation",
      },
      body: JSON.stringify({ trial_ends_at: parsed.toISOString(), updated_at: new Date().toISOString() }),
      cache: "no-store",
    }
  );
  if (!save.ok) {
    const details = await save.text();
    console.error("Admin expiry date update failed", save.status, details);
    return NextResponse.json({ error: `Salvataggio scadenza non riuscito (HTTP ${save.status}).` }, { status: 502 });
  }
  const rows = await save.json();
  if (!rows?.length) {
    return NextResponse.json({ error: "Nessun abbonamento trovato per questo cliente." }, { status: 409 });
  }
  return NextResponse.json({ success: true, trial_ends_at: parsed.toISOString() });
}
