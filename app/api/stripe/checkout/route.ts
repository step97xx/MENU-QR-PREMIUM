import { NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    const priceId = process.env.STRIPE_PRICE_ID;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!stripeKey || !priceId || !supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
      return NextResponse.json({ error: "Configurazione pagamenti incompleta." }, { status: 500 });
    }

    const authorization = request.headers.get("authorization") || "";
    const accessToken = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!accessToken) {
      return NextResponse.json({ error: "Devi accedere al tuo account." }, { status: 401 });
    }

    const userResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: supabaseAnonKey, Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!userResponse.ok) {
      return NextResponse.json({ error: "Sessione non valida. Accedi di nuovo." }, { status: 401 });
    }
    const user = await userResponse.json();

    const subResponse = await fetch(
      `${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(user.id)}&select=status&limit=1`,
      {
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseServiceKey}`,
        },
        cache: "no-store",
      }
    );
    if (!subResponse.ok) {
      const detail = await subResponse.text();
      console.error("Supabase subscription lookup failed:", subResponse.status, detail);
      return NextResponse.json({
        error: "Impossibile verificare l'abbonamento.",
        diagnostic: "SUPABASE_SUBSCRIPTIONS_HTTP_" + subResponse.status,
        detail: detail.slice(0, 500)
      }, { status: 500 });
    }
    const subscriptions = await subResponse.json();
    if (subscriptions[0]?.status === "active") {
      return NextResponse.json({ error: "Il tuo abbonamento risulta già attivo." }, { status: 409 });
    }

    const origin = new URL(request.url).origin;
    const form = new URLSearchParams();
    form.set("mode", "subscription");
    form.set("line_items[0][price]", priceId);
    form.set("line_items[0][quantity]", "1");
    form.set("client_reference_id", user.id);
    form.set("metadata[user_id]", user.id);
    form.set("subscription_data[metadata][user_id]", user.id);
    form.set("success_url", `${origin}/?payment=success`);
    form.set("cancel_url", `${origin}/?payment=cancelled`);

    const stripeResponse = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
      cache: "no-store",
    });
    const checkout = await stripeResponse.json();
    if (!stripeResponse.ok || !checkout.url) {
      console.error("Stripe Checkout error:", checkout);
      return NextResponse.json({ error: "Stripe non è riuscito a creare il pagamento." }, { status: 502 });
    }

    return NextResponse.json({ url: checkout.url });
  } catch (error) {
    console.error("Checkout route error:", error);
    return NextResponse.json({ error: "Errore durante la preparazione del pagamento." }, { status: 500 });
  }
}
