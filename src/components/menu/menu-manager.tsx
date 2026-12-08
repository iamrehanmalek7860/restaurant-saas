"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { Archive, ArrowDown, ArrowUp, BookOpen, Check, ChevronLeft, ChevronRight, CircleAlert, ImagePlus, LoaderCircle, Plus, Search, X } from "lucide-react";

type Category = { id: string; name: string; description: string | null; sortOrder: number; isActive: boolean; _count: { items: number } };
type Variant = { id?: string; name: string; price: string };
type Option = { id?: string; name: string; priceDelta: string };
type Modifier = { id?: string; name: string; selectionMode: "SINGLE" | "MULTIPLE"; isRequired: boolean; minSelections: number; maxSelections: number | null; options: Option[] };
type Item = { id: string; categoryId: string | null; name: string; description: string | null; priceMinor: number; imagePath: string | null; imageUrl?: string | null; foodType: "VEGETARIAN" | "NON_VEGETARIAN"; dietaryLabels: string[]; availability: "AVAILABLE" | "SOLD_OUT"; isActive: boolean; category: { name: string; isActive: boolean } | null; variants: (Variant & { priceMinor: number; isActive: boolean })[]; modifierGroups: (Omit<Modifier, "options"> & { isActive: boolean; options: (Option & { priceDeltaMinor: number; isActive: boolean })[] })[] };
type Overview = { categoryCount: number; activeItemCount: number; availableItemCount: number; soldOutItemCount: number; menuStatus: "DRAFT" | "PUBLISHED"; menuPublishedAt: string | null; currencyCode: string };
type ItemResult = { items: Item[]; total: number; page: number; pageSize: number; pageCount: number };

const blankItem = () => ({ categoryId: "", name: "", description: "", price: "", imagePath: "", foodType: "VEGETARIAN", dietaryLabels: [] as string[], availability: "AVAILABLE", variants: [] as Variant[], modifierGroups: [] as Modifier[] });
const money = (minor: number, currency: string) => new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(minor / 100);
const decimal = (minor: number) => (minor / 100).toFixed(2);

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, headers: { ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }), ...init?.headers }, cache: "no-store" });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "The request could not be completed.");
  return data as T;
}

