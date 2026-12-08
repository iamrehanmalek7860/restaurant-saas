/** Frontend-only sample data. Replace this module with tenant-scoped API data before production use. */
export const sales = [
  { day: "Mon", value: 3200 }, { day: "Tue", value: 4100 }, { day: "Wed", value: 3600 },
  { day: "Thu", value: 5200 }, { day: "Fri", value: 4700 }, { day: "Sat", value: 6800 }, { day: "Sun", value: 5900 },
];

export const orders = [
  { id: "#ORD-2841", customer: "Sophia Chen", items: "2 items", type: "Dine in", total: "$48.50", status: "Preparing", initials: "SC", color: "lavender" },
  { id: "#ORD-2840", customer: "Marcus Johnson", items: "4 items", type: "Takeaway", total: "$72.00", status: "Ready", initials: "MJ", color: "peach" },
  { id: "#ORD-2839", customer: "Isabella Rodriguez", items: "1 item", type: "Delivery", total: "$18.75", status: "Completed", initials: "IR", color: "mint" },
  { id: "#ORD-2838", customer: "Noah Williams", items: "3 items", type: "Dine in", total: "$56.25", status: "Preparing", initials: "NW", color: "blue" },
];

export const lowStock = [
  { name: "Avocados", category: "Produce", remaining: 4, unit: "pcs", level: 18 },
  { name: "Oat milk", category: "Dairy & alternatives", remaining: 2, unit: "cartons", level: 12 },
  { name: "Arabica beans", category: "Beverages", remaining: 1.5, unit: "kg", level: 24 },
];
