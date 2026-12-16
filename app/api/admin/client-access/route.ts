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
  let body: { userId?: string; blocked?: boolean };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Richiesta non valida." }, { status: 400 }); }
  const { userId, blocked } = body;
  if (!userId || typeof userId !== "string" || typeof blocked !== "boolean") return NextResponse.json({ error: "Dati cliente non validi." }, { status: 400 });
  const headers = { apikey: auth.service, Authorization: `Bearer ${auth.service}`, "Content-Type": "application/json" };
  const response = await fetch(`${auth.url}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    method: "PUT", headers,
    body: JSON.stringify({ ban_duration: blocked ? "876000h" : "none" }),
    cache: "no-store",
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error("Admin client access update failed", response.status, detail);
    return NextResponse.json({ error: blocked ? "Non riesco a bloccare questo account." : "Non riesco a sbloccare questo account." }, { status: 502 });
  }
  return NextResponse.json({ success: true, blocked });
}
