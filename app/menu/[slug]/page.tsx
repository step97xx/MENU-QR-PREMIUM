
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type Restaurant = {
  id: string;
  name: string;
  description: string | null;
  is_published: boolean;
};

type Category = {
  id: string;
  name: string;
  parent_id: string | null;
  sort_order: number;
};

type Item = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  category_id: string | null;
  is_available: boolean;
  sort_order: number;
};

export default function PublicMenu() {
  const params = useParams<{ slug: string }>();
  const [r, setR] = useState<Restaurant | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("Caricamento menu…");

  useEffect(() => {
    async function run() {
      if (!supabase) return;

      const { data: rest, error: e } = await supabase
        .from("restaurants")
        .select("id,name,description,is_published")
        .eq("slug", params.slug)
        .maybeSingle();

      if (e || !rest || !rest.is_published) {
        setError("Questo menu non è disponibile.");
        return;
      }

      const { data: allowed, error: accessError } = await supabase
        .rpc("can_show_menu", { p_restaurant_id: rest.id });

      if (accessError || allowed !== true) {
        setError("La prova gratuita è terminata. Contatta il ristorante.");
        return;
      }

      setR(rest as Restaurant);

      const [c, i] = await Promise.all([
        supabase.from("categories")
          .select("id,name,parent_id,sort_order")
          .eq("restaurant_id", rest.id)
          .eq("is_active", true)
          .order("sort_order"),
        supabase.from("menu_items")
          .select("id,name,description,price,category_id,is_available,sort_order")
          .eq("restaurant_id", rest.id)
          .eq("is_available", true)
          .order("sort_order")
      ]);

      if (c.error || i.error) {
        setR(null);
        setError("Impossibile caricare il menu.");
        return;
      }

      setCats(c.data || []);
      setItems(i.data || []);
      setError("");
    }

    run();
  }, [params.slug]);

  return (
    <main className="public">
      <header>
        <div className="mark">MENU <span>QR</span> PREMIUM</div>
      </header>

      {!r ? (
        <p className="message">{error}</p>
      ) : (
        <>
          <section className="publichead">
            <span className="eyebrow">MENU DIGITALE</span>
            <h1>{r.name}</h1>
            {r.description && <p>{r.description}</p>}
          </section>

          {cats.filter(c => !c.parent_id).map(c => (
            <section className="publiccat" key={c.id}>
              <h2>{c.name}</h2>
              {cats.filter(sub => sub.parent_id === c.id).map(sub => (
                <div className="public-subcategory" key={sub.id}>
                  <h3>{sub.name}</h3>
                  {items.filter(i => i.category_id === sub.id).map(i => (
                    <article className="publicitem" key={i.id}>
                      <div><strong>{i.name}</strong>{i.description && <p>{i.description}</p>}</div>
                      <b>€ {Number(i.price).toFixed(2)}</b>
                    </article>
                  ))}
                </div>
              ))}
              {items.filter(i => i.category_id === c.id).map(i => (
                <article className="publicitem" key={i.id}>
                  <div><strong>{i.name}</strong>{i.description && <p>{i.description}</p>}</div>
                  <b>€ {Number(i.price).toFixed(2)}</b>
                </article>
              ))}
            </section>
          ))}

          {items.filter(i => !i.category_id || !cats.some(c => c.id === i.category_id)).length > 0 && (
            <section className="publiccat">
              <h2>Altri piatti</h2>
              {items.filter(i => !i.category_id || !cats.some(c => c.id === i.category_id)).map(i => (
                <article className="publicitem" key={i.id}>
                  <div>
                    <strong>{i.name}</strong>
                    {i.description && <p>{i.description}</p>}
                  </div>
                  <b>€ {Number(i.price).toFixed(2)}</b>
                </article>
              ))}
            </section>
          )}
        </>
      )}

      <footer>MENU QR PREMIUM</footer>
    </main>
  );
}
