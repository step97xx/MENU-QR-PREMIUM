import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_EMAIL = "step.xx@hotmail.com";

export async function GET(request: Request) {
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

  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };
  const users: any[] = [];
  for (let page = 1; page <= 20; page++) {
    const response = await fetch(`${supabaseUrl}/auth/v1/admin/users?page=${page}&per_page=100`, {
      headers, cache: "no-store",
    });
    if (!response.ok) {
      return NextResponse.json({ error: "Non riesco a leggere gli account registrati." }, { status: 502 });
    }
    const result = await response.json();
    const batch = result.users || [];
    users.push(...batch);
    if (batch.length < 100) break;
  }

  const [restaurantsResponse, subscriptionsResponse] = await Promise.all([
    fetch(`${supabaseUrl}/rest/v1/restaurants?select=id,name,slug,owner_id,is_published&order=name.asc`, { headers, cache: "no-store" }),
    fetch(`${supabaseUrl}/rest/v1/subscriptions?select=user_id,status,activated_at,trial_ends_at,price_cents,currency`, { headers, cache: "no-store" }),
  ]);
  if (!restaurantsResponse.ok || !subscriptionsResponse.ok) {
    const [restaurantsError, subscriptionsError] = await Promise.all([
      restaurantsResponse.ok ? Promise.resolve("") : restaurantsResponse.text(),
      subscriptionsResponse.ok ? Promise.resolve("") : subscriptionsResponse.text(),
    ]);
    console.error("Admin Supabase query error", {
      restaurants: restaurantsResponse.ok ? null : { status: restaurantsResponse.status, details: restaurantsError },
      subscriptions: subscriptionsResponse.ok ? null : { status: subscriptionsResponse.status, details: subscriptionsError },
    });
    return NextResponse.json({
      error: "Lettura Supabase non riuscita.",
      diagnostics: {
        restaurants: restaurantsResponse.ok ? "OK" : `Errore HTTP ${restaurantsResponse.status}: ${restaurantsError}`,
        subscriptions: subscriptionsResponse.ok ? "OK" : `Errore HTTP ${subscriptionsResponse.status}: ${subscriptionsError}`,
      },
    }, { status: 502 });
  }

  const restaurants = await restaurantsResponse.json();
  const subscriptions = await subscriptionsResponse.json();
  const restaurantByOwner = new Map<string, any>();
  for (const restaurant of restaurants) restaurantByOwner.set(restaurant.owner_id, restaurant);
  const subscriptionByUser = new Map<string, any>();
  for (const subscription of subscriptions) subscriptionByUser.set(subscription.user_id, subscription);

  const clients = users.map((user) => ({
    id: user.id,
    email: user.email || "",
    registeredAt: user.created_at || null,
    lastSignInAt: user.last_sign_in_at || null,
    isBlocked: Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now()),
    restaurant: restaurantByOwner.get(user.id) || null,
    subscription: subscriptionByUser.get(user.id) || null,
  }));

  return NextResponse.json({ clients }, { headers: { "Cache-Control": "no-store" } });
}
