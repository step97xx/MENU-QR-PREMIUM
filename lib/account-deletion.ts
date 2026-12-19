const ADMIN_EMAIL = "step.xx@hotmail.com";
type UserRecord = { id: string; email?: string };

async function serviceRequest(url: string, serviceKey: string, init: RequestInit = {}) {
  const response = await fetch(url, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      ...(init.headers || {}),
    },
    cache: "no-store",
  });
  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Supabase operation failed (${response.status}): ${details}`);
  }
  return response;
}

export async function deleteUserAccount(userId: string, options: { preserveAuthUser?: boolean } = {}) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!supabaseUrl || !serviceKey) throw new Error("Configurazione Supabase incompleta.");

  // Resolve the restaurant before removing the user so its uploaded files can be cleaned up.
  const restaurantsResponse = await serviceRequest(
    `${supabaseUrl}/rest/v1/restaurants?owner_id=eq.${encodeURIComponent(userId)}&select=id`,
    serviceKey
  );
  const restaurants = await restaurantsResponse.json() as Array<{ id: string }>;

  // Cancel every Stripe subscription first. If Stripe refuses, keep the account and its data.
  const subResponse = await serviceRequest(
    `${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}&select=stripe_customer_id,status`,
    serviceKey
  );
  const subRows = await subResponse.json() as Array<{ stripe_customer_id?: string | null; status?: string | null }>;
  const customerId = subRows.find((row) => row.stripe_customer_id)?.stripe_customer_id || null;
  const hasBillableSubscription = subRows.some((row) => ["active", "trialing", "past_due", "unpaid", "incomplete"].includes(row.status || ""));

  if (hasBillableSubscription && !customerId) {
    throw new Error("Esiste un abbonamento senza ID cliente Stripe. Per sicurezza non elimino l'account: contatta l'assistenza.");
  }

  if (customerId) {
    if (!stripeKey) throw new Error("Chiave Stripe mancante: account non eliminato.");
    const stripeSubscriptions: Array<{ id: string; status: string }> = [];
    let startingAfter = "";
    while (true) {
      const query = new URLSearchParams({ customer: customerId, status: "all", limit: "100" });
      if (startingAfter) query.set("starting_after", startingAfter);
      const stripeResponse = await fetch("https://api.stripe.com/v1/subscriptions?" + query.toString(), {
        headers: { Authorization: "Bearer " + stripeKey }, cache: "no-store"
      });
      const stripeData = await stripeResponse.json();
      if (!stripeResponse.ok) throw new Error("Non riesco a verificare gli abbonamenti Stripe. Account non eliminato.");
      const batch = (stripeData.data || []) as Array<{ id: string; status: string }>;
      stripeSubscriptions.push(...batch);
      if (!stripeData.has_more || batch.length === 0) break;
      startingAfter = batch[batch.length - 1].id;
    }
    for (const subscription of stripeSubscriptions) {
      if (["canceled", "incomplete_expired"].includes(subscription.status)) continue;
      const cancelResponse = await fetch("https://api.stripe.com/v1/subscriptions/" + encodeURIComponent(subscription.id), {
        method: "DELETE", headers: { Authorization: "Bearer " + stripeKey }, cache: "no-store"
      });
      if (!cancelResponse.ok) {
        const detail = await cancelResponse.text();
        console.error("Stripe cancellation failed", subscription.id, detail);
        throw new Error("Stripe non ha confermato l'annullamento di tutti gli abbonamenti. Account non eliminato.");
      }
    }
  }

  // Remove uploaded menu images/backgrounds from the private storage bucket.
  for (const restaurant of restaurants) {
    let offset = 0;
    while (true) {
      const listResponse = await fetch(supabaseUrl + "/storage/v1/object/list/menu-backgrounds", {
        method: "POST",
        headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
        body: JSON.stringify({ prefix: restaurant.id, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
        cache: "no-store",
      });
      if (!listResponse.ok) throw new Error("Non riesco a pulire i file del ristorante. Account non eliminato.");
      const objects = await listResponse.json() as Array<{ name: string }>;
      const prefixes = objects.map((object) => restaurant.id + "/" + object.name);
      if (prefixes.length) {
        const removeResponse = await fetch(supabaseUrl + "/storage/v1/object/menu-backgrounds", {
          method: "DELETE",
          headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey, "Content-Type": "application/json" },
          body: JSON.stringify({ prefixes }),
          cache: "no-store",
        });
        if (!removeResponse.ok) throw new Error("Non riesco a eliminare tutte le immagini. Account non eliminato.");
      }
      if (objects.length < 1000) break;
      offset += objects.length;
    }
  }

  // Delete dependent menu rows explicitly; this also works if a legacy FK lacks CASCADE.
  for (const restaurant of restaurants) {
    const filter = `restaurant_id=eq.${encodeURIComponent(restaurant.id)}`;
    await serviceRequest(`${supabaseUrl}/rest/v1/menu_items?${filter}`, serviceKey, { method: "DELETE" });
    await serviceRequest(`${supabaseUrl}/rest/v1/categories?${filter}`, serviceKey, { method: "DELETE" });
    await serviceRequest(`${supabaseUrl}/rest/v1/restaurants?id=eq.${encodeURIComponent(restaurant.id)}`, serviceKey, { method: "DELETE" });
  }

  await serviceRequest(
    `${supabaseUrl}/rest/v1/subscriptions?user_id=eq.${encodeURIComponent(userId)}`,
    serviceKey,
    { method: "DELETE" }
  );

  // Keep the shared Supabase identity when the Manager belongs to the protected ADMIN login.
  if (!options.preserveAuthUser) {
    const deleteResponse = await fetch(
      \`${supabaseUrl}/auth/v1/admin/users/\${encodeURIComponent(userId)}\`,
      { method: "DELETE", headers: { apikey: serviceKey, Authorization: \`Bearer \${serviceKey}\` }, cache: "no-store" }
    );
    if (!deleteResponse.ok) {
      const details = await deleteResponse.text();
      console.error("Supabase auth user deletion failed", details);
      throw new Error("Dati del ristorante rimossi, ma Supabase non ha completato l'eliminazione dell'account. Contatta l'assistenza.");
    }
  }
}

export { ADMIN_EMAIL };
