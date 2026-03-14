import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import {
  initDatabase,
  insertProduct,
  insertProductColor,
  getProductById,
  getProducts,
  getAllProducts,
  deleteProduct,
} from "./database";
import { extractDominantColors, scoreProductSimilarity } from "./color-analyzer";
import { searchAndRank } from "./string-matcher";
import type { ColorMatch, SearchResult } from "./types";

const app = express();
const PORT = process.env.PORT || 3000;

const uploadsDir = path.join(__dirname, "..", "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = /\.(jpg|jpeg|png|webp|gif)$/i;
    if (allowed.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));
app.use("/uploads", express.static(uploadsDir));

initDatabase();

app.get("/api/products", (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const pageSize = Math.min(
      100,
      Math.max(1, parseInt(req.query.pageSize as string) || 20)
    );
    const result = getProducts(page, pageSize);
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch products" });
  }
});

app.post("/api/products", upload.single("image"), async (req, res) => {
  try {
    const name = req.body.name?.trim();
    if (!name) {
      res.status(400).json({ error: "Product name is required" });
      return;
    }
    if (!req.file) {
      res.status(400).json({ error: "Product image is required" });
      return;
    }

    const imagePath = req.file.filename;
    const productId = insertProduct(name, imagePath);

    const colors = await extractDominantColors(req.file.path);
    colors.forEach((rgb, i) => {
      insertProductColor(productId, rgb, i === 0);
    });

    const product = getProductById(productId);
    res.status(201).json(product);
  } catch (err) {
    res.status(500).json({ error: "Failed to create product" });
  }
});

app.delete("/api/products/:id", (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid product ID" });
      return;
    }

    const product = getProductById(id);
    if (!product) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const imagePath = path.join(uploadsDir, product.image_path);
    deleteProduct(id);

    if (fs.existsSync(imagePath)) {
      fs.unlinkSync(imagePath);
    }

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete product" });
  }
});

app.get("/api/match/:id", (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid product ID" });
      return;
    }

    const source = getProductById(id);
    if (!source) {
      res.status(404).json({ error: "Product not found" });
      return;
    }

    const sourceColors = (source.colors || []).map((c) => ({
      r: c.r,
      g: c.g,
      b: c.b,
    }));

    const allProducts = getAllProducts().filter((p) => p.id !== id);

    const matches: ColorMatch[] = allProducts
      .map((product) => {
        const targetColors = (product.colors || []).map((c) => ({
          r: c.r,
          g: c.g,
          b: c.b,
        }));
        const { score, bestDeltaE } = scoreProductSimilarity(
          sourceColors,
          targetColors
        );
        return { product, score, deltaE: bestDeltaE };
      })
      .filter((m) => m.score > 0.1)
      .sort((a, b) => b.score - a.score);

    res.json({ source, matches });
  } catch (err) {
    res.status(500).json({ error: "Failed to find matches" });
  }
});

app.get("/api/search", (req, res) => {
  try {
    const query = (req.query.q as string)?.trim();
    if (!query) {
      res.status(400).json({ error: "Search query is required" });
      return;
    }

    const allProducts = getAllProducts();
    const ranked = searchAndRank(allProducts, query, (p) => p.name);

    const results: SearchResult[] = ranked.map((r) => ({
      product: r.item,
      distance: r.distance,
      score: r.score,
    }));

    res.json({ query, results });
  } catch (err) {
    res.status(500).json({ error: "Search failed" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
