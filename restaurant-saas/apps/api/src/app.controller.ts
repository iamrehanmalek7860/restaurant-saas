import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { DatabaseService } from './database.service.js';
import * as crypto from 'crypto';

function generateId(prefix = 'id') {
  return `${prefix}_${crypto.randomBytes(10).toString('hex')}`;
}

function hashPassword(password: string) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

@Controller()
export class AppController {
  constructor(private readonly db: DatabaseService) {}

  @Get()
  getHealth() {
    return { status: 'ok', service: 'Restaurant SaaS API', timestamp: new Date().toISOString() };
  }

  // Register New Owner Account
  @Post('auth/register')
  async registerOwner(@Body() body: { name: string; email: string; password: string }) {
    if (!body.name || !body.email || !body.password) {
      throw new BadRequestException('Name, email, and password are required');
    }

    const emailNormalized = body.email.trim().toLowerCase();
    const existing = await this.db.query('SELECT * FROM "User" WHERE email = $1', [
      emailNormalized,
    ]);

    if (existing.rows.length > 0) {
      throw new BadRequestException('Account with this email already exists. Please sign in.');
    }

    const userId = generateId('usr');
    const passwordHash = hashPassword(body.password);

    await this.db.query(
      `INSERT INTO "User" (id, email, name, "passwordHash", role, "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, 'OWNER', NOW(), NOW())`,
      [userId, emailNormalized, body.name.trim(), passwordHash],
    );

    return {
      message: 'Account created successfully',
      user: { id: userId, name: body.name.trim(), email: emailNormalized, role: 'OWNER' },
    };
  }

  // Owner Login
  @Post('auth/login')
  async loginOwner(@Body() body: { email: string; password: string }) {
    if (!body.email || !body.password) {
      throw new BadRequestException('Email and password are required');
    }

    const userRes = await this.db.query('SELECT * FROM "User" WHERE email = $1', [
      body.email.trim().toLowerCase(),
    ]);
    if (userRes.rows.length === 0) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const user = userRes.rows[0];
    if (user.passwordHash !== hashPassword(body.password)) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const restRes = await this.db.query(
      'SELECT * FROM "Restaurant" WHERE "ownerId" = $1 ORDER BY "createdAt" DESC',
      [user.id],
    );

    return {
      message: 'Login successful',
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      restaurants: restRes.rows,
      activeRestaurantId: restRes.rows[0]?.id || null,
    };
  }

