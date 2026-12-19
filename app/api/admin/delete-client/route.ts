import { NextResponse } from "next/server";
import { ADMIN_EMAIL, deleteUserAccount } from "../../../../lib/account-deletion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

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
  const admin = await authResponse.json() as { email?: string };
  if ((admin.email || "").toLowerCase() !== ADMIN_EMAIL) {
    return NextResponse.json({ error: "Non autorizzato." }, { status: 403 });
  }

  let body: { userId?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 });
  }
  if (!body.userId || typeof body.userId !== "string") {
    return NextResponse.json({ error: "Cliente non valido." }, { status: 400 });
  }

  const targetResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(body.userId)}`, {
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
    cache: "no-store",
  });
  if (!targetResponse.ok) return NextResponse.json({ error: "Non trovo l'account selezionato." }, { status: 404 });
  const target = await targetResponse.json() as { id: string; email?: string };
  if ((target.email || "").toLowerCase() === ADMIN_EMAIL) {
    return NextResponse.json({ error: "L'amministratore principale non può eliminare il proprio account da questa schermata." }, { status: 403 });
  }

  try {
    await deleteUserAccount(target.id);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin account deletion failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Eliminazione cliente non riuscita." }, { status: 502 });
  }
}
