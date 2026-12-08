import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { getPrismaClient } from "@/lib/server/prisma";
import type { RestaurantScope } from "@/lib/server/restaurant-scope";
import type { CategoryInput, MenuItemInput } from "@/lib/server/menu-validation";
import { buildMenuItemsWhere, type MenuItemFilters } from "@/lib/menu-query";

export class MenuResourceNotFoundError extends Error {
  constructor(message = "Menu resource not found.") {
    super(message);
    this.name = "MenuResourceNotFoundError";
  }
}

export class MenuConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MenuConflictError";
  }
}

export class MenuPublishBlockedError extends Error {
  constructor() {
    super("Add at least one active category and one active item before publishing.");
    this.name = "MenuPublishBlockedError";
  }
}

async function markDraft(tx: Prisma.TransactionClient, restaurantId: string) {
  await tx.restaurant.update({ where: { id: restaurantId }, data: { menuStatus: "DRAFT" } });
}

export async function getMenuOverview(scope: RestaurantScope) {
  const prisma = getPrismaClient();
  const [restaurant, categoryCount, activeItemCount, availableItemCount, soldOutItemCount] = await Promise.all([
    prisma.restaurant.findUnique({
      where: { id: scope.restaurantId },
      select: { menuStatus: true, menuPublishedAt: true, settings: { select: { currencyCode: true } } },
    }),
    prisma.menuCategory.count({ where: { restaurantId: scope.restaurantId, isActive: true } }),
    prisma.menuItem.count({ where: { restaurantId: scope.restaurantId, isActive: true } }),
    prisma.menuItem.count({ where: { restaurantId: scope.restaurantId, isActive: true, availability: "AVAILABLE" } }),
    prisma.menuItem.count({ where: { restaurantId: scope.restaurantId, isActive: true, availability: "SOLD_OUT" } }),
  ]);
  if (!restaurant) throw new MenuResourceNotFoundError("Restaurant not found.");
  return {
    categoryCount,
    activeItemCount,
    availableItemCount,
    soldOutItemCount,
    menuStatus: restaurant.menuStatus,
    menuPublishedAt: restaurant.menuPublishedAt?.toISOString() ?? null,
    currencyCode: restaurant.settings?.currencyCode.trim() || "INR",
  };
}

export async function listMenuCategories(scope: RestaurantScope) {
  return getPrismaClient().menuCategory.findMany({
    where: { restaurantId: scope.restaurantId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      description: true,
      sortOrder: true,
      isActive: true,
      _count: { select: { items: { where: { isActive: true } } } },
    },
  });
}

export async function createMenuCategory(scope: RestaurantScope, input: CategoryInput) {
  return getPrismaClient().$transaction(async (tx) => {
    const last = await tx.menuCategory.aggregate({ where: { restaurantId: scope.restaurantId }, _max: { sortOrder: true } });
    const category = await tx.menuCategory.create({
      data: {
        restaurantId: scope.restaurantId,
        name: input.name,
        description: input.description,
        sortOrder: (last._max.sortOrder ?? -1) + 1,
      },
      select: { id: true, name: true, description: true, sortOrder: true, isActive: true },
    });
    await markDraft(tx, scope.restaurantId);
    return category;
  });
}

export async function updateMenuCategory(scope: RestaurantScope, categoryId: string, input: CategoryInput) {
  return getPrismaClient().$transaction(async (tx) => {
    const category = await tx.menuCategory.findUnique({
      where: { restaurantId_id: { restaurantId: scope.restaurantId, id: categoryId } },
      select: { id: true },
    });
    if (!category) throw new MenuResourceNotFoundError("Category not found.");
    const updated = await tx.menuCategory.update({
      where: { restaurantId_id: { restaurantId: scope.restaurantId, id: categoryId } },
      data: input,
      select: { id: true, name: true, description: true, sortOrder: true, isActive: true },
    });
    await markDraft(tx, scope.restaurantId);
    return updated;
  });
}

export async function archiveMenuCategory(scope: RestaurantScope, categoryId: string) {
  return getPrismaClient().$transaction(async (tx) => {
    const category = await tx.menuCategory.findUnique({
      where: { restaurantId_id: { restaurantId: scope.restaurantId, id: categoryId } },
      select: { id: true },
    });
    if (!category) throw new MenuResourceNotFoundError("Category not found.");
    const activeItems = await tx.menuItem.count({ where: { restaurantId: scope.restaurantId, categoryId, isActive: true } });
    if (activeItems > 0) throw new MenuConflictError("Move or archive this category’s active items before archiving the category.");
    const archived = await tx.menuCategory.update({
      where: { restaurantId_id: { restaurantId: scope.restaurantId, id: categoryId } },
      data: { isActive: false },
      select: { id: true, isActive: true },
    });
    await markDraft(tx, scope.restaurantId);
    return archived;
  });
}

