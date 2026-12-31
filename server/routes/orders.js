import { Router } from 'express';
import {
  createOrder,
  getOrder,
  listOrders,
  updateOrderStatus,
} from '../orders-service.js';
import { ApiError } from '../validation.js';

function parseId(raw) {
  if (!/^\d+$/.test(raw)) throw new ApiError(400, 'Invalid order id');
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id < 1) throw new ApiError(400, 'Invalid order id');
  return id;
}

const noop = (req, res, next) => next();

export function createOrdersRouter(db, { requireAuth = noop, requireAdmin = noop } = {}) {
  const router = Router();

  router.get('/', requireAuth, (req, res) => {
    const orders = listOrders(db, { email: req.query.email });
    res.json({ orders });
  });

  router.post('/', requireAuth, (req, res) => {
    const order = createOrder(db, req.body);
    res.status(201).json({ order });
  });

  router.get('/:id', (req, res) => {
    const order = getOrder(db, parseId(req.params.id));
    if (!order) throw new ApiError(404, 'Order not found');
    res.json({ order });
  });

  router.patch('/:id/status', requireAdmin, (req, res) => {
    const id = parseId(req.params.id);
    const status = req.body && typeof req.body === 'object' ? req.body.status : undefined;
    const order = updateOrderStatus(db, id, status);
    res.json({ order });
  });

  return router;
}
