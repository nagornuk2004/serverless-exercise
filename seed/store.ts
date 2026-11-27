import { Product, Order } from "../shared/types";

export const products: Product[] = [
  {
    id: 1,
    name: "PlayStation 5",
    price: 500,
  },
  {
    id: 2,
    name: "Xbox Series S",
    price: 400,
  },
  {
    id: 3,
    name: "Witcher 3",
    price: 20,
  },
];

export const orders: Order[] = [
  {
    id: 1,
    productIds: [1, 3],
  },
  {
    id: 2,
    productIds: [2],
  },
];