export function MenuManager({ initialOverview, initialCategories }: { initialOverview: Overview; initialCategories: Category[] }) {
  const [overview, setOverview] = useState(initialOverview);
  const [categories, setCategories] = useState(initialCategories);
  const [items, setItems] = useState<ItemResult | null>(null);
  const [categoryFilter, setCategoryFilter] = useState("");
  const [availability, setAvailability] = useState("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [categoryEditor, setCategoryEditor] = useState<Category | "new" | null>(null);
  const [itemEditor, setItemEditor] = useState<Item | "new" | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const query = new URLSearchParams({ page: String(page), pageSize: "10", availability });
      if (search.trim()) query.set("q", search.trim());
      if (categoryFilter) query.set("categoryId", categoryFilter);
      const [freshItems, freshCategories, freshOverview] = await Promise.all([
        api<ItemResult>(`/api/menu/items?${query}`), api<Category[]>("/api/menu/categories"), api<Overview>("/api/menu/overview"),
      ]);
      setItems(freshItems); setCategories(freshCategories); setOverview(freshOverview);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Menu could not be loaded."); }
    finally { setLoading(false); }
  }, [page, availability, search, categoryFilter]);
  useEffect(() => { void refresh(); }, [refresh]);

  const activeCategories = useMemo(() => categories.filter((category) => category.isActive), [categories]);
  async function perform(task: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(true); setError("");
    try { await task(); setNotice(success); window.setTimeout(() => setNotice(""), 3500); await refresh(); return true; }
    catch (reason) { setError(reason instanceof Error ? reason.message : "The change could not be saved."); return false; }
    finally { setBusy(false); }
  }
  async function reorder(category: Category, direction: -1 | 1) {
    const index = activeCategories.findIndex((entry) => entry.id === category.id);
    const target = index + direction;
    if (target < 0 || target >= activeCategories.length) return;
    const ids = activeCategories.map((entry) => entry.id); [ids[index], ids[target]] = [ids[target], ids[index]];
    await perform(() => api("/api/menu/categories/reorder", { method: "PATCH", body: JSON.stringify({ categoryIds: ids }) }), "Category order updated.");
  }
  async function publish(action: "publish" | "draft") {
    await perform(() => api("/api/menu/publish", { method: "POST", body: JSON.stringify({ action }) }), action === "publish" ? "Menu published." : "Menu saved as a draft.");
  }
  async function saveCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget); const data = { name: form.get("name"), description: form.get("description") };
    const saved = await perform(() => api(categoryEditor !== "new" && categoryEditor ? `/api/menu/categories/${categoryEditor.id}` : "/api/menu/categories", { method: categoryEditor !== "new" && categoryEditor ? "PATCH" : "POST", body: JSON.stringify(data) }), "Category saved.");
    if (saved) setCategoryEditor(null);
  }
  async function archiveCategory(category: Category) {
    if (!window.confirm(`Archive “${category.name}”?`)) return;
    await perform(() => api(`/api/menu/categories/${category.id}`, { method: "PATCH", body: JSON.stringify({ action: "archive" }) }), "Category archived.");
  }
  async function archiveItem(item: Item) {
    if (!window.confirm(`Archive “${item.name}”?`)) return;
    await perform(() => api(`/api/menu/items/${item.id}`, { method: "PATCH", body: JSON.stringify({ action: "archive" }) }), "Item archived.");
  }
  async function saveItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); const form = new FormData(event.currentTarget);
    const data = { categoryId: form.get("categoryId"), name: form.get("name"), description: form.get("description"), price: form.get("price"), imagePath: form.get("imagePath"), foodType: form.get("foodType"), dietaryLabels: form.getAll("dietaryLabels"), availability: form.get("availability"), variants: itemForm.variants.map((variant) => ({ ...variant, sortOrder: 0 })), modifierGroups: itemForm.modifierGroups.map((group) => ({ ...group, sortOrder: 0, options: group.options.map((option, index) => ({ ...option, sortOrder: index })) })) };
    const saved = await perform(() => api(itemEditor !== "new" && itemEditor ? `/api/menu/items/${itemEditor.id}` : "/api/menu/items", { method: itemEditor !== "new" && itemEditor ? "PATCH" : "POST", body: JSON.stringify(data) }), "Menu item saved.");
    if (saved) setItemEditor(null);
  }
  const [itemForm, setItemForm] = useState(blankItem());
  function openItem(item: Item | "new") {
    setItemForm(item === "new" ? blankItem() : {
      categoryId: item.categoryId ?? "", name: item.name, description: item.description ?? "", price: decimal(item.priceMinor), imagePath: item.imagePath ?? "", foodType: item.foodType, dietaryLabels: item.dietaryLabels, availability: item.availability,
      variants: item.variants.filter((v) => v.isActive).map((v) => ({ id: v.id, name: v.name, price: decimal(v.priceMinor) })),
      modifierGroups: item.modifierGroups.filter((g) => g.isActive).map((g) => ({ id: g.id, name: g.name, selectionMode: g.selectionMode, isRequired: g.isRequired, minSelections: g.minSelections, maxSelections: g.maxSelections, options: g.options.filter((o) => o.isActive).map((o) => ({ id: o.id, name: o.name, priceDelta: decimal(o.priceDeltaMinor) })) })),
    });
    setItemEditor(item);
  }
  async function uploadImage(file?: File) {
    if (!file) return;
    setBusy(true); setError("");
    try { const form = new FormData(); form.set("file", file); const result = await api<{ imagePath: string }>("/api/menu/images", { method: "POST", body: form }); setItemForm((old) => ({ ...old, imagePath: result.imagePath })); setNotice("Image uploaded."); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "Image upload failed."); }
    finally { setBusy(false); }
  }

  return <section className="menu-page">
    <div className="menu-title-row"><div><div className="menu-eyebrow"><BookOpen size={14}/> MENU MANAGEMENT</div><h1>Your menu</h1><p>Organize categories, items and choices for your guests.</p></div><div className="menu-title-actions"><a className="menu-secondary" href="/menu/preview">Preview menu</a><button className="menu-primary" onClick={() => openItem("new")}><Plus size={16}/> Add item</button></div></div>
    <div className="menu-state-banner"><span className={`menu-state-dot ${overview.menuStatus === "PUBLISHED" ? "published" : ""}`} /><div><b>{overview.menuStatus === "PUBLISHED" ? "Published menu" : "Draft menu"}</b><small>{overview.menuStatus === "PUBLISHED" ? "Edits are saved as a draft until you publish again." : "Your changes are private until published."}</small></div><button className="menu-secondary" disabled={busy} onClick={() => void publish(overview.menuStatus === "PUBLISHED" ? "draft" : "publish")}>{overview.menuStatus === "PUBLISHED" ? "Save as draft" : "Publish menu"}</button></div>
    {notice && <div className="menu-notice" role="status"><Check size={15}/>{notice}</div>}{error && <div className="menu-error" role="alert"><CircleAlert size={16}/>{error}<button className="menu-error-retry" onClick={() => void refresh()}>Retry</button><button aria-label="Dismiss error" onClick={() => setError("")}><X size={15}/></button></div>}
    <div className="menu-kpis"><article><span>Categories</span><b>{overview.categoryCount}</b><small>active sections</small></article><article><span>Menu items</span><b>{overview.activeItemCount}</b><small>across your menu</small></article><article><span>Available</span><b>{overview.availableItemCount}</b><small>ready to order</small></article><article><span>Sold out</span><b>{overview.soldOutItemCount}</b><small>temporarily unavailable</small></article></div>
    <div className="menu-workspace"><section className="menu-panel category-panel"><div className="menu-panel-heading"><div><h2>Categories</h2><p>Keep your menu easy to browse.</p></div><button className="menu-icon-action" aria-label="Add category" onClick={() => setCategoryEditor("new")}><Plus size={17}/></button></div>
      {categories.length === 0 ? <div className="menu-empty"><BookOpen size={22}/><b>No categories yet</b><span>Add a category to organize your items.</span><button onClick={() => setCategoryEditor("new")}>Create category</button></div> : <div className="category-list">{categories.map((category) => <article key={category.id} className={`category-row ${!category.isActive ? "archived" : ""}`}><button className="category-select" onClick={() => { setCategoryFilter(categoryFilter === category.id ? "" : category.id); setPage(1); }}><b>{category.name}</b><small>{category._count.items} items{!category.isActive ? " · archived" : ""}</small></button>{category.isActive && <div className="category-actions"><button aria-label={`Move ${category.name} up`} onClick={() => void reorder(category, -1)}><ArrowUp size={14}/></button><button aria-label={`Move ${category.name} down`} onClick={() => void reorder(category, 1)}><ArrowDown size={14}/></button><button aria-label={`Edit ${category.name}`} onClick={() => setCategoryEditor(category)}>Edit</button><button aria-label={`Archive ${category.name}`} onClick={() => void archiveCategory(category)}><Archive size={14}/></button></div>}</article>)}</div>}
    </section>
    <section className="menu-panel item-panel"><div className="menu-panel-heading"><div><h2>Menu items</h2><p>Manage pricing, availability and options.</p></div><button className="menu-primary compact" onClick={() => openItem("new")}><Plus size={15}/> Add item</button></div>
      <div className="menu-filters"><label className="menu-search"><Search size={16}/><input value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search items" /></label><select aria-label="Filter by category" value={categoryFilter} onChange={(event) => { setCategoryFilter(event.target.value); setPage(1); }}><option value="">All categories</option>{activeCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select><select aria-label="Filter by availability" value={availability} onChange={(event) => { setAvailability(event.target.value); setPage(1); }}><option value="ALL">All items</option><option value="AVAILABLE">Available</option><option value="SOLD_OUT">Sold out</option><option value="ARCHIVED">Archived</option></select></div>
      {loading ? <div className="menu-loading"><LoaderCircle className="spin" size={21}/>Loading menu items…</div> : items?.items.length ? <><div className="menu-item-list">{items.items.map((item) => <article className="menu-item-row" key={item.id}><div className="menu-item-image">{item.imageUrl ? <Image src={item.imageUrl} alt="" width={45} height={45} unoptimized/> : <ImagePlus size={19}/>}</div><div className="menu-item-main"><div className="menu-item-name"><b>{item.name}</b><span className={`food-mark ${item.foodType === "VEGETARIAN" ? "veg" : "nonveg"}`}/>{!item.isActive && <span className="menu-pill muted">Archived</span>}<span className={`menu-pill ${item.availability === "AVAILABLE" && item.isActive ? "available" : "soldout"}`}>{item.isActive ? item.availability === "AVAILABLE" ? "Available" : "Sold out" : "Hidden"}</span></div><p>{item.category?.name ?? "Uncategorized"}{item.description ? ` · ${item.description}` : ""}</p>{(item.variants.some((v) => v.isActive) || item.modifierGroups.some((g) => g.isActive)) && <small>{item.variants.filter((v) => v.isActive).length ? `${item.variants.filter((v) => v.isActive).length} variants` : ""}{item.variants.some((v) => v.isActive) && item.modifierGroups.some((g) => g.isActive) ? " · " : ""}{item.modifierGroups.filter((g) => g.isActive).length ? `${item.modifierGroups.filter((g) => g.isActive).length} add-on groups` : ""}</small>}</div><b className="menu-item-price">{money(item.priceMinor, overview.currencyCode)}</b><div className="menu-row-actions"><button onClick={() => openItem(item)}>Edit</button>{item.isActive && <button aria-label={`Archive ${item.name}`} onClick={() => void archiveItem(item)}><Archive size={15}/></button>}</div></article>)}</div><div className="menu-pagination"><span>{items.total} items</span><div><button aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((n) => n - 1)}><ChevronLeft size={16}/></button><span>Page {page} of {items.pageCount}</span><button aria-label="Next page" disabled={page >= items.pageCount} onClick={() => setPage((n) => n + 1)}><ChevronRight size={16}/></button></div></div></> : <div className="menu-empty"><BookOpen size={22}/><b>{search || categoryFilter || availability !== "ALL" ? "No matching items" : "No menu items yet"}</b><span>{search || categoryFilter || availability !== "ALL" ? "Try a different search or filter." : "Add your first item to start building the menu."}</span>{!search && !categoryFilter && availability === "ALL" && <button onClick={() => openItem("new")}>Add first item</button>}</div>}
    </section></div>
    {categoryEditor && <div className="menu-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCategoryEditor(null); }}><form className="menu-modal" onSubmit={(event) => void saveCategory(event)}><div className="menu-modal-heading"><div><h2>{categoryEditor === "new" ? "New category" : "Edit category"}</h2><p>Category names are unique within this restaurant.</p></div><button type="button" aria-label="Close" onClick={() => setCategoryEditor(null)}><X size={18}/></button></div><label>Category name<input name="name" required maxLength={100} defaultValue={categoryEditor === "new" ? "" : categoryEditor.name}/></label><label>Description <span className="field-optional">Optional</span><textarea name="description" maxLength={500} rows={3} defaultValue={categoryEditor === "new" ? "" : categoryEditor.description ?? ""}/></label><div className="modal-actions"><button className="menu-secondary" type="button" onClick={() => setCategoryEditor(null)}>Cancel</button><button className="menu-primary" disabled={busy}>{busy ? "Saving…" : "Save category"}</button></div></form></div>}
    {itemEditor && <div className="menu-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setItemEditor(null); }}><form className="menu-modal item-modal" onSubmit={(event) => void saveItem(event)}><div className="menu-modal-heading"><div><h2>{itemEditor === "new" ? "Add menu item" : "Edit menu item"}</h2><p>Set the details guests see when browsing your menu.</p></div><button type="button" aria-label="Close" onClick={() => setItemEditor(null)}><X size={18}/></button></div><div className="menu-form-grid"><label>Item name<input name="name" required maxLength={160} value={itemForm.name} onChange={(e) => setItemForm((s) => ({...s,name:e.target.value}))}/></label><label>Price ({overview.currencyCode})<input name="price" type="number" min="0" step="0.01" required value={itemForm.price} onChange={(e) => setItemForm((s) => ({...s,price:e.target.value}))}/></label></div><label>Description<textarea name="description" maxLength={1000} rows={3} value={itemForm.description} onChange={(e) => setItemForm((s) => ({...s,description:e.target.value}))}/></label><div className="menu-form-grid"><label>Category<select name="categoryId" value={itemForm.categoryId} onChange={(e) => setItemForm((s) => ({...s,categoryId:e.target.value}))}><option value="">Uncategorized</option>{activeCategories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><label>Food type<select name="foodType" value={itemForm.foodType} onChange={(e) => setItemForm((s) => ({...s,foodType:e.target.value}))}><option value="VEGETARIAN">Vegetarian</option><option value="NON_VEGETARIAN">Non-vegetarian</option></select></label><label>Availability<select name="availability" value={itemForm.availability} onChange={(e) => setItemForm((s) => ({...s,availability:e.target.value}))}><option value="AVAILABLE">Available</option><option value="SOLD_OUT">Sold out</option></select></label></div><div className="dietary-options"><span>Dietary labels</span>{["VEGAN","GLUTEN_FREE","DAIRY_FREE","NUT_FREE","HALAL","JAIN"].map((label) => <label key={label}><input type="checkbox" name="dietaryLabels" value={label} checked={itemForm.dietaryLabels.includes(label)} onChange={(e) => setItemForm((s) => ({...s,dietaryLabels:e.target.checked ? [...s.dietaryLabels,label] : s.dietaryLabels.filter((item) => item !== label)}))}/>{label.replaceAll("_"," ")}</label>)}</div><label>Item image <span className="field-optional">JPEG, PNG or WebP · max 5 MB</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void uploadImage(e.target.files?.[0])}/><input type="hidden" name="imagePath" value={itemForm.imagePath}/></label>
      <div className="nested-editor"><div className="nested-heading"><b>Variants</b><button type="button" onClick={() => setItemForm((s) => ({...s,variants:[...s.variants,{name:"",price:""}]}))}><Plus size={14}/> Add variant</button></div>{itemForm.variants.map((variant,index) => <div className="nested-row" key={variant.id ?? index}><input aria-label="Variant name" placeholder="e.g. Large" value={variant.name} onChange={(e) => setItemForm((s) => ({...s,variants:s.variants.map((v,i) => i===index ? {...v,name:e.target.value} : v)}))}/><input aria-label="Variant price" type="number" min="0" step="0.01" placeholder="Price" value={variant.price} onChange={(e) => setItemForm((s) => ({...s,variants:s.variants.map((v,i) => i===index ? {...v,price:e.target.value} : v)}))}/><button type="button" aria-label="Remove variant" onClick={() => setItemForm((s) => ({...s,variants:s.variants.filter((_,i) => i!==index)}))}><X size={15}/></button></div>)}</div>
      <div className="nested-editor"><div className="nested-heading"><b>Add-on groups</b><button type="button" onClick={() => setItemForm((s) => ({...s,modifierGroups:[...s.modifierGroups,{name:"",selectionMode:"MULTIPLE",isRequired:false,minSelections:0,maxSelections:null,options:[{name:"",priceDelta:"0"}]}]}))}><Plus size={14}/> Add group</button></div>{itemForm.modifierGroups.map((group,index) => <div className="modifier-edit-card" key={group.id ?? index}><div className="nested-row"><input aria-label="Group name" placeholder="e.g. Choose a side" value={group.name} onChange={(e) => setItemForm((s) => ({...s,modifierGroups:s.modifierGroups.map((g,i)=>i===index?{...g,name:e.target.value}:g)}))}/><select aria-label="Selection mode" value={group.selectionMode} onChange={(e) => setItemForm((s) => ({...s,modifierGroups:s.modifierGroups.map((g,i)=>i===index?{...g,selectionMode:e.target.value as Modifier["selectionMode"]}:g)}))}><option value="SINGLE">Choose one</option><option value="MULTIPLE">Choose multiple</option></select><button type="button" aria-label="Remove group" onClick={() => setItemForm((s) => ({...s,modifierGroups:s.modifierGroups.filter((_,i)=>i!==index)}))}><X size={15}/></button></div><label className="required-checkbox"><input type="checkbox" checked={group.isRequired} onChange={(e) => setItemForm((s) => ({...s,modifierGroups:s.modifierGroups.map((g,i)=>i===index?{...g,isRequired:e.target.checked,minSelections:e.target.checked?1:0}:g)}))}/> Required</label>{group.options.map((option,optionIndex) => <div className="nested-row option-row" key={option.id ?? optionIndex}><input aria-label="Add-on option" placeholder="Option name" value={option.name} onChange={(e) => setItemForm((s) => ({...s,modifierGroups:s.modifierGroups.map((g,i)=>i===index?{...g,options:g.options.map((o,j)=>j===optionIndex?{...o,name:e.target.value}:o)}:g)}))}/><input aria-label="Additional price" type="number" min="0" step="0.01" placeholder="Extra price" value={option.priceDelta} onChange={(e) => setItemForm((s) => ({...s,modifierGroups:s.modifierGroups.map((g,i)=>i===index?{...g,options:g.options.map((o,j)=>j===optionIndex?{...o,priceDelta:e.target.value}:o)}:g)}))}/><button type="button" aria-label="Remove option" onClick={() => setItemForm((s) => ({...s,modifierGroups:s.modifierGroups.map((g,i)=>i===index?{...g,options:g.options.filter((_,j)=>j!==optionIndex)}:g)}))}><X size={15}/></button></div>)}<button className="add-option" type="button" onClick={() => setItemForm((s) => ({...s,modifierGroups:s.modifierGroups.map((g,i)=>i===index?{...g,options:[...g.options,{name:"",priceDelta:"0"}]}:g)}))}><Plus size={13}/> Add option</button></div>)}</div>
      <div className="modal-actions"><button className="menu-secondary" type="button" onClick={() => setItemEditor(null)}>Cancel</button><button className="menu-primary" disabled={busy}>{busy ? "Saving…" : "Save item"}</button></div></form></div>}
  </section>;
}
