-- Additive owner-menu foundation. Existing MenuCategory and MenuItem rows are preserved.
CREATE TYPE "FoodType" AS ENUM ('VEGETARIAN', 'NON_VEGETARIAN');
CREATE TYPE "MenuItemAvailability" AS ENUM ('AVAILABLE', 'SOLD_OUT');
CREATE TYPE "MenuPublicationStatus" AS ENUM ('DRAFT', 'PUBLISHED');
CREATE TYPE "ModifierSelectionMode" AS ENUM ('SINGLE', 'MULTIPLE');

ALTER TABLE "Restaurant"
    ADD COLUMN "menuStatus" "MenuPublicationStatus" NOT NULL DEFAULT 'DRAFT',
    ADD COLUMN "menuPublishedAt" TIMESTAMPTZ(3);

ALTER TABLE "MenuCategory"
    ADD CONSTRAINT "MenuCategory_sortOrder_nonnegative" CHECK ("sortOrder" >= 0);

ALTER TABLE "MenuItem"
    ADD COLUMN "imagePath" VARCHAR(500),
    ADD COLUMN "foodType" "FoodType" NOT NULL DEFAULT 'VEGETARIAN',
    ADD COLUMN "dietaryLabels" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    ADD COLUMN "availability" "MenuItemAvailability" NOT NULL DEFAULT 'AVAILABLE',
    ADD CONSTRAINT "MenuItem_priceMinor_nonnegative" CHECK ("priceMinor" >= 0);

CREATE TABLE "MenuItemVariant" (
    "id" UUID NOT NULL,
    "restaurantId" UUID NOT NULL,
    "menuItemId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "priceMinor" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "MenuItemVariant_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MenuItemVariant_priceMinor_nonnegative" CHECK ("priceMinor" >= 0),
    CONSTRAINT "MenuItemVariant_sortOrder_nonnegative" CHECK ("sortOrder" >= 0)
);

CREATE TABLE "MenuModifierGroup" (
    "id" UUID NOT NULL,
    "restaurantId" UUID NOT NULL,
    "menuItemId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "selectionMode" "ModifierSelectionMode" NOT NULL DEFAULT 'MULTIPLE',
    "isRequired" BOOLEAN NOT NULL DEFAULT false,
    "minSelections" INTEGER NOT NULL DEFAULT 0,
    "maxSelections" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "MenuModifierGroup_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MenuModifierGroup_selection_bounds" CHECK (
      "minSelections" >= 0 AND ("maxSelections" IS NULL OR "maxSelections" >= "minSelections")
      AND (NOT "isRequired" OR "minSelections" >= 1)
      AND ("selectionMode" <> 'SINGLE' OR "maxSelections" IS NULL OR "maxSelections" <= 1)
    ),
    CONSTRAINT "MenuModifierGroup_sortOrder_nonnegative" CHECK ("sortOrder" >= 0)
);

CREATE TABLE "MenuModifierOption" (
    "id" UUID NOT NULL,
    "restaurantId" UUID NOT NULL,
    "modifierGroupId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "priceDeltaMinor" INTEGER NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "MenuModifierOption_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "MenuModifierOption_priceDeltaMinor_nonnegative" CHECK ("priceDeltaMinor" >= 0),
    CONSTRAINT "MenuModifierOption_sortOrder_nonnegative" CHECK ("sortOrder" >= 0)
);

CREATE UNIQUE INDEX "MenuItemVariant_restaurantId_id_key" ON "MenuItemVariant"("restaurantId", "id");
CREATE UNIQUE INDEX "MenuItemVariant_restaurantId_menuItemId_name_key" ON "MenuItemVariant"("restaurantId", "menuItemId", "name");
CREATE INDEX "MenuItemVariant_restaurantId_menuItemId_isActive_sortOrder_idx" ON "MenuItemVariant"("restaurantId", "menuItemId", "isActive", "sortOrder");
CREATE UNIQUE INDEX "MenuModifierGroup_restaurantId_id_key" ON "MenuModifierGroup"("restaurantId", "id");
CREATE UNIQUE INDEX "MenuModifierGroup_restaurantId_menuItemId_name_key" ON "MenuModifierGroup"("restaurantId", "menuItemId", "name");
CREATE INDEX "MenuModifierGroup_restaurantId_menuItemId_isActive_sortOrder_idx" ON "MenuModifierGroup"("restaurantId", "menuItemId", "isActive", "sortOrder");
CREATE UNIQUE INDEX "MenuModifierOption_restaurantId_id_key" ON "MenuModifierOption"("restaurantId", "id");
CREATE UNIQUE INDEX "MenuModifierOption_restaurantId_modifierGroupId_name_key" ON "MenuModifierOption"("restaurantId", "modifierGroupId", "name");
CREATE INDEX "MenuModifierOption_restaurantId_modifierGroupId_isActive_sortOrder_idx" ON "MenuModifierOption"("restaurantId", "modifierGroupId", "isActive", "sortOrder");
CREATE INDEX "MenuItem_restaurantId_availability_isActive_idx" ON "MenuItem"("restaurantId", "availability", "isActive");

ALTER TABLE "MenuItemVariant" ADD CONSTRAINT "MenuItemVariant_restaurantId_fkey"
  FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MenuItemVariant" ADD CONSTRAINT "MenuItemVariant_restaurantId_menuItemId_fkey"
  FOREIGN KEY ("restaurantId", "menuItemId") REFERENCES "MenuItem"("restaurantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MenuModifierGroup" ADD CONSTRAINT "MenuModifierGroup_restaurantId_fkey"
  FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MenuModifierGroup" ADD CONSTRAINT "MenuModifierGroup_restaurantId_menuItemId_fkey"
  FOREIGN KEY ("restaurantId", "menuItemId") REFERENCES "MenuItem"("restaurantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MenuModifierOption" ADD CONSTRAINT "MenuModifierOption_restaurantId_fkey"
  FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MenuModifierOption" ADD CONSTRAINT "MenuModifierOption_restaurantId_modifierGroupId_fkey"
  FOREIGN KEY ("restaurantId", "modifierGroupId") REFERENCES "MenuModifierGroup"("restaurantId", "id") ON DELETE CASCADE ON UPDATE CASCADE;
