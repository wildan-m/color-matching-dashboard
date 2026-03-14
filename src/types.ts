export interface RGB {
  r: number;
  g: number;
  b: number;
}

export interface HSL {
  h: number;
  s: number;
  l: number;
}

export interface Lab {
  L: number;
  a: number;
  b: number;
}

export interface ProductColor {
  id: number;
  product_id: number;
  hex: string;
  r: number;
  g: number;
  b: number;
  h: number;
  s: number;
  l: number;
  is_dominant: boolean;
}

export interface Product {
  id: number;
  name: string;
  image_path: string;
  created_at: string;
  colors?: ProductColor[];
}

export interface ColorMatch {
  product: Product;
  score: number;
  deltaE: number;
}

export interface SearchResult {
  product: Product;
  distance: number;
  score: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
