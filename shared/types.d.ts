export type Product = {
  id: number;
  name: string;
  price: number;
};

export type Order = {
  id: number;
  productIds: number[];
};
