import { Router } from 'express';
import {
  createOrder,
  getOrder,
  listOrders,
  updateOrderStatus,
} from '../orders-service.js';
import { isAdminUser } from '../supabase.js';
import { ApiError } from '../validation.js';

function parseId(raw) {
  if (!/^\d+$/.test(raw)) throw new ApiError(400, 'Invalid order id');
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id < 1) throw new ApiError(400, 'Invalid order id');
  return id;
}

const noop = (req, res, next) => next();

function assertOrderAccess(order, user) {
  if (isAdminUser(user)) return;
  const userEmail = String(user?.email || '').trim().toLowerCase();
  const orderEmail = String(order?.customer?.email || '').trim().toLowerCase();
  if (!userEmail || userEmail !== orderEmail) {
    throw new ApiError(403, 'You do not have access to this order.');
  }
}

export function createOrdersRouter(
  db,
  { requireAuth = noop, requireUser = noop, requireAdmin = noop } = {}
) {
  const router = Router();

  router.get('/', requireUser, (req, res) => {
    const email = typeof req.query.email === 'string' ? req.query.email.trim() : '';
    if (!isAdminUser(req.user)) {
      if (!email) {
        throw new ApiError(403, 'Admin access required to view all orders.');
      }
      const userEmail = String(req.user?.email || '').trim().toLowerCase();
      if (email.toLowerCase() !== userEmail) {
        throw new ApiError(403, 'Admin access required to view other customers’ orders.');
      }
    }
    const orders = listOrders(db, { email });
    res.json({ orders });
  });

  router.post('/', requireAuth, (req, res) => {
    const order = createOrder(db, req.body);
    res.status(201).json({ order });
  });

  router.get('/:id', requireUser, (req, res) => {
    const order = getOrder(db, parseId(req.params.id));
    if (!order) throw new ApiError(404, 'Order not found');
    assertOrderAccess(order, req.user);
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
