import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Leaf, Utensils } from "lucide-react";
import { DashboardShell } from "@/components/dashboard-shell";
import { getMenuPreview } from "@/lib/server/menu-repository";
import { getMenuImageUrl } from "@/lib/server/menu-storage";
import { requireCurrentRestaurantScope, requireDashboardAccess } from "@/lib/server/restaurant-scope";

export const dynamic = "force-dynamic";

export default async function MenuPreviewPage() {
  const [{ session, membership }, scope] = await Promise.all([requireDashboardAccess(), requireCurrentRestaurantScope()]);
  const menu = await getMenuPreview(scope);
  const categories = await Promise.all(menu.categories.map(async (category) => ({
    ...category,
    items: await Promise.all(category.items.map(async (item) => {
      let imageUrl: string | null = null;
      try { imageUrl = await getMenuImageUrl(scope, item.imagePath); } catch { /* Storage is optional until configured. */ }
      return { ...item, imageUrl };
    })),
  })));
  const userName = session.user.name || session.user.email;
  return <DashboardShell userName={userName} restaurantName={membership.restaurant.name} role={membership.role}>
    <div className="menu-preview-page">
      <Link href="/menu" className="preview-back"><ArrowLeft size={16}/> Back to menu management</Link>
      <div className="preview-header">
        <div className="menu-eyebrow"><Utensils size={14}/> CUSTOMER PREVIEW</div>
        <h1>{menu.name}</h1>
        <p>Review your items and choices before sharing the menu.</p>
        <span className={`preview-status ${menu.menuStatus.toLowerCase()}`}>{menu.menuStatus === "PUBLISHED" ? "Published" : "Draft preview"}</span>
      </div>
      {categories.length ? categories.map((category) => <section className="preview-category" key={category.id}>
        <h2>{category.name}</h2>
        {category.description && <p>{category.description}</p>}
        <div className="preview-items">{category.items.map((item) => <article key={item.id} className={item.availability === "SOLD_OUT" ? "unavailable" : ""}>
          {item.imageUrl && <Image src={item.imageUrl} alt="" width={57} height={57} unoptimized/>}
          <div>
            <div className="preview-item-title"><b>{item.name}</b>{item.foodType === "VEGETARIAN" && <Leaf size={14}/>}<strong>{new Intl.NumberFormat("en-IN", { style: "currency", currency: menu.currencyCode, maximumFractionDigits: 2 }).format(item.priceMinor / 100)}</strong></div>
            {item.description && <p>{item.description}</p>}
            <div className="preview-labels">{item.dietaryLabels.map((label) => <span key={label}>{label.replaceAll("_", " ")}</span>)}{item.availability === "SOLD_OUT" && <span>Sold out</span>}</div>
            {item.variants.length > 0 && <div className="preview-choices"><b>Options</b>{item.variants.map((variant) => <span key={variant.id}>{variant.name} · {new Intl.NumberFormat("en-IN", { style: "currency", currency: menu.currencyCode }).format(variant.priceMinor / 100)}</span>)}</div>}
            {item.modifierGroups.map((group) => <div className="preview-choices" key={group.id}><b>{group.name}{group.isRequired ? " · Required" : ""}{group.selectionMode === "SINGLE" ? " · Choose one" : " · Choose multiple"}</b><span>{group.options.map((option) => `${option.name}${option.priceDeltaMinor ? ` (+${new Intl.NumberFormat("en-IN", { style: "currency", currency: menu.currencyCode }).format(option.priceDeltaMinor / 100)})` : ""}`).join(" · ")}</span></div>)}
          </div>
        </article>)}</div>
      </section>) : <div className="menu-empty"><Utensils size={24}/><b>Your menu is empty</b><span>Add an active category and item to preview this menu.</span></div>}
    </div>
  </DashboardShell>;
}