  // Create Restaurant + Branch from Animated Step-by-Step Wizard
  @Post('restaurants/wizard-create')
  async createRestaurantFromWizard(
    @Body()
    body: {
      userId: string;
      ownerName?: string;
      ownerEmail?: string;
      restaurantName: string;
      cuisines?: string;
      address?: string;
      phone?: string;
      openingHours?: string;
      brandColor?: string;
      plan?: 'FREE_TRIAL' | 'STARTER' | 'PRO' | 'ENTERPRISE';
    },
  ) {
    if (!body.restaurantName?.trim()) {
      throw new BadRequestException('Restaurant name is required');
    }

    let ownerId = body.userId;
    if (!ownerId && body.ownerEmail) {
      const uRes = await this.db.query('SELECT * FROM "User" WHERE email = $1', [
        body.ownerEmail.trim().toLowerCase(),
      ]);
      if (uRes.rows.length > 0) ownerId = uRes.rows[0].id;
    }

    if (!ownerId) {
      throw new UnauthorizedException('Please login first before creating a restaurant');
    }

    const restaurantId = generateId('rst');
    const branchId = generateId('brn');
    const baseSlug = body.restaurantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug || 'restaurant'}-${crypto.randomBytes(2).toString('hex')}`;
    const subdomain = `${baseSlug || 'restaurant'}.quickserve.in`;

    await this.db.query(
      `INSERT INTO "Restaurant" (
        id, name, slug, subdomain, address, phone, cuisines, "openingHours",
        "brandColor", plan, "isActive", "ownerId", "createdAt", "updatedAt"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, true, $11, NOW(), NOW())`,
      [
        restaurantId,
        body.restaurantName.trim(),
        slug,
        subdomain,
        body.address || 'Main Street',
        body.phone || '',
        body.cuisines || 'North Indian, Chinese, Fast Food',
        body.openingHours || '10:00 AM - 11:00 PM',
        body.brandColor || '#f59e0b',
        body.plan || 'PRO',
        ownerId,
      ],
    );

    await this.db.query(
      `INSERT INTO "Branch" (
        id, name, address, phone, "managerName", "managerEmail", "openingHours",
        "isOpen", "restaurantId", "createdAt", "updatedAt"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, NOW(), NOW())`,
      [
        branchId,
        'Main Branch',
        body.address || 'Main Street',
        body.phone || '',
        body.ownerName || '',
        body.ownerEmail || '',
        body.openingHours || '10:00 AM - 11:00 PM',
        restaurantId,
      ],
    );

    return {
      message: 'Restaurant created successfully',
      restaurantId,
      branchId,
      slug,
      subdomain,
      plan: body.plan || 'PRO',
    };
  }

  // Keep Onboarding endpoint compatible
  @Post('onboarding')
  async onboardOwner(
    @Body()
    body: {
      ownerName: string;
      email: string;
      password: string;
      restaurantName: string;
      phone?: string;
      address?: string;
      plan?: 'FREE_TRIAL' | 'STARTER' | 'PRO' | 'ENTERPRISE';
    },
  ) {
    if (!body.email || !body.restaurantName || !body.ownerName) {
      throw new BadRequestException('Owner name, email, and restaurant name are required');
    }

    const emailNormalized = body.email.trim().toLowerCase();
    const existingUser = await this.db.query('SELECT * FROM "User" WHERE email = $1', [
      emailNormalized,
    ]);

    let finalUserId = generateId('usr');
    if (existingUser.rows.length > 0) {
      finalUserId = existingUser.rows[0].id;
    } else {
      await this.db.query(
        `INSERT INTO "User" (id, email, name, "passwordHash", role, "createdAt", "updatedAt")
         VALUES ($1, $2, $3, $4, 'OWNER', NOW(), NOW())`,
        [finalUserId, emailNormalized, body.ownerName, hashPassword(body.password || '123456')],
      );
    }

    return this.createRestaurantFromWizard({
      userId: finalUserId,
      ownerName: body.ownerName,
      ownerEmail: emailNormalized,
      restaurantName: body.restaurantName,
      phone: body.phone,
      address: body.address,
      plan: body.plan,
    });
  }

  // Helper to compute real Revenue, Investment, Loss/Expenses & Profit from Manager + Kitchen data
  private async computeBranchFinance(branchId: string) {
    const orderStatsRes = await this.db.query(
      `SELECT
         COUNT(*)::int AS "totalOrders",
         COUNT(*) FILTER (WHERE status = 'COMPLETED')::int AS "completedOrders",
         COUNT(*) FILTER (WHERE status = 'CANCELLED')::int AS "cancelledOrders",
         COALESCE(SUM("totalPaise") FILTER (WHERE status != 'CANCELLED'), 0)::bigint AS "revenuePaise",
         COALESCE(SUM("totalPaise") FILTER (WHERE status = 'CANCELLED'), 0)::bigint AS "kitchenLossPaise"
       FROM "Order"
       WHERE "branchId" = $1`,
      [branchId],
    );

    const finRowsRes = await this.db.query(
      `SELECT * FROM "FinancialEntry" WHERE "branchId" = $1 ORDER BY "createdAt" DESC LIMIT 50`,
      [branchId],
    );

    const oRow = orderStatsRes.rows[0] || {};
    const revenuePaise = Number(oRow.revenuePaise || 0);
    const kitchenLossPaise = Number(oRow.kitchenLossPaise || 0);

    let investmentPaise = 0;
    let managerExpensePaise = 0;

    for (const entry of finRowsRes.rows) {
      const amt = Number(entry.amountPaise || 0);
      if (entry.type === 'INVESTMENT') investmentPaise += amt;
      if (entry.type === 'EXPENSE' || entry.type === 'LOSS') managerExpensePaise += amt;
    }

    const totalLossPaise = managerExpensePaise + kitchenLossPaise;
    const netProfitPaise = revenuePaise - totalLossPaise;

    return {
      totalOrders: Number(oRow.totalOrders || 0),
      completedOrders: Number(oRow.completedOrders || 0),
      cancelledOrders: Number(oRow.cancelledOrders || 0),
      revenuePaise,
      investmentPaise,
      managerExpensePaise,
      kitchenLossPaise,
      totalLossPaise,
      netProfitPaise,
      entries: finRowsRes.rows.map((e: any) => ({
        ...e,
        amountPaise: Number(e.amountPaise || 0),
      })),
    };
  }

  // Add Investment or Expense/Loss entry (from Manager or Owner)
  @Post('branches/:branchId/financials')
  async addFinancialEntry(
    @Param('branchId') branchId: string,
    @Body()
    body: {
      type: 'INVESTMENT' | 'EXPENSE' | 'LOSS';
      category: string;
      amountRupees: number;
      note?: string;
    },
  ) {
    if (!body.type || !body.category || Number(body.amountRupees) <= 0) {
      throw new BadRequestException('Type, category, and positive amount are required');
    }
    const id = generateId('fin');
    const amountPaise = Math.round(Number(body.amountRupees) * 100);
    const res = await this.db.query(
      `INSERT INTO "FinancialEntry" (id, "branchId", type, category, "amountPaise", note, "createdAt")
       VALUES ($1, $2, $3, $4, $5, $6, NOW()) RETURNING *`,
      [id, branchId, body.type, body.category.trim(), amountPaise, body.note || ''],
    );
    return { ...res.rows[0], amountPaise: Number(res.rows[0].amountPaise) };
  }

  // Get Full Owner Dashboard Data + Real Financial Analytics
  @Get('restaurants/:id')
  async getRestaurantDashboard(
    @Param('id') restaurantId: string,
    @Query('branchId') requestedBranchId?: string,
  ) {
    const restRes = await this.db.query('SELECT * FROM "Restaurant" WHERE id = $1', [restaurantId]);
    if (restRes.rows.length === 0) {
      throw new BadRequestException('Restaurant not found');
    }
    const restaurant = restRes.rows[0];

    const allBranchesRes = await this.db.query(
      'SELECT * FROM "Branch" WHERE "restaurantId" = $1 ORDER BY "createdAt" ASC',
      [restaurantId],
    );
    const branches = allBranchesRes.rows;
    const branch = branches.find((b: any) => b.id === requestedBranchId) || branches[0];

    const categoriesRes = await this.db.query(
      'SELECT * FROM "MenuCategory" WHERE "branchId" = $1 ORDER BY "displayOrder" ASC, "createdAt" ASC',
      [branch.id],
    );

    const itemsRes = await this.db.query(
      `SELECT mi.* FROM "MenuItem" mi
       JOIN "MenuCategory" mc ON mi."categoryId" = mc.id
       WHERE mc."branchId" = $1
       ORDER BY mi."createdAt" ASC`,
      [branch.id],
    );

    const tablesRes = await this.db.query(
      'SELECT * FROM "DiningTable" WHERE "branchId" = $1 ORDER BY "createdAt" ASC',
      [branch.id],
    );

    const finance = await this.computeBranchFinance(branch.id);

    return {
      restaurant,
      branch,
      branches,
      categories: categoriesRes.rows,
      items: itemsRes.rows,
      tables: tablesRes.rows,
      stats: {
        totalOrders: finance.totalOrders,
        revenuePaise: finance.revenuePaise,
      },
      finance,
    };
  }

  @Patch('restaurants/:id/profile')
  async updateRestaurantProfile(@Param('id') restaurantId: string, @Body() body: any) {
    const existingRes = await this.db.query('SELECT * FROM "Restaurant" WHERE id = $1', [restaurantId]);
    if (existingRes.rows.length === 0) throw new BadRequestException('Restaurant not found');
    const cur = existingRes.rows[0];

    const updated = await this.db.query(
      `UPDATE "Restaurant" SET
        name = $1, description = $2, "logoUrl" = $3, "coverUrl" = $4, cuisines = $5,
        phone = $6, address = $7, "mapLink" = $8, "serviceArea" = $9, "openingHours" = $10,
        holidays = $11, "isPureVeg" = $12, "diningOptions" = $13, facilities = $14,
        languages = $15, accessibility = $16, "brandColor" = $17, subdomain = $18,
        "isActive" = $19, "updatedAt" = NOW()
      WHERE id = $20 RETURNING *`,
      [
        body.name ?? cur.name,
        body.description ?? cur.description,
        body.logoUrl ?? cur.logoUrl,
        body.coverUrl ?? cur.coverUrl,
        body.cuisines ?? cur.cuisines,
        body.phone ?? cur.phone,
        body.address ?? cur.address,
        body.mapLink ?? cur.mapLink,
        body.serviceArea ?? cur.serviceArea,
        body.openingHours ?? cur.openingHours,
        body.holidays ?? cur.holidays,
        body.isPureVeg ?? cur.isPureVeg,
        body.diningOptions ?? cur.diningOptions,
        body.facilities ?? cur.facilities,
        body.languages ?? cur.languages,
        body.accessibility ?? cur.accessibility,
        body.brandColor ?? cur.brandColor,
        body.subdomain ?? cur.subdomain,
        body.isActive ?? cur.isActive,
        restaurantId,
      ],
    );
    return updated.rows[0];
  }

  @Post('branches')
  async createBranch(@Body() body: any) {
    const id = generateId('brn');
    const res = await this.db.query(
      `INSERT INTO "Branch" (id, name, address, phone, "managerName", "managerEmail", "openingHours", "isOpen", "restaurantId", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, $6, $7, true, $8, NOW(), NOW()) RETURNING *`,
      [
        id,
        body.name,
        body.address,
        body.phone || '',
        body.managerName || '',
        body.managerEmail || '',
        body.openingHours || '10:00 AM - 11:00 PM',
        body.restaurantId,
      ],
    );
    return res.rows[0];
  }

  @Patch('branches/:id')
  async updateBranch(@Param('id') branchId: string, @Body() body: any) {
    const existing = await this.db.query('SELECT * FROM "Branch" WHERE id = $1', [branchId]);
    if (existing.rows.length === 0) throw new BadRequestException('Branch not found');
    const cur = existing.rows[0];

    const res = await this.db.query(
      `UPDATE "Branch" SET
        name = $1, address = $2, phone = $3, "managerName" = $4, "managerEmail" = $5,
        "openingHours" = $6, "isOpen" = $7, "updatedAt" = NOW()
       WHERE id = $8 RETURNING *`,
      [
        body.name ?? cur.name,
        body.address ?? cur.address,
        body.phone ?? cur.phone,
        body.managerName ?? cur.managerName,
        body.managerEmail ?? cur.managerEmail,
        body.openingHours ?? cur.openingHours,
        body.isOpen ?? cur.isOpen,
        branchId,
      ],
    );
    return res.rows[0];
  }

  @Post('categories')
  async createCategory(@Body() body: { branchId: string; name: string }) {
    const id = generateId('cat');
    const res = await this.db.query(
      `INSERT INTO "MenuCategory" (id, name, "displayOrder", "branchId", "createdAt", "updatedAt")
       VALUES ($1, $2, 0, $3, NOW(), NOW()) RETURNING *`,
      [id, body.name, body.branchId],
    );
    return res.rows[0];
  }

  @Post('items')
  async createMenuItem(@Body() body: any) {
    const id = generateId('itm');
    const pricePaise = Math.round(Number(body.priceRupees) * 100);
    const res = await this.db.query(
      `INSERT INTO "MenuItem" (id, name, description, "pricePaise", "isVeg", "isAvailable", "categoryId", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, $5, true, $6, NOW(), NOW()) RETURNING *`,
      [id, body.name, body.description || '', pricePaise, body.isVeg ?? true, body.categoryId],
    );
    return res.rows[0];
  }

  @Patch('items/:id/toggle')
  async toggleMenuItem(@Param('id') itemId: string) {
    const res = await this.db.query(
      `UPDATE "MenuItem" SET "isAvailable" = NOT "isAvailable", "updatedAt" = NOW() WHERE id = $1 RETURNING *`,
      [itemId],
    );
    if (res.rows.length === 0) throw new BadRequestException('Menu item not found');
    return res.rows[0];
  }

  @Post('tables')
  async createTable(@Body() body: { branchId: string; label: string; capacity?: number }) {
    const id = generateId('tbl');
    const qrToken = `qr_${crypto.randomBytes(8).toString('hex')}`;
    const res = await this.db.query(
      `INSERT INTO "DiningTable" (id, label, capacity, "qrToken", "isActive", "branchId", "createdAt", "updatedAt")
       VALUES ($1, $2, $3, $4, true, $5, NOW(), NOW()) RETURNING *`,
      [id, body.label, body.capacity || 4, qrToken, body.branchId],
    );
    return res.rows[0];
  }

  @Get('public/menu/:qrToken')
  async getPublicMenuByQr(@Param('qrToken') qrToken: string) {
    const tableRes = await this.db.query(
      'SELECT * FROM "DiningTable" WHERE "qrToken" = $1 AND "isActive" = true',
      [qrToken],
    );
    if (tableRes.rows.length === 0) throw new BadRequestException('Invalid or inactive table QR code');
    const table = tableRes.rows[0];

    const branchRes = await this.db.query('SELECT * FROM "Branch" WHERE id = $1', [table.branchId]);
    const branch = branchRes.rows[0];

    const restRes = await this.db.query('SELECT * FROM "Restaurant" WHERE id = $1', [branch.restaurantId]);
    const restaurant = restRes.rows[0];

    if (!restaurant.isActive) {
      throw new BadRequestException('This restaurant is currently paused by platform admin.');
    }

    const categoriesRes = await this.db.query(
      'SELECT * FROM "MenuCategory" WHERE "branchId" = $1 ORDER BY "displayOrder" ASC, "createdAt" ASC',
      [branch.id],
    );

    const itemsRes = await this.db.query(
      `SELECT mi.* FROM "MenuItem" mi
       JOIN "MenuCategory" mc ON mi."categoryId" = mc.id
       WHERE mc."branchId" = $1 AND mi."isAvailable" = true
       ORDER BY mi."createdAt" ASC`,
      [branch.id],
    );

    return {
      restaurant: {
        id: restaurant.id,
        name: restaurant.name,
        description: restaurant.description,
        logoUrl: restaurant.logoUrl,
        coverUrl: restaurant.coverUrl,
        cuisines: restaurant.cuisines,
        address: restaurant.address,
        phone: restaurant.phone,
        mapLink: restaurant.mapLink,
        openingHours: branch.openingHours || restaurant.openingHours,
        isPureVeg: restaurant.isPureVeg,
        diningOptions: restaurant.diningOptions,
        facilities: restaurant.facilities,
        languages: restaurant.languages,
        accessibility: restaurant.accessibility,
        brandColor: restaurant.brandColor || '#f59e0b',
      },
      branch: { id: branch.id, name: branch.name, isOpen: branch.isOpen },
      table: { id: table.id, label: table.label, qrToken: table.qrToken },
      categories: categoriesRes.rows,
      items: itemsRes.rows,
    };
  }

  @Post('orders')
  async placeOrder(@Body() body: any) {
    if (!body.qrToken || !body.items || body.items.length === 0) {
      throw new BadRequestException('Table token and at least one item are required');
    }

    const tableRes = await this.db.query('SELECT * FROM "DiningTable" WHERE "qrToken" = $1', [body.qrToken]);
    if (tableRes.rows.length === 0) throw new BadRequestException('Invalid table');
    const table = tableRes.rows[0];

    const branchRes = await this.db.query('SELECT * FROM "Branch" WHERE id = $1', [table.branchId]);
    if (!branchRes.rows[0]?.isOpen) {
      throw new BadRequestException('This branch is temporarily closed for new orders.');
    }

    const itemIds = body.items.map((i: any) => i.menuItemId);
    const dbItemsRes = await this.db.query('SELECT * FROM "MenuItem" WHERE id = ANY($1::text[])', [itemIds]);
    const dbItemMap = new Map(dbItemsRes.rows.map((row: any) => [row.id, row]));

    let totalPaise = 0;
    const preparedItems: any[] = [];

    for (const reqItem of body.items) {
      const dbItem: any = dbItemMap.get(reqItem.menuItemId);
      if (!dbItem) continue;
      const qty = Math.max(1, Number(reqItem.quantity));
      totalPaise += dbItem.pricePaise * qty;
      preparedItems.push({
        menuItemId: dbItem.id,
        itemName: dbItem.name,
        unitPricePaise: dbItem.pricePaise,
        quantity: qty,
      });
    }

    const orderId = generateId('ord');
    const orderRes = await this.db.query(
      `INSERT INTO "Order" (id, status, "totalPaise", notes, "branchId", "tableId", "createdAt", "updatedAt")
       VALUES ($1, 'PENDING', $2, $3, $4, $5, NOW(), NOW()) RETURNING *`,
      [orderId, totalPaise, body.notes || '', table.branchId, table.id],
    );
    const order = orderRes.rows[0];

    for (const item of preparedItems) {
      await this.db.query(
        `INSERT INTO "OrderItem" (id, quantity, "unitPricePaise", "itemName", "orderId", "menuItemId")
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [generateId('oit'), item.quantity, item.unitPricePaise, item.itemName, orderId, item.menuItemId],
      );
    }

    return { message: 'Order placed successfully', order, items: preparedItems };
  }

  @Get('branches/:branchId/orders')
  async getBranchOrders(@Param('branchId') branchId: string) {
    const ordersRes = await this.db.query(
      `SELECT o.*, dt.label as "tableLabel"
       FROM "Order" o
       JOIN "DiningTable" dt ON o."tableId" = dt.id
       WHERE o."branchId" = $1
       ORDER BY o."createdAt" DESC LIMIT 50`,
      [branchId],
    );

    const orders = ordersRes.rows;
    if (orders.length === 0) return [];

    const orderIds = orders.map((o: any) => o.id);
    const itemsRes = await this.db.query('SELECT * FROM "OrderItem" WHERE "orderId" = ANY($1::text[])', [orderIds]);

    return orders.map((ord: any) => ({
      ...ord,
      items: itemsRes.rows.filter((i: any) => i.orderId === ord.id),
    }));
  }

  @Patch('orders/:id/status')
  async updateOrderStatus(@Param('id') orderId: string, @Body() body: { status: string }) {
    const res = await this.db.query(
      `UPDATE "Order" SET status = $1, "updatedAt" = NOW() WHERE id = $2 RETURNING *`,
      [body.status, orderId],
    );
    if (res.rows.length === 0) throw new BadRequestException('Order not found');
    return res.rows[0];
  }

  @Get('admin/overview')
  async getSuperAdminOverview() {
    const restaurantsRes = await this.db.query(
      `SELECT 
         r.*,
         u.name AS "ownerName",
         u.email AS "ownerEmail",
         COUNT(DISTINCT o.id)::int AS "totalOrders",
         COALESCE(SUM(o."totalPaise") FILTER (WHERE o.status != 'CANCELLED'), 0)::bigint AS "gmvPaise"
       FROM "Restaurant" r
       JOIN "User" u ON r."ownerId" = u.id
       LEFT JOIN "Branch" b ON b."restaurantId" = r.id
       LEFT JOIN "Order" o ON o."branchId" = b.id
       GROUP BY r.id, u.name, u.email
       ORDER BY r."createdAt" DESC`,
    );

    const restaurants = restaurantsRes.rows.map((r: any) => ({
      ...r,
      gmvPaise: Number(r.gmvPaise || 0),
    }));

    return {
      metrics: {
        totalRestaurants: restaurants.length,
        activeRestaurants: restaurants.filter((r: any) => r.isActive).length,
        totalOrders: restaurants.reduce((sum: number, r: any) => sum + r.totalOrders, 0),
        totalGmvPaise: restaurants.reduce((sum: number, r: any) => sum + r.gmvPaise, 0),
      },
      restaurants,
    };
  }

  @Patch('admin/restaurants/:id')
  async updateRestaurantByAdmin(@Param('id') restaurantId: string, @Body() body: any) {
    const existing = await this.db.query('SELECT * FROM "Restaurant" WHERE id = $1', [restaurantId]);
    if (existing.rows.length === 0) throw new BadRequestException('Restaurant not found');
    const current = existing.rows[0];

    const updated = await this.db.query(
      `UPDATE "Restaurant" SET plan = $1, "isActive" = $2, "updatedAt" = NOW() WHERE id = $3 RETURNING *`,
      [body.plan ?? current.plan, body.isActive ?? current.isActive, restaurantId],
    );
    return updated.rows[0];
  }
}