import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!stripeKey || !supabaseUrl || !supabaseAnonKey) {
      return NextResponse.json({ error: "Configurazione pagamenti incompleta." }, { status: 500 });
    }

    const authorization = request.headers.get("authorization") || "";
    const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!accessToken) return NextResponse.json({ error: "Devi accedere al tuo account." }, { status: 401 });

    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!userResponse.ok) return NextResponse.json({ error: "Sessione non valida. Accedi di nuovo." }, { status: 401 });
    const user = await userResponse.json();

    const subResponse = await fetch(
      `${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=stripe_customer_id&limit=1`,
      { headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${accessToken}` }, cache: "no-store" }
    );
    if (!subResponse.ok) return NextResponse.json({ error: "Impossibile leggere i dati dell'abbonamento." }, { status: 500 });
    const rows = await subResponse.json();
    const customerId = rows[0]?.stripe_customer_id;
    if (!customerId) return NextResponse.json({ error: "Non trovo un cliente Stripe associato. Serve completare prima un pagamento Stripe." }, { status: 404 });

    const origin = new URL(request.url).origin;
    const form = new URLSearchParams();
    form.set("customer", customerId);
    form.set("return_url", origin + "/");
    const stripeResponse = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: { Authorization: `Bearer ${stripeKey}`, "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      cache: "no-store",
    });
    const portal = await stripeResponse.json();
    if (!stripeResponse.ok || !portal.url) {
      console.error("Stripe Billing Portal error:", portal);
      return NextResponse.json({ error: "Stripe non riesce ad aprire la gestione. Verifica di aver attivato il Customer Portal nel Dashboard Stripe." }, { status: 502 });
    }
    return NextResponse.json({ url: portal.url });
  } catch (error) {
    console.error("Stripe portal route error:", error);
    return NextResponse.json({ error: "Errore durante l'apertura della gestione abbonamento." }, { status: 500 });
  }
}
