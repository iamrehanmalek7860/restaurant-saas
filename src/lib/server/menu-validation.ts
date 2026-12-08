export const dietaryLabelOptions = ["VEGAN", "GLUTEN_FREE", "DAIRY_FREE", "NUT_FREE", "HALAL", "JAIN"] as const;
export type DietaryLabel = (typeof dietaryLabelOptions)[number];
export type MenuFoodType = "VEGETARIAN" | "NON_VEGETARIAN";
export type MenuAvailability = "AVAILABLE" | "SOLD_OUT";
export type ModifierMode = "SINGLE" | "MULTIPLE";

export class MenuInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MenuInputError";
  }
}

export type CategoryInput = { name: string; description: string | null };
export type VariantInput = { id?: string; name: string; priceMinor: number; sortOrder: number };
export type ModifierOptionInput = { id?: string; name: string; priceDeltaMinor: number; sortOrder: number };
export type ModifierGroupInput = {
  id?: string;
  name: string;
  selectionMode: ModifierMode;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number | null;
  sortOrder: number;
  options: ModifierOptionInput[];
};
export type MenuItemInput = {
  categoryId: string | null;
  name: string;
  description: string | null;
  priceMinor: number;
  imagePath: string | null;
  foodType: MenuFoodType;
  dietaryLabels: DietaryLabel[];
  availability: MenuAvailability;
  variants: VariantInput[];
  modifierGroups: ModifierGroupInput[];
};

type UnknownRecord = Record<string, unknown>;

function record(value: unknown, label: string): UnknownRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new MenuInputError(`${label} must be an object.`);
  }
  return value as UnknownRecord;
}

function text(value: unknown, label: string, maxLength: number, optional = false): string | null {
  if (value === undefined || value === null) {
    if (optional) return null;
    throw new MenuInputError(`${label} is required.`);
  }
  if (typeof value !== "string") throw new MenuInputError(`${label} must be text.`);
  const clean = value.trim();
  if (!clean && optional) return null;
  if (!clean || clean.length > maxLength) throw new MenuInputError(`${label} must contain 1 to ${maxLength} characters.`);
  return clean;
}

function integer(value: unknown, label: string, min: number, max: number, fallback?: number): number {
  if (value === undefined && fallback !== undefined) return fallback;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new MenuInputError(`${label} must be an integer from ${min} to ${max}.`);
  }
  return value;
}

function boolean(value: unknown, label: string, fallback = false): boolean {
  if (value === undefined) return fallback;
  if (typeof value !== "boolean") throw new MenuInputError(`${label} must be true or false.`);
  return value;
}

function uuid(value: unknown, label: string, optional = false): string | undefined {
  if (value === undefined && optional) return undefined;
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new MenuInputError(`${label} is invalid.`);
  }
  return value;
}

export function parseMenuUuid(value: string, label: string): string {
  return uuid(value, label) as string;
}

/** Parses a decimal price as text so persisted money never passes through floating-point arithmetic. */
export function parseMinorUnits(value: unknown, label = "Price"): number {
  if (typeof value !== "string" || !/^\d{1,9}(?:\.\d{1,2})?$/.test(value.trim())) {
    throw new MenuInputError(`${label} must be a non-negative amount with at most two decimal places.`);
  }
  const [whole, fraction = ""] = value.trim().split(".");
  const minor = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  if (!Number.isSafeInteger(minor) || minor > 2_147_483_647) {
    throw new MenuInputError(`${label} is too large.`);
  }
  return minor;
}

export function parseCategoryInput(value: unknown): CategoryInput {
  const body = record(value, "Category");
  return {
    name: text(body.name, "Category name", 100) as string,
    description: text(body.description, "Description", 500, true),
  };
}

export function parseCategoryOrder(value: unknown): string[] {
  const body = record(value, "Category order");
  if (!Array.isArray(body.categoryIds) || body.categoryIds.length === 0 || body.categoryIds.length > 100) {
    throw new MenuInputError("Select between 1 and 100 categories to reorder.");
  }
  const ids = body.categoryIds.map((id, index) => uuid(id, `Category ${index + 1}`) as string);
  if (new Set(ids).size !== ids.length) throw new MenuInputError("Category order contains duplicates.");
  return ids;
}

function parseVariant(value: unknown, index: number): VariantInput {
  const entry = record(value, `Variant ${index + 1}`);
  const id = uuid(entry.id, `Variant ${index + 1} ID`, true);
  return {
    ...(id ? { id } : {}),
    name: text(entry.name, `Variant ${index + 1} name`, 100) as string,
    priceMinor: parseMinorUnits(entry.price, `Variant ${index + 1} price`),
    sortOrder: integer(entry.sortOrder, `Variant ${index + 1} order`, 0, 10_000, index),
  };
}

function parseModifierOption(value: unknown, index: number): ModifierOptionInput {
  const entry = record(value, `Modifier option ${index + 1}`);
  const id = uuid(entry.id, `Modifier option ${index + 1} ID`, true);
  return {
    ...(id ? { id } : {}),
    name: text(entry.name, `Modifier option ${index + 1} name`, 100) as string,
    priceDeltaMinor: parseMinorUnits(entry.priceDelta, `Modifier option ${index + 1} additional price`),
    sortOrder: integer(entry.sortOrder, `Modifier option ${index + 1} order`, 0, 10_000, index),
  };
}

