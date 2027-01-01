import { Router } from 'express';
import { ApiError, validateProduct } from '../validation.js';

export function serializeProduct(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    category: row.category,
    imageUrl: row.image_url,
    costPrice: row.cost_price,
    salePrice: row.sale_price,
    quantity: row.quantity,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parseId(raw) {
  if (!/^\d+$/.test(raw)) throw new ApiError(400, 'Invalid product id');
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id < 1) throw new ApiError(400, 'Invalid product id');
  return id;
}

const noop = (req, res, next) => next();

export function createProductsRouter(db, { requireAdmin = noop } = {}) {
  const router = Router();

  const getRow = (id) => db.prepare('SELECT * FROM products WHERE id = ?').get(id);

  function requireProduct(id) {
    const row = getRow(id);
    if (!row) throw new ApiError(404, 'Product not found');
    return row;
  }

  router.get('/', (req, res) => {
    const rows = db.prepare('SELECT * FROM products ORDER BY id ASC').all();
    res.json({ products: rows.map(serializeProduct) });
  });

  router.get('/:id', (req, res) => {
    const row = requireProduct(parseId(req.params.id));
    res.json({ product: serializeProduct(row) });
  });

  router.post('/', requireAdmin, (req, res) => {
    const result = validateProduct(req.body);
    if (!result.ok) throw new ApiError(400, result.error);

    const { name, description, category, imageUrl, costPrice, salePrice, quantity } =
      result.value;
    const now = new Date().toISOString();
    const inserted = db
      .prepare(
        `INSERT INTO products
          (name, description, category, image_url, cost_price, sale_price, quantity, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(name, description, category, imageUrl, costPrice, salePrice, quantity, now, now);

    const row = requireProduct(Number(inserted.lastInsertRowid));
    res.status(201).json({ product: serializeProduct(row) });
  });

  router.put('/:id', requireAdmin, (req, res) => {
    const id = parseId(req.params.id);
    requireProduct(id);

    const result = validateProduct(req.body);
    if (!result.ok) throw new ApiError(400, result.error);

    const { name, description, category, imageUrl, costPrice, salePrice, quantity } =
      result.value;
    const now = new Date().toISOString();
    db.prepare(
      `UPDATE products
         SET name = ?, description = ?, category = ?, image_url = ?, cost_price = ?,
             sale_price = ?, quantity = ?, updated_at = ?
       WHERE id = ?`
    ).run(name, description, category, imageUrl, costPrice, salePrice, quantity, now, id);

    res.json({ product: serializeProduct(requireProduct(id)) });
  });

  router.delete('/:id', requireAdmin, (req, res) => {
    const id = parseId(req.params.id);
    const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
    if (result.changes === 0) throw new ApiError(404, 'Product not found');
    res.status(204).end();
  });

  return router;
}