export async function reorderMenuCategories(scope: RestaurantScope, categoryIds: string[]) {
  return getPrismaClient().$transaction(async (tx) => {
    const current = await tx.menuCategory.findMany({
      where: { restaurantId: scope.restaurantId, isActive: true },
      select: { id: true },
    });
    if (current.length !== categoryIds.length || !current.every(({ id }) => categoryIds.includes(id))) {
      throw new MenuConflictError("Refresh the category list before reordering it.");
    }
    for (const [sortOrder, id] of categoryIds.entries()) {
      await tx.menuCategory.update({
        where: { restaurantId_id: { restaurantId: scope.restaurantId, id } },
        data: { sortOrder },
      });
    }
    await markDraft(tx, scope.restaurantId);
    return { updated: categoryIds.length };
  });
}

export async function listMenuItems(scope: RestaurantScope, filters: MenuItemFilters) {
  const where = buildMenuItemsWhere(scope.restaurantId, filters);
  const [items, total] = await Promise.all([
    getPrismaClient().menuItem.findMany({
      where,
      orderBy: [{ name: "asc" }, { id: "asc" }],
      skip: (filters.page - 1) * filters.pageSize,
      take: filters.pageSize,
      select: {
        id: true,
        categoryId: true,
        name: true,
        description: true,
        priceMinor: true,
        imagePath: true,
        foodType: true,
        dietaryLabels: true,
        availability: true,
        isActive: true,
        updatedAt: true,
        category: { select: { name: true, isActive: true } },
        variants: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, priceMinor: true, sortOrder: true, isActive: true } },
        modifierGroups: {
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: {
            id: true, name: true, selectionMode: true, isRequired: true, minSelections: true, maxSelections: true, sortOrder: true, isActive: true,
            options: { orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, priceDeltaMinor: true, sortOrder: true, isActive: true } },
          },
        },
      },
    }),
    getPrismaClient().menuItem.count({ where }),
  ]);
  return { items, total, page: filters.page, pageSize: filters.pageSize, pageCount: Math.max(1, Math.ceil(total / filters.pageSize)) };
}

async function assertCategory(scope: RestaurantScope, categoryId: string | null, tx: Prisma.TransactionClient) {
  if (!categoryId) return;
  const category = await tx.menuCategory.findUnique({
    where: { restaurantId_id: { restaurantId: scope.restaurantId, id: categoryId } },
    select: { isActive: true },
  });
  if (!category?.isActive) throw new MenuResourceNotFoundError("Category not found for this restaurant.");
}

async function createVariants(tx: Prisma.TransactionClient, scope: RestaurantScope, menuItemId: string, input: MenuItemInput) {
  for (const variant of input.variants) {
    await tx.menuItemVariant.create({ data: { ...variant, restaurantId: scope.restaurantId, menuItemId } });
  }
  for (const group of input.modifierGroups) {
    const { options, ...groupData } = group;
    const created = await tx.menuModifierGroup.create({ data: { ...groupData, restaurantId: scope.restaurantId, menuItemId } });
    for (const option of options) {
      await tx.menuModifierOption.create({ data: { ...option, restaurantId: scope.restaurantId, modifierGroupId: created.id } });
    }
  }
}

