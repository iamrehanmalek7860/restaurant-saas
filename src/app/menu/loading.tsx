import { LoaderCircle } from "lucide-react";

export default function MenuLoading() {
  return <main className="menu-page"><div className="menu-loading"><LoaderCircle className="spin" size={22}/>Loading your restaurant menu…</div></main>;
}
