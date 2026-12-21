
"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { supabase } from "../../../lib/supabase";

type Restaurant = { id: string; name: string; name_en: string | null; description: string | null; description_en: string | null; is_published: boolean; background_url: string | null; logo_url?: string | null; brand_text?: string | null; menu_notice_text?: string | null; menu_notice_text_en?: string | null; menu_notice_text_color?: string | null; menu_backgrounds?: Record<string,string>|null; menu_layout?: string | null };
type Category = { id: string; name: string; name_en: string | null; parent_id: string | null; sort_order: number; language: 'it'|'en' };
type Item = { id: string; name: string; name_en: string | null; description: string | null; description_en: string | null; price: number; price_en?: number|null; category_id: string | null; is_available: boolean; sort_order: number; image_url?: string | null; language: 'it'|'en' };

export default function PublicMenu() {
  const params = useParams<{ slug: string }>();
  const [r, setR] = useState<Restaurant | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState("Caricamento menu…");
  const [language, setLanguage] = useState<"it" | "en">("it");
  const [printMode, setPrintMode] = useState(false);
  const [menuLoaded, setMenuLoaded] = useState(false);

  useEffect(() => {
    const savedLanguage = window.localStorage.getItem(`menu-language-${params.slug}`);
    if (savedLanguage === "it" || savedLanguage === "en") setLanguage(savedLanguage);
  }, [params.slug]);

  function changeLanguage(nextLanguage: "it" | "en") {
    if (nextLanguage === language) return;
    window.localStorage.setItem(`menu-language-${params.slug}`, nextLanguage);
    window.location.reload();
  }

  useEffect(() => {
    async function run() {
      if (!supabase) return;
      const { data: rest, error: e } = await supabase.from("restaurants").select("id,name,name_en,description,description_en,is_published,background_url,logo_url,brand_text,menu_notice_text,menu_notice_text_en,menu_notice_text_color,menu_backgrounds,menu_layout").eq("slug", params.slug).maybeSingle();
      if (e || !rest || !rest.is_published) { setError("Questo menu non è disponibile."); return; }
      const { data: allowed, error: accessError } = await supabase.rpc("can_show_menu", { p_restaurant_id: rest.id });
      if (accessError || allowed !== true) { setError("La prova gratuita è terminata. Contatta il ristorante."); return; }
      setR(rest as Restaurant);
      const [c, i] = await Promise.all([
        supabase.from("categories").select("id,name,name_en,parent_id,sort_order,language").eq("restaurant_id", rest.id).eq("is_active", true).order("sort_order"),
        supabase.from("menu_items").select("id,name,name_en,description,description_en,price,price_en,category_id,is_available,sort_order,image_url,language").eq("restaurant_id", rest.id).eq("is_available", true).order("sort_order")
      ]);
      if (c.error || i.error) { setR(null); setError("Impossibile caricare il menu."); return; }
      setCats(c.data || []); setItems(i.data || []); setError(""); setMenuLoaded(true);
    }
    run();
  }, [params.slug]);

  useEffect(() => {
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("print") === "1") setPrintMode(true);
  }, []);

  useEffect(() => {
    if (!r || !printMode || !menuLoaded || typeof window === "undefined") return;
    let cancelled = false;
    const preparePrint = async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      const sheet = document.querySelector<HTMLElement>(".print-sheet");
      if (!sheet || cancelled) return;
      const images = Array.from(sheet.querySelectorAll("img"));
      await Promise.all(images.map(img => img.complete ? Promise.resolve() : new Promise(resolve => {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      })));
      if (cancelled) return;
      sheet.style.zoom = "1";
      sheet.style.width = "100%";
      const availableHeight = (297 - 16) * 96 / 25.4;
      const contentHeight = sheet.scrollHeight;
      const scale = Math.min(1, availableHeight / Math.max(contentHeight, 1));
      sheet.style.setProperty("--print-zoom", String(scale));
      sheet.style.zoom = String(scale);
      sheet.style.width = `calc(100% / ${scale})`;
      window.setTimeout(() => { if (!cancelled) window.print(); }, 250);
    };
    preparePrint();
    return () => { cancelled = true; };
  }, [r, printMode, menuLoaded]);

  const visibleCats = language === "en" ? cats.filter(c => c.language === "en" || !!c.name_en?.trim()) : cats.filter(c => c.language === "it");
  const visibleItems = language === "en" ? items.filter(i => (i.language === "en" || !!i.name_en?.trim()) && (!i.category_id || visibleCats.some(c => c.id === i.category_id))) : items.filter(i => i.language === "it");
  const mainCats = visibleCats.filter(c => !c.parent_id);
  const uncategorized = visibleItems.filter(i => !i.category_id || !visibleCats.some(c => c.id === i.category_id));

  function renderItems(list: Item[]) {
    // Prima i prodotti con foto; l'ordine originale resta invariato nei rispettivi gruppi.
    const orderedItems = [...list].sort((a, b) =>
      Number(Boolean(b.image_url?.trim())) - Number(Boolean(a.image_url?.trim()))
    );

    const renderDish = (i: Item[]) => i.map(item => {
      const hasPhoto = Boolean(item.image_url?.trim());
      return (
        <article className={hasPhoto ? "premium-dish has-photo" : "premium-dish"} key={item.id}>
          {hasPhoto && <img className="premium-dish-photo" src={item.image_url!} alt={language === "en" && item.language === "it" ? (item.name_en || "") : item.name} loading="lazy" />}
          <div className="premium-dish-info">
            <div className="premium-dish-title"><h4>{language === "en" ? (item.language === "en" ? item.name : item.name_en) : item.name}</h4><b>€ {Number(language === "en" && item.language === "it" ? (item.price_en ?? item.price) : item.price).toFixed(2)}</b></div>
            {(language === "en" ? (item.language === "en" ? item.description : item.description_en) : item.description) && <p>{language === "en" ? (item.language === "en" ? item.description : item.description_en) : item.description}</p>}
          </div>
        </article>
      );
    });

    // Caso richiesto: una scheda con foto a sinistra e due senza foto impilate a destra.
    const exactPhotoAndTwoTextOnly = orderedItems.length === 3 &&
      Boolean(orderedItems[0].image_url?.trim()) &&
      !orderedItems[1].image_url?.trim() &&
      !orderedItems[2].image_url?.trim();

    if (exactPhotoAndTwoTextOnly) {
      return (
        <div className="premium-dishes premium-dishes-split">
          <div className="premium-dishes-left">{renderDish([orderedItems[0]])}</div>
          <div className="premium-dishes-right">{renderDish(orderedItems.slice(1))}</div>
        </div>
      );
    }

    return <div className="premium-dishes">{renderDish(orderedItems)}</div>;
  }

  const storedLayout = r?.menu_layout || "luxury";
  const activeLayout = storedLayout === "luxury_custom" || ["gallery","bar","mediterraneo","whitegold"].includes(storedLayout || "") ? "luxury" : storedLayout;
  const visualLayout = activeLayout;
  const activeBackground = activeLayout === "luxury" ? null : (r?.menu_backgrounds?.[activeLayout] || null);

  return (
    <main className={`public premium-public layout-${visualLayout}`} style={activeBackground ? {backgroundImage:`linear-gradient(180deg,rgba(18,15,11,.70) 0%,rgba(18,15,11,.78) 38%,rgba(18,15,11,.88) 100%),url("${activeBackground}")`} : undefined}>
      {printMode && r && <section className="print-sheet">
        <header className="print-sheet-header">
          {r.logo_url && <img className="print-sheet-logo" src={r.logo_url} alt={"Logo " + r.name} />}
          <div className="print-sheet-kicker">{language === "en" ? "RESTAURANT MENU" : "IL NOSTRO MENU"}</div>
          <h1>{language === "en" ? (r.name_en || r.name) : r.name}</h1>
          {r.brand_text?.trim() && <p className="print-brand-text">{r.brand_text}</p>}
          {(language === "en" ? r.description_en : r.description)?.trim() && <p className="print-description">{language === "en" ? r.description_en : r.description}</p>}
          {(language === "en" ? r.menu_notice_text_en : r.menu_notice_text)?.trim() && <p className="print-notice">{language === "en" ? r.menu_notice_text_en : r.menu_notice_text}</p>}
        </header>
        <div className="print-sheet-menu">
          {mainCats.map(category => {
            const categoryName = language === "en" ? (category.language === "en" ? category.name : (category.name_en || category.name)) : category.name;
            const directItems = visibleItems.filter(item => item.category_id === category.id);
            const subcategories = visibleCats.filter(sub => sub.parent_id === category.id);
            const hasSubItems = subcategories.some(sub => visibleItems.some(item => item.category_id === sub.id));
            if (!directItems.length && !hasSubItems) return null;
            return <section className="print-menu-category" key={category.id}>
              <h2>{categoryName}</h2>
              {directItems.map(item => <article className="print-menu-item" key={item.id}>
                <div className="print-menu-item-main"><h3>{language === "en" && item.language === "it" ? (item.name_en || item.name) : item.name}</h3>
                {(language === "en" && item.language === "it" ? item.description_en : item.description)?.trim() && <p>{language === "en" && item.language === "it" ? item.description_en : item.description}</p>}</div>
                <strong>€ {Number(language === "en" && item.language === "it" ? (item.price_en ?? item.price) : item.price).toFixed(2)}</strong>
              </article>)}
              {subcategories.map(sub => {
                const subItems = visibleItems.filter(item => item.category_id === sub.id);
                if (!subItems.length) return null;
                return <div className="print-menu-subcategory" key={sub.id}>
                  <h3>{language === "en" ? (sub.language === "en" ? sub.name : (sub.name_en || sub.name)) : sub.name}</h3>
                  {subItems.map(item => <article className="print-menu-item" key={item.id}>
                    <div className="print-menu-item-main"><h4>{language === "en" && item.language === "it" ? (item.name_en || item.name) : item.name}</h4>
                    {(language === "en" && item.language === "it" ? item.description_en : item.description)?.trim() && <p>{language === "en" && item.language === "it" ? item.description_en : item.description}</p>}</div>
                    <strong>€ {Number(language === "en" && item.language === "it" ? (item.price_en ?? item.price) : item.price).toFixed(2)}</strong>
                  </article>)}
                </div>;
              })}
            </section>;
          })}
          {uncategorized.length > 0 && <section className="print-menu-category"><h2>{language === "en" ? "Other items" : "Altri prodotti"}</h2>
            {uncategorized.map(item => <article className="print-menu-item" key={item.id}>
              <div className="print-menu-item-main"><h3>{language === "en" && item.language === "it" ? (item.name_en || item.name) : item.name}</h3>
              {(language === "en" && item.language === "it" ? item.description_en : item.description)?.trim() && <p>{language === "en" && item.language === "it" ? item.description_en : item.description}</p>}</div>
              <strong>€ {Number(language === "en" && item.language === "it" ? (item.price_en ?? item.price) : item.price).toFixed(2)}</strong>
            </article>)}
          </section>}
          {!visibleItems.length && <p className="print-empty">{language === "en" ? "Menu coming soon." : "Menu in preparazione."}</p>}
        </div>
      </section>}
      {!r ? <p className="message">{error}</p> : <>
        <header className="premium-brand"><div className="premium-language"><button type="button" className={language === "it" ? "active" : ""} onClick={() => changeLanguage("it")}><span>IT</span><svg className="premium-language-flag" viewBox="0 0 30 20" role="img" aria-label="Bandiera italiana"><rect width="10" height="20" fill="#009246"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce2b37"/></svg></button><button type="button" className={language === "en" ? "active" : ""} onClick={() => changeLanguage("en")}><span>EN</span><svg className="premium-language-flag" viewBox="0 0 30 20" role="img" aria-label="Bandiera degli Stati Uniti"><rect width="30" height="20" fill="#fff"/><path fill="#b22234" d="M0 0h30v1.54H0zm0 3.08h30v1.54H0zm0 3.08h30V7.7H0zm0 3.08h30v1.54H0zm0 3.08h30v1.54H0zm0 3.08h30v1.54H0zm0 3.08h30V20H0z"/><rect width="13" height="10.8" fill="#3c3b6e"/><g fill="#fff"><circle cx="2.2" cy="2" r=".55"/><circle cx="5" cy="2" r=".55"/><circle cx="7.8" cy="2" r=".55"/><circle cx="10.6" cy="2" r=".55"/><circle cx="3.6" cy="4.3" r=".55"/><circle cx="6.4" cy="4.3" r=".55"/><circle cx="9.2" cy="4.3" r=".55"/><circle cx="2.2" cy="6.6" r=".55"/><circle cx="5" cy="6.6" r=".55"/><circle cx="7.8" cy="6.6" r=".55"/><circle cx="10.6" cy="6.6" r=".55"/><circle cx="3.6" cy="8.9" r=".55"/><circle cx="6.4" cy="8.9" r=".55"/><circle cx="9.2" cy="8.9" r=".55"/></g></svg></button></div><div className="premium-crown">{r.logo_url ? <img src={r.logo_url} alt={"Logo " + r.name} className="premium-brand-logo" /> : "♛"}</div><div className="premium-brand-name">{r.brand_text?.trim() || r.name}</div><div className="premium-brand-line"></div></header>
        {visualLayout === "bar" && mainCats.length > 0 && <nav className="premium-category-nav premium-bar-category-nav" aria-label="Categorie del menu">
          {mainCats.map(c => <a key={c.id} href={"#cat-" + c.id}>{language === "en" ? (c.language === "en" ? c.name : c.name_en) : c.name}</a>)}
          {uncategorized.length > 0 && <a href="#cat-altri">{language === "en" ? "Other dishes" : "Altri piatti"}</a>}
        </nav>}
        <section className="premium-hero">
          {r.background_url && <img className="premium-cover-image" src={r.background_url} alt={"Copertina " + r.name} />}
          <span className="eyebrow">{language === "en" ? "WELCOME" : "BENVENUTI"}</span>
          {(language === "it" ? r.name : r.name_en) && <h1>{language === "en" ? r.name_en : r.name}</h1>}
          {(language === "en" ? r.menu_notice_text_en : r.menu_notice_text)?.trim() && <details className="premium-menu-notice-dropdown" style={{margin:'14px auto 0',maxWidth:620,border:'1px solid rgba(184,149,80,.55)',borderRadius:10,background:'rgba(184,149,80,.09)',color:(r.menu_notice_text_color || '#d8c49a'),textAlign:'center'}}><summary style={{padding:'12px 16px',cursor:'pointer',fontSize:14,fontWeight:600,listStyle:'none'}}>{language === "en" ? "Important information ▾" : "Informazioni importanti ▾"}</summary><div style={{padding:'0 16px 14px',fontSize:14,lineHeight:1.6,whiteSpace:'pre-line'}}>{language === "en" ? (r.menu_notice_text_en || "") : r.menu_notice_text}</div></details>}
          {(language === "en" ? r.description_en : r.description) && <p>{language === "en" ? r.description_en : r.description}</p>}
          <div className="premium-hero-rule"><span>✦</span></div>
          <div className="premium-hero-caption">{language === "en" ? "A SELECTION MADE FOR YOU" : "UNA SELEZIONE PENSATA PER VOI"}</div>
        </section>
        {visualLayout !== "bar" && mainCats.length > 0 && <nav className="premium-category-nav" aria-label="Categorie del menu">
          {mainCats.map(c => <a key={c.id} href={"#cat-" + c.id}>{language === "en" ? (c.language === "en" ? c.name : c.name_en) : c.name}</a>)}
          {uncategorized.length > 0 && <a href="#cat-altri">Altri piatti</a>}
        </nav>}
        {mainCats.map(c => {
          const subs = visibleCats.filter(sub => sub.parent_id === c.id);
          const parentItems = visibleItems.filter(i => i.category_id === c.id);
          const hasContent = parentItems.length > 0 || subs.some(sub => visibleItems.some(i => i.category_id === sub.id));
          return <section className="premium-category" id={"cat-" + c.id} key={c.id}>
            <div className="premium-section-heading"><span></span><h2>{language === "en" ? c.name_en : c.name}</h2><span></span></div>
            {subs.map(sub => {
              const subItems = visibleItems.filter(i => i.category_id === sub.id);
              return subItems.length > 0 ? <div className="premium-subcategory" key={sub.id}><h3>{language === "en" ? (sub.language === "en" ? sub.name : sub.name_en) : sub.name}</h3>{renderItems(subItems)}</div> : null;
            })}
            {parentItems.length > 0 && renderItems(parentItems)}
            {!hasContent && language === "it" && <p className="premium-empty">I piatti saranno disponibili a breve.</p>}
          </section>;
        })}
        {uncategorized.length > 0 && <section className="premium-category" id="cat-altri"><div className="premium-section-heading"><span></span><h2>{language === "en" ? "Other dishes" : "Altri piatti"}</h2><span></span></div>{renderItems(uncategorized)}</section>}
        <footer className="premium-footer"><span>♛</span><p>{language === "en" ? "ENJOY YOUR MEAL" : "BUON APPETITO"}</p><small>MENU QR PREMIUM</small></footer>
      </>}
    </main>
  );
}
