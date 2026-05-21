import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';

export interface Product {
  id: number;
  name: string;
  code: string;
  category: string;
  price: number;
  rating: number;
  inventoryStatus: 'INSTOCK' | 'LOWSTOCK' | 'OUTOFSTOCK';
}

@Injectable({
  providedIn: 'root'
})
export class HttpService {
  private mockData: Product[] = [];

  constructor() {
    this.generateMockData();
  }

  private generateMockData() {
    const categories = ['Electronics', 'Fitness', 'Clothing', 'Accessories', 'Home', 'Office', 'Outdoor'];
    const statuses: ('INSTOCK' | 'LOWSTOCK' | 'OUTOFSTOCK')[] = ['INSTOCK', 'LOWSTOCK', 'OUTOFSTOCK'];

    for (let i = 0; i < 4000; i++) {
      const id = i + 1;
      const category = categories[i % categories.length];
      
      // Determine status based on some distribution
      let status: 'INSTOCK' | 'LOWSTOCK' | 'OUTOFSTOCK' = 'INSTOCK';
      if (id % 15 === 0) {
        status = 'OUTOFSTOCK';
      } else if (id % 7 === 0) {
        status = 'LOWSTOCK';
      }

      const price = Math.round((Math.random() * 450 + 15) * 100) / 100;
      const rating = Math.floor(Math.random() * 3) + 3; // 3, 4, or 5 stars

      this.mockData.push({
        id,
        code: `PRD-${String(id).padStart(5, '0')}`,
        name: `Aero ${category} Spec-${id}`,
        category,
        price,
        rating,
        inventoryStatus: status
      });
    }
  }

  /**
   * Simulates a low-level GET request
   * @param url The endpoint URL
   * @param params Query parameters including page (1-indexed) and size
   */
  get(url: string, params: { page: number; size: number }): Observable<{ data: Product[]; total: number }> {
    const page = params.page || 1;
    const size = params.size || 20;
    
    const startIndex = (page - 1) * size;
    const endIndex = startIndex + size;
    
    const dataSlice = this.mockData.slice(startIndex, endIndex);
    
    const response = {
      data: dataSlice,
      total: this.mockData.length
    };
    
    // Simulate network delay of 400ms to reflect true API behavior
    return of(response).pipe(delay(400));
  }
}
