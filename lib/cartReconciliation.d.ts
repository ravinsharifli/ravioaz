import type { CartItem, Product } from '../types';
export function reconcileCartItem(item: CartItem, products: Product[], bulkDiscountPerUnit?: number): CartItem;