async function syncVariants(tx: Prisma.TransactionClient, scope: RestaurantScope, menuItemId: string, input: MenuItemInput) {
  const current = await tx.menuItemVariant.findMany({ where: { restaurantId: scope.restaurantId, menuItemId }, select: { id: true } });
  const currentIds = new Set(current.map(({ id }) => id));
  for (const variant of input.variants) {
    if (variant.id && !currentIds.has(variant.id)) throw new MenuResourceNotFoundError("Variant not found for this item.");
  }
  const retainedIds = input.variants.flatMap(({ id }) => id ? [id] : []);
  await tx.menuItemVariant.updateMany({
    where: { restaurantId: scope.restaurantId, menuItemId, ...(retainedIds.length ? { id: { notIn: retainedIds } } : {}) },
    data: { isActive: false },
  });
  for (const variant of input.variants) {
    const { id, ...data } = variant;
    if (id) {
      await tx.menuItemVariant.update({ where: { restaurantId_id: { restaurantId: scope.restaurantId, id } }, data: { ...data, isActive: true } });
    } else {
      const archived = await tx.menuItemVariant.findUnique({ where: { restaurantId_menuItemId_name: { restaurantId: scope.restaurantId, menuItemId, name: data.name } }, select: { id: true } });
      if (archived) await tx.menuItemVariant.update({ where: { restaurantId_id: { restaurantId: scope.restaurantId, id: archived.id } }, data: { ...data, isActive: true } });
      else await tx.menuItemVariant.create({ data: { ...data, restaurantId: scope.restaurantId, menuItemId } });
    }
  }

  const groups = await tx.menuModifierGroup.findMany({
    where: { restaurantId: scope.restaurantId, menuItemId },
    select: { id: true },
  });
  const groupIds = new Set(groups.map(({ id }) => id));
  for (const group of input.modifierGroups) {
    if (group.id && !groupIds.has(group.id)) throw new MenuResourceNotFoundError("Modifier group not found for this item.");
  }
  const retainedGroupIds = input.modifierGroups.flatMap(({ id }) => id ? [id] : []);
  const removedGroupIds = groups.map(({ id }) => id).filter((id) => !retainedGroupIds.includes(id));
  if (removedGroupIds.length) {
    await tx.menuModifierOption.updateMany({ where: { restaurantId: scope.restaurantId, modifierGroupId: { in: removedGroupIds } }, data: { isActive: false } });
    await tx.menuModifierGroup.updateMany({ where: { restaurantId: scope.restaurantId, id: { in: removedGroupIds } }, data: { isActive: false } });
  }

  for (const groupInput of input.modifierGroups) {
    const { id, options, ...groupData } = groupInput;
    const archivedGroup = !id ? await tx.menuModifierGroup.findUnique({ where: { restaurantId_menuItemId_name: { restaurantId: scope.restaurantId, menuItemId, name: groupData.name } }, select: { id: true } }) : null;
    const groupId = id ?? archivedGroup?.id;
    const group = groupId
      ? await tx.menuModifierGroup.update({ where: { restaurantId_id: { restaurantId: scope.restaurantId, id: groupId } }, data: { ...groupData, isActive: true } })
      : await tx.menuModifierGroup.create({ data: { ...groupData, restaurantId: scope.restaurantId, menuItemId } });
    const existingOptions = await tx.menuModifierOption.findMany({
      where: { restaurantId: scope.restaurantId, modifierGroupId: group.id },
      select: { id: true },
    });
    const optionIds = new Set(existingOptions.map(({ id: optionId }) => optionId));
    for (const option of options) {
      if (option.id && !optionIds.has(option.id)) throw new MenuResourceNotFoundError("Modifier option not found for this group.");
    }
    const retainedOptionIds = options.flatMap(({ id: optionId }) => optionId ? [optionId] : []);
    await tx.menuModifierOption.updateMany({
      where: { restaurantId: scope.restaurantId, modifierGroupId: group.id, ...(retainedOptionIds.length ? { id: { notIn: retainedOptionIds } } : {}) },
      data: { isActive: false },
    });
    for (const option of options) {
      const { id: optionId, ...optionData } = option;
      if (optionId) {
        await tx.menuModifierOption.update({ where: { restaurantId_id: { restaurantId: scope.restaurantId, id: optionId } }, data: { ...optionData, isActive: true } });
      } else {
        const archived = await tx.menuModifierOption.findUnique({ where: { restaurantId_modifierGroupId_name: { restaurantId: scope.restaurantId, modifierGroupId: group.id, name: optionData.name } }, select: { id: true } });
        if (archived) await tx.menuModifierOption.update({ where: { restaurantId_id: { restaurantId: scope.restaurantId, id: archived.id } }, data: { ...optionData, isActive: true } });
        else await tx.menuModifierOption.create({ data: { ...optionData, restaurantId: scope.restaurantId, modifierGroupId: group.id } });
      }
    }
  }
}

function itemFields(input: MenuItemInput) {
  return {
    categoryId: input.categoryId,
    name: input.name,
    description: input.description,
    priceMinor: input.priceMinor,
    imagePath: input.imagePath,
    foodType: input.foodType,
    dietaryLabels: input.dietaryLabels,
    availability: input.availability,
  };
}

export async function createMenuItem(scope: RestaurantScope, input: MenuItemInput) {
  return getPrismaClient().$transaction(async (tx) => {
    await assertCategory(scope, input.categoryId, tx);
    const item = await tx.menuItem.create({ data: { ...itemFields(input), restaurantId: scope.restaurantId } });
    await createVariants(tx, scope, item.id, input);
    await markDraft(tx, scope.restaurantId);
    return item;
  });
}

