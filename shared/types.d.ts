export type Product = {
  id: number;
  name: string;
  price: number;
  stock: number;
};

export type OrderItem = {
  productId: number;
  quantity: number;
};

export type Order = {
  id: number;
  customerEmail: string;
  orderItems: OrderItem[];
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  totalPrice?: number;
  createdAt: string;
};
