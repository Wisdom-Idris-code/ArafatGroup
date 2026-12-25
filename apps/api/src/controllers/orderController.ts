import type { Request, Response } from 'express';
import { COOKIE_NAMES, getCookie } from '../lib/cookies.js';
import { BadRequestError } from '../lib/errors.js';
import { getAdminPrincipal, getCustomerPrincipal } from '../middleware/auth.js';
import type { CreateOrderOwner, OrderService } from '../services/orderService.js';

const IDEMPOTENCY_KEY_MIN = 8;
const IDEMPOTENCY_KEY_MAX = 128;

export function readIdempotencyKey(req: Request): string {
  const raw = req.headers['idempotency-key'];
  const key = typeof raw === 'string' ? raw.trim() : '';
  if (key.length < IDEMPOTENCY_KEY_MIN || key.length > IDEMPOTENCY_KEY_MAX) {
    throw new BadRequestError(
      'A valid Idempotency-Key header is required (8 to 128 characters).',
    );
  }
  return key;
}

export function createOrderController(service: OrderService) {
  return {
    create: async (req: Request, res: Response) => {
      const idempotencyKey = readIdempotencyKey(req);
      const customer = getCustomerPrincipal(res);
      const owner: CreateOrderOwner = customer
        ? { customerId: customer.id }
        : { guestToken: getCookie(req, COOKIE_NAMES.guestCart) };
      const result = await service.createOrder(owner, req.body, idempotencyKey);
      res.status(result.created ? 201 : 200).json(result.order);
    },
  };
}

export function createAdminOrderController(service: OrderService) {
  return {
    list: async (req: Request, res: Response) => {
      const result = await service.listAdminOrders(req.query as never);
      res.json(result);
    },
    get: async (req: Request, res: Response) => {
      const order = await service.getAdminOrder(req.params.id as string);
      res.json(order);
    },
    updateStatus: async (req: Request, res: Response) => {
      const admin = getAdminPrincipal(res);
      const { status, note } = req.body as { status: never; note?: string };
      const order = await service.updateOrderStatus(req.params.id as string, status, {
        adminEmail: admin.email,
        note,
      });
      res.json(order);
    },
  };
}