export async function updateMenuItem(scope: RestaurantScope, itemId: string, input: MenuItemInput) {
  return getPrismaClient().$transaction(async (tx) => {
    const existing = await tx.menuItem.findUnique({ where: { restaurantId_id: { restaurantId: scope.restaurantId, id: itemId } }, select: { id: true } });
    if (!existing) throw new MenuResourceNotFoundError("Menu item not found.");
    await assertCategory(scope, input.categoryId, tx);
    const item = await tx.menuItem.update({ where: { restaurantId_id: { restaurantId: scope.restaurantId, id: itemId } }, data: itemFields(input) });
    await syncVariants(tx, scope, itemId, input);
    await markDraft(tx, scope.restaurantId);
    return item;
  });
}

export async function archiveMenuItem(scope: RestaurantScope, itemId: string) {
  return getPrismaClient().$transaction(async (tx) => {
    const item = await tx.menuItem.updateMany({ where: { restaurantId: scope.restaurantId, id: itemId, isActive: true }, data: { isActive: false } });
    if (item.count === 0) throw new MenuResourceNotFoundError("Menu item not found.");
    await tx.menuItemVariant.updateMany({ where: { restaurantId: scope.restaurantId, menuItemId: itemId }, data: { isActive: false } });
    await tx.menuModifierGroup.updateMany({ where: { restaurantId: scope.restaurantId, menuItemId: itemId }, data: { isActive: false } });
    await tx.menuModifierOption.updateMany({ where: { restaurantId: scope.restaurantId, modifierGroup: { menuItemId: itemId } }, data: { isActive: false } });
    await markDraft(tx, scope.restaurantId);
    return { id: itemId, isActive: false };
  });
}

export async function getMenuPreview(scope: RestaurantScope) {
  const [restaurant, categories, uncategorized] = await Promise.all([
    getPrismaClient().restaurant.findUnique({ where: { id: scope.restaurantId }, select: { name: true, menuStatus: true, menuPublishedAt: true, settings: { select: { currencyCode: true } } } }),
    getPrismaClient().menuCategory.findMany({
      where: { restaurantId: scope.restaurantId, isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        description: true,
        items: {
          where: { restaurantId: scope.restaurantId, isActive: true },
          orderBy: [{ name: "asc" }, { id: "asc" }],
          select: {
            id: true, name: true, description: true, priceMinor: true, imagePath: true, foodType: true, dietaryLabels: true, availability: true,
            variants: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, priceMinor: true } },
            modifierGroups: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, selectionMode: true, isRequired: true, minSelections: true, maxSelections: true, options: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, priceDeltaMinor: true } } } },
          },
        },
      },
    }),
    getPrismaClient().menuItem.findMany({
      where: { restaurantId: scope.restaurantId, categoryId: null, isActive: true }, orderBy: [{ name: "asc" }, { id: "asc" }],
      select: {
        id: true, name: true, description: true, priceMinor: true, imagePath: true, foodType: true, dietaryLabels: true, availability: true,
        variants: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, priceMinor: true } },
        modifierGroups: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, selectionMode: true, isRequired: true, minSelections: true, maxSelections: true, options: { where: { isActive: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true, priceDeltaMinor: true } } } },
      },
    }),
  ]);
  if (!restaurant) throw new MenuResourceNotFoundError("Restaurant not found.");
  return {
    ...restaurant,
    currencyCode: restaurant.settings?.currencyCode.trim() || "INR",
    categories: [
      ...categories.map(({ items, ...category }) => ({ ...category, items })),
      ...(uncategorized.length ? [{ id: "uncategorized", name: "Other items", description: null, items: uncategorized }] : []),
    ],
  };
}

export async function setMenuPublication(scope: RestaurantScope, action: "DRAFT" | "PUBLISHED") {
  return getPrismaClient().$transaction(async (tx) => {
    if (action === "PUBLISHED") {
      const [activeCategories, activeItems] = await Promise.all([
        tx.menuCategory.count({ where: { restaurantId: scope.restaurantId, isActive: true } }),
        tx.menuItem.count({ where: { restaurantId: scope.restaurantId, isActive: true, OR: [{ categoryId: null }, { category: { isActive: true } }] } }),
      ]);
      if (activeCategories === 0 || activeItems === 0) throw new MenuPublishBlockedError();
    }
    return tx.restaurant.update({
      where: { id: scope.restaurantId },
      data: action === "PUBLISHED" ? { menuStatus: "PUBLISHED", menuPublishedAt: new Date() } : { menuStatus: "DRAFT" },
      select: { menuStatus: true, menuPublishedAt: true },
    });
  });
}

