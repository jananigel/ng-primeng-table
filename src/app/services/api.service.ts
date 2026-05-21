import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpService, Product } from './http.service';

export interface ProductsResponse {
  data: Product[];
  total: number;
}

@Injectable({
  providedIn: 'root'
})
export class ApiService {
  constructor(private http: HttpService) {}

  /**
   * Fetches paginated products
   * @param page Page index (1-indexed)
   * @param size Number of items per page (default: 20)
   */
  getProducts(page: number, size: number = 20): Observable<ProductsResponse> {
    return this.http.get('/api/products', { page, size });
  }
}
