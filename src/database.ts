import Database from "better-sqlite3";
import path from "path";
import type { Product, ProductColor, PaginatedResult, RGB } from "./types";
import { rgbToHex, rgbToHsl } from "./color-analyzer";

const DB_PATH = path.join(__dirname, "..", "data.db");

let db: Database.Database;

export function initDatabase(): void {
  db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      image_path TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS product_colors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      hex TEXT NOT NULL,
      r INTEGER NOT NULL,
      g INTEGER NOT NULL,
      b INTEGER NOT NULL,
      h INTEGER NOT NULL,
      s INTEGER NOT NULL,
      l INTEGER NOT NULL,
      is_dominant INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_product_colors_product_id
      ON product_colors(product_id);
  `);
}

export function getDatabase(): Database.Database {
  return db;
}

export function insertProduct(name: string, imagePath: string): number {
  const stmt = db.prepare(
    "INSERT INTO products (name, image_path) VALUES (?, ?)"
  );
  const result = stmt.run(name, imagePath);
  return result.lastInsertRowid as number;
}

export function insertProductColor(
  productId: number,
  rgb: RGB,
  isDominant: boolean
): void {
  const hex = rgbToHex(rgb);
  const hsl = rgbToHsl(rgb);
  const stmt = db.prepare(
    `INSERT INTO product_colors (product_id, hex, r, g, b, h, s, l, is_dominant)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  stmt.run(
    productId,
    hex,
    rgb.r,
    rgb.g,
    rgb.b,
    hsl.h,
    hsl.s,
    hsl.l,
    isDominant ? 1 : 0
  );
}

export function getProductById(id: number): Product | undefined {
  const product = db
    .prepare("SELECT * FROM products WHERE id = ?")
    .get(id) as Product | undefined;

  if (!product) return undefined;

  product.colors = db
    .prepare("SELECT * FROM product_colors WHERE product_id = ?")
    .all(id) as ProductColor[];

  return product;
}

export function getProducts(
  page: number = 1,
  pageSize: number = 20
): PaginatedResult<Product> {
  const total = (
    db.prepare("SELECT COUNT(*) as count FROM products").get() as {
      count: number;
    }
  ).count;

  const offset = (page - 1) * pageSize;
  const products = db
    .prepare("SELECT * FROM products ORDER BY created_at DESC LIMIT ? OFFSET ?")
    .all(pageSize, offset) as Product[];

  const productIds = products.map((p) => p.id);
  if (productIds.length > 0) {
    const placeholders = productIds.map(() => "?").join(",");
    const colors = db
      .prepare(
        `SELECT * FROM product_colors WHERE product_id IN (${placeholders})`
      )
      .all(...productIds) as ProductColor[];

    const colorMap = new Map<number, ProductColor[]>();
    for (const c of colors) {
      const list = colorMap.get(c.product_id) || [];
      list.push(c);
      colorMap.set(c.product_id, list);
    }

    for (const p of products) {
      p.colors = colorMap.get(p.id) || [];
    }
  }

  return {
    items: products,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  };
}

export function getAllProducts(): Product[] {
  const products = db
    .prepare("SELECT * FROM products ORDER BY created_at DESC")
    .all() as Product[];

  const colors = db
    .prepare("SELECT * FROM product_colors")
    .all() as ProductColor[];

  const colorMap = new Map<number, ProductColor[]>();
  for (const c of colors) {
    const list = colorMap.get(c.product_id) || [];
    list.push(c);
    colorMap.set(c.product_id, list);
  }

  for (const p of products) {
    p.colors = colorMap.get(p.id) || [];
  }

  return products;
}

export function deleteProduct(id: number): boolean {
  const result = db.prepare("DELETE FROM products WHERE id = ?").run(id);
  return result.changes > 0;
}
