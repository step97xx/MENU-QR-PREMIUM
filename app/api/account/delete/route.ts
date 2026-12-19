import { NextResponse } from "next/server";
import { ADMIN_EMAIL, deleteUserAccount } from "../../../../lib/account-deletion";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(request: Request) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !anonKey) {
    return NextResponse.json({ error: "Configurazione Supabase incompleta." }, { status: 500 });
  }

  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return NextResponse.json({ error: "Accedi prima di eliminare l'account." }, { status: 401 });

  const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    cache: "no-store",
  });
  if (!authResponse.ok) return NextResponse.json({ error: "Sessione non valida. Accedi di nuovo." }, { status: 401 });
  const user = await authResponse.json() as { id: string; email?: string };

  const isProtectedAdmin = (user.email || "").toLowerCase() === ADMIN_EMAIL;

  try {
    // For the shared ADMIN identity, remove only Manager data and keep Supabase login intact.
    await deleteUserAccount(user.id, { preserveAuthUser: isProtectedAdmin });
    return NextResponse.json({ success: true, adminAccessPreserved: isProtectedAdmin });
  } catch (error) {
    console.error("Customer account deletion failed", error);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Eliminazione account non riuscita." }, { status: 502 });
  }
}
