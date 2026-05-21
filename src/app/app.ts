import { Component, OnInit, OnDestroy, signal, computed, ChangeDetectionStrategy, ElementRef, ViewChild, Injector, afterNextRender } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule, Table } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { SkeletonModule } from 'primeng/skeleton';
import { ApiService } from './services/api.service';
import { Product } from './services/http.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    TableModule,
    TagModule,
    SkeletonModule
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class App implements OnInit, OnDestroy {
  // Angular Signals for state tracking
  products = signal<Product[]>([]);
  loading = signal<boolean>(false);
  currentPage = signal<number>(0);
  pageSize = signal<number>(20);
  totalRecords = signal<number>(4000);

  // Computed Signal that recalculates automatically when dependencies change
  loadedPercentage = computed(() => {
    const total = this.totalRecords();
    if (total === 0) return 0;
    return Math.min(
      100,
      Math.round((this.products().length / total) * 100)
    );
  });

  private scrollListener?: (event: any) => void;
  private _table?: Table;
  private activeScrollObserver?: MutationObserver;

  // 使用 Setter @ViewChild 來動態捕捉在 *ngIf 中渲染出來的 Table 實例
  @ViewChild(Table) set table(tableInstance: Table | undefined) {
    if (tableInstance) {
      this._table = tableInstance;
      // 覆寫內建的 resetScrollTop 為空函式，阻斷 PrimeNG 的自動捲回頂端行為
      tableInstance.resetScrollTop = () => {};
    }
  }

  constructor(
    private apiService: ApiService,
    private el: ElementRef,
    private injector: Injector
  ) {}

  ngOnInit() {
    // Load initial 20 records on startup
    this.loadNextPage();

    // Register a native scroll listener in the CAPTURE phase.
    // Since DOM scroll events do not bubble, a capture-phase listener on the host
    // intercepts the scroll events emitted by the internal PrimeNG .p-scroller component.
    this.scrollListener = (event: any) => this.onScroll(event);
    this.el.nativeElement.addEventListener('scroll', this.scrollListener, true);
  }

  ngOnDestroy() {
    // Clean up event listener to prevent memory leaks
    if (this.scrollListener) {
      this.el.nativeElement.removeEventListener('scroll', this.scrollListener, true);
    }
    if (this.activeScrollObserver) {
      this.activeScrollObserver.disconnect();
    }
  }

  /**
   * Fetches the next page of records and appends them
   */
  loadNextPage() {
    // Avoid duplicate requests or running past our total records limit
    if (this.loading() || this.products().length >= this.totalRecords()) {
      return;
    }

    this.loading.set(true);
    const nextPage = this.currentPage() + 1;

    this.apiService.getProducts(nextPage, this.pageSize()).subscribe({
      next: (response) => {
        // 尋找虛擬滾動容器並記錄當前的滾動位置
        const scroller = this.el.nativeElement.querySelector('.p-virtualscroller') ||
                         this.el.nativeElement.querySelector('p-virtualscroller') ||
                         this.el.nativeElement.querySelector('.p-scroller') ||
                         this.el.nativeElement.querySelector('p-scroller') ||
                         this.el.nativeElement.querySelector('.p-datatable-scrollable-body');
        const prevScrollTop = scroller ? scroller.scrollTop : null;

        // 若有成功記錄滾動高度，且先前有滾動過 (prevScrollTop > 0)，則在資料更新前建立並啟動 MutationObserver
        if (this.activeScrollObserver) {
          this.activeScrollObserver.disconnect();
        }

        if (scroller && prevScrollTop !== null && prevScrollTop > 0) {
          this.activeScrollObserver = new MutationObserver(() => {
            // 嘗試將滾動高度還原為先前記錄的位置
            scroller.scrollTop = prevScrollTop;

            // 當滾動高度成功被瀏覽器套用並維持在該位置時，代表 PrimeNG 內部虛擬滾動器的所有非同步 DOM 異動與初始化已全部完成，
            // 此時即可安全地斷開觀測器，防止無限迴圈與記憶體洩漏。
            if (Math.abs(scroller.scrollTop - prevScrollTop) < 5) {
              this.activeScrollObserver?.disconnect();
              this.activeScrollObserver = undefined;
            }
          });

          // 開始監聽滾動容器內的 DOM 子節點與 style/class 屬性變動（以完整捕捉並適應 PrimeNG 的虛擬重繪生命週期）
          this.activeScrollObserver.observe(scroller, { 
            childList: true, 
            subtree: true, 
            attributes: true, 
            attributeFilter: ['style', 'class'] 
          });
        }

        // Concatenate newly fetched records to maintain infinite scrolling list
        this.products.update(prev => [...prev, ...response.data]);
        this.totalRecords.set(response.total);
        this.currentPage.set(nextPage);
        this.loading.set(false);
      },
      error: (err) => {
        console.error('Failed to load products page:', err);
        this.loading.set(false);
      }
    });
  }

  /**
   * Listen to the scrolling event of the p-table scroll viewport
   */
  onScroll(event: any) {
    const element = event.target;
    if (!element) return;

    // Check if the scroll position is close to the bottom (within 80px)
    const threshold = 80;
    const currentScroll = element.scrollTop + element.clientHeight;
    const totalHeight = element.scrollHeight;

    // If near the bottom, trigger page loading
    if (totalHeight - currentScroll <= threshold) {
      this.loadNextPage();
    }
  }

  /**
   * Track products by their unique ID to optimize DOM rendering
   */
  trackById(index: number, item: Product): number {
    return item.id;
  }

  /**
   * Maps PrimeNG Tag severity classes from product inventory statuses
   */
  getSeverity(status: 'INSTOCK' | 'LOWSTOCK' | 'OUTOFSTOCK'): 'success' | 'warn' | 'danger' | undefined {
    switch (status) {
      case 'INSTOCK':
        return 'success';
      case 'LOWSTOCK':
        return 'warn';
      case 'OUTOFSTOCK':
        return 'danger';
      default:
        return undefined;
    }
  }
}
