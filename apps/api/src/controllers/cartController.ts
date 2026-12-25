import type { Request, Response } from 'express';
import { ensureGuestToken } from '../lib/cookies.js';
import { getCustomerPrincipal } from '../middleware/auth.js';
import type { CartOwner, CartService } from '../services/cartService.js';

export function createCartController(service: CartService) {
  function resolveOwner(req: Request, res: Response, createGuest: boolean): CartOwner {
    const customer = getCustomerPrincipal(res);
    if (customer) return { customerId: customer.id };

    const guestToken = createGuest
      ? ensureGuestToken(req, res)
      : null;
    if (guestToken) return { guestToken };
    return {};
  }

  return {
    get: async (req: Request, res: Response) => {
      const cart = await service.getCart(resolveOwner(req, res, true));
      res.json(cart);
    },
    addItem: async (req: Request, res: Response) => {
      const cart = await service.addItem(resolveOwner(req, res, true), req.body);
      res.status(201).json(cart);
    },
    updateItem: async (req: Request, res: Response) => {
      const { quantity } = req.body as { quantity: number };
      const cart = await service.updateItem(
        resolveOwner(req, res, true),
        req.params.itemId as string,
        quantity,
      );
      res.json(cart);
    },
    removeItem: async (req: Request, res: Response) => {
      const cart = await service.removeItem(
        resolveOwner(req, res, true),
        req.params.itemId as string,
      );
      res.json(cart);
    },
    clear: async (req: Request, res: Response) => {
      const cart = await service.clearCart(resolveOwner(req, res, true));
      res.json(cart);
    },
  };
}