function parseModifierGroup(value: unknown, index: number): ModifierGroupInput {
  const entry = record(value, `Modifier group ${index + 1}`);
  const id = uuid(entry.id, `Modifier group ${index + 1} ID`, true);
  const selectionMode = entry.selectionMode === undefined ? "MULTIPLE" : entry.selectionMode;
  if (selectionMode !== "SINGLE" && selectionMode !== "MULTIPLE") {
    throw new MenuInputError(`Modifier group ${index + 1} selection mode is invalid.`);
  }
  if (!Array.isArray(entry.options) || entry.options.length < 1 || entry.options.length > 30) {
    throw new MenuInputError(`Modifier group ${index + 1} must have 1 to 30 options.`);
  }
  const options = entry.options.map(parseModifierOption);
  const minSelections = integer(entry.minSelections, `Modifier group ${index + 1} minimum`, 0, 30, 0);
  const maxSelections = entry.maxSelections === undefined || entry.maxSelections === null
    ? null
    : integer(entry.maxSelections, `Modifier group ${index + 1} maximum`, 1, 30);
  const isRequired = boolean(entry.isRequired, `Modifier group ${index + 1} required`);
  const min = isRequired ? Math.max(1, minSelections) : minSelections;
  if (maxSelections !== null && (maxSelections < min || maxSelections > options.length)) {
    throw new MenuInputError(`Modifier group ${index + 1} maximum must be between its minimum and option count.`);
  }
  if (selectionMode === "SINGLE" && (maxSelections ?? 1) > 1) {
    throw new MenuInputError(`Modifier group ${index + 1} in single-select mode can allow at most one option.`);
  }
  if (new Set(options.map((option) => option.name.toLocaleLowerCase())).size !== options.length) {
    throw new MenuInputError(`Modifier group ${index + 1} has duplicate option names.`);
  }
  return {
    ...(id ? { id } : {}),
    name: text(entry.name, `Modifier group ${index + 1} name`, 100) as string,
    selectionMode,
    isRequired,
    minSelections: min,
    maxSelections,
    sortOrder: integer(entry.sortOrder, `Modifier group ${index + 1} order`, 0, 10_000, index),
    options,
  };
}

export function parseMenuItemInput(value: unknown): MenuItemInput {
  const body = record(value, "Menu item");
  const categoryId = body.categoryId === undefined || body.categoryId === null || body.categoryId === ""
    ? null
    : uuid(body.categoryId, "Category ID") as string;
  const foodType = body.foodType === undefined ? "VEGETARIAN" : body.foodType;
  if (foodType !== "VEGETARIAN" && foodType !== "NON_VEGETARIAN") throw new MenuInputError("Food type is invalid.");
  const availability = body.availability === undefined ? "AVAILABLE" : body.availability;
  if (availability !== "AVAILABLE" && availability !== "SOLD_OUT") throw new MenuInputError("Availability is invalid.");
  const dietaryLabels = body.dietaryLabels === undefined ? [] : body.dietaryLabels;
  if (!Array.isArray(dietaryLabels) || dietaryLabels.length > dietaryLabelOptions.length || dietaryLabels.some((label) => !dietaryLabelOptions.includes(label as DietaryLabel))) {
    throw new MenuInputError("One or more dietary labels are invalid.");
  }
  const variants = body.variants === undefined ? [] : body.variants;
  const modifierGroups = body.modifierGroups === undefined ? [] : body.modifierGroups;
  if (!Array.isArray(variants) || variants.length > 20) throw new MenuInputError("An item can have at most 20 variants.");
  if (!Array.isArray(modifierGroups) || modifierGroups.length > 20) throw new MenuInputError("An item can have at most 20 modifier groups.");
  const parsedVariants = variants.map(parseVariant);
  const parsedGroups = modifierGroups.map(parseModifierGroup);
  if (new Set(parsedVariants.map((variant) => variant.name.toLocaleLowerCase())).size !== parsedVariants.length) {
    throw new MenuInputError("Variant names must be unique for this item.");
  }
  if (new Set(parsedGroups.map((group) => group.name.toLocaleLowerCase())).size !== parsedGroups.length) {
    throw new MenuInputError("Modifier group names must be unique for this item.");
  }
  return {
    categoryId,
    name: text(body.name, "Item name", 160) as string,
    description: text(body.description, "Description", 1000, true),
    priceMinor: parseMinorUnits(body.price, "Item price"),
    imagePath: text(body.imagePath, "Image path", 500, true),
    foodType,
    dietaryLabels: [...new Set(dietaryLabels as DietaryLabel[])],
    availability,
    variants: parsedVariants,
    modifierGroups: parsedGroups,
  };
}

export function validateTenantImagePath(imagePath: string | null, restaurantId: string): void {
  if (imagePath === null) return;
  if (!imagePath.startsWith(`${restaurantId}/`) || imagePath.includes("..") || imagePath.includes("\\") || imagePath.startsWith("/")) {
    throw new MenuInputError("The image must belong to this restaurant.");
  }
}
