
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type Restaurant = { id: string; name: string; description: string | null; is_published: boolean };
type Category = { id: string; name: string; parent_id: string | null; sort_order: number };
type Item = { id: string; name: string; description: string | null; price: number; category_id: string | null; is_available: boolean; sort_order: number; image_url?: string | null };

export default function PublicMenu() {
  const params = useParams<{ slug: string }>();
  const [r, setR] = useState<Restaurant | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("Caricamento menu…");

  useEffect(() => {
    async function run() {
      if (!supabase) return;
      const { data: rest, error: e } = await supabase.from("restaurants").select("id,name,description,is_published").eq("slug", params.slug).maybeSingle();
      if (e || !rest || !rest.is_published) { setError("Questo menu non è disponibile."); return; }
      const { data: allowed, error: accessError } = await supabase.rpc("can_show_menu", { p_restaurant_id: rest.id });
      if (accessError || allowed !== true) { setError("La prova gratuita è terminata. Contatta il ristorante."); return; }
      setR(rest as Restaurant);
      const [c, i] = await Promise.all([
        supabase.from("categories").select("id,name,parent_id,sort_order").eq("restaurant_id", rest.id).eq("is_active", true).order("sort_order"),
        supabase.from("menu_items").select("id,name,description,price,category_id,is_available,sort_order,image_url").eq("restaurant_id", rest.id).eq("is_available", true).order("sort_order")
      ]);
      if (c.error || i.error) { setR(null); setError("Impossibile caricare il menu."); return; }
      setCats(c.data || []); setItems(i.data || []); setError("");
    }
    run();
  }, [params.slug]);

  const mainCats = cats.filter(c => !c.parent_id);
  const uncategorized = items.filter(i => !i.category_id || !cats.some(c => c.id === i.category_id));

  function renderItems(list: Item[]) {
    return <div className="premium-dishes">{list.map(i => (
      <article className={i.image_url ? "premium-dish has-photo" : "premium-dish"} key={i.id}>
        {i.image_url && <img className="premium-dish-photo" src={i.image_url} alt={i.name} loading="lazy" />}
        <div className="premium-dish-info">
          <div className="premium-dish-title"><h4>{i.name}</h4><b>€ {Number(i.price).toFixed(2)}</b></div>
          {i.description && <p>{i.description}</p>}
        </div>
      </article>
    ))}</div>;
  }

  return (
    <main className="public premium-public">
      {!r ? <p className="message">{error}</p> : <>
        <header className="premium-brand"><div className="premium-crown">♛</div><div className="premium-brand-name">MENU QR PREMIUM</div><div className="premium-brand-line"></div></header>
        <section className="premium-hero">
          <span className="eyebrow">BENVENUTI</span>
          <h1>{r.name}</h1>
          {r.description && <p>{r.description}</p>}
          <div className="premium-hero-rule"><span>✦</span></div>
          <div className="premium-hero-caption">UNA SELEZIONE PENSATA PER VOI</div>
        </section>
        {mainCats.length > 0 && <nav className="premium-category-nav" aria-label="Categorie del menu">
          {mainCats.map(c => <a key={c.id} href={"#cat-" + c.id}>{c.name}</a>)}
          {uncategorized.length > 0 && <a href="#cat-altri">Altri piatti</a>}
        </nav>}
        {mainCats.map(c => {
          const subs = cats.filter(sub => sub.parent_id === c.id);
          const parentItems = items.filter(i => i.category_id === c.id);
          const hasContent = parentItems.length > 0 || subs.some(sub => items.some(i => i.category_id === sub.id));
          return <section className="premium-category" id={"cat-" + c.id} key={c.id}>
            <div className="premium-section-heading"><span></span><h2>{c.name}</h2><span></span></div>
            {subs.map(sub => {
              const subItems = items.filter(i => i.category_id === sub.id);
              return subItems.length > 0 ? <div className="premium-subcategory" key={sub.id}><h3>{sub.name}</h3>{renderItems(subItems)}</div> : null;
            })}
            {parentItems.length > 0 && renderItems(parentItems)}
            {!hasContent && <p className="premium-empty">I piatti saranno disponibili a breve.</p>}
          </section>;
        })}
        {uncategorized.length > 0 && <section className="premium-category" id="cat-altri"><div className="premium-section-heading"><span></span><h2>Altri piatti</h2><span></span></div>{renderItems(uncategorized)}</section>}
        <footer className="premium-footer"><span>♛</span><p>BUON APPETITO</p><small>MENU QR PREMIUM</small></footer>
      </>}
    </main>
  );
}
