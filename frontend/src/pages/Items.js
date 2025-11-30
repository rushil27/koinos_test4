import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { useData } from '../state/DataContext';
import { Link } from 'react-router-dom';
import { FixedSizeList as List } from 'react-window';
import InfiniteLoader from 'react-window-infinite-loader';
import './Items.css';

function Items() {
  const { items, pagination, search, loading, fetchItems } = useData();
  const [searchQuery, setSearchQuery] = useState('');
  const [allItems, setAllItems] = useState([]);
  const [pageSize, setPageSize] = useState(20); // Increased for better virtualization
  const [hasNextPage, setHasNextPage] = useState(false);

  // Track all loaded items for virtualization
  const totalItemCount = pagination.total || 0;
  const loadedItemCount = allItems.length;

  // Debounced search function
  const debouncedSearch = useCallback(
    debounce((query) => {
      setAllItems([]); // Clear items on new search
      loadPage(1, true, query);
    }, 300),
    []
  );

  // Load a specific page and append/replace items
  const loadPage = useCallback(async (page, reset = false, query = searchQuery) => {
    try {
      const abortController = new AbortController();
      await fetchItems({ page, pageSize, query }, abortController.signal);
    } catch (error) {
      console.error('Error loading items:', error);
    }
  }, [fetchItems, pageSize, searchQuery]);

  // Update allItems when items change from DataContext
  useEffect(() => {
    if (pagination.page === 1 || searchQuery !== search.query) {
      // Reset items for new search or first page
      setAllItems(items);
    } else {
      // Append items for subsequent pages
      setAllItems(prevItems => {
        const existingIds = new Set(prevItems.map(item => item.id));
        const newItems = items.filter(item => !existingIds.has(item.id));
        return [...prevItems, ...newItems];
      });
    }
    setHasNextPage(pagination.hasNextPage || false);
  }, [items, pagination, search.query, searchQuery]);

  // Handle search input change
  const handleSearchChange = (event) => {
    const query = event.target.value;
    setSearchQuery(query);
    debouncedSearch(query);
  };

  // Handle page size change
  const handlePageSizeChange = (event) => {
    const newPageSize = parseInt(event.target.value);
    setPageSize(newPageSize);
    setAllItems([]);
    loadPage(1, true);
  };

  // Check if item is loaded
  const isItemLoaded = useCallback((index) => {
    return index < loadedItemCount;
  }, [loadedItemCount]);

  // Load more items for infinite scrolling
  const loadMoreItems = useCallback(async () => {
    if (loading || !hasNextPage) return;
    
    const nextPage = Math.floor(loadedItemCount / pageSize) + 1;
    await loadPage(nextPage, false);
  }, [loading, hasNextPage, loadedItemCount, pageSize, loadPage]);

  // Initial load
  useEffect(() => {
    loadPage(1, true);
  }, []); // Only run on mount

  // Item renderer for react-window with enhanced accessibility
  const ItemRenderer = useCallback(({ index, style }) => {
    const item = allItems[index];
    
    // Show loading skeleton if item not loaded yet
    if (!item) {
      return (
        <div 
          style={style} 
          className="item-placeholder"
          role="listitem"
          aria-label={`Loading item ${index + 1}`}
        >
          <div className="item-skeleton">
            <div className="skeleton-image" aria-hidden="true"></div>
            <div className="skeleton-content">
              <div className="skeleton-title" aria-hidden="true"></div>
              <div className="skeleton-category" aria-hidden="true"></div>
              <div className="skeleton-price" aria-hidden="true"></div>
            </div>
          </div>
        </div>
      );
    }

    return (
      <div 
        style={style} 
        className="virtualized-item-wrapper"
        role="listitem"
      >
        <article className="item">
          <Link 
            to={'/items/' + item.id} 
            className="item-link"
            aria-label={`View details for ${item.name} - ${item.category} - $${item.price}`}
          >
            <div className="item-content">
              <div className="item-image-placeholder" aria-hidden="true">
                <svg 
                  viewBox="0 0 24 24" 
                  fill="currentColor" 
                  className="item-icon"
                  aria-hidden="true"
                >
                  <path d="M12 2C13.1 2 14 2.9 14 4C14 5.1 13.1 6 12 6C10.9 6 10 5.1 10 4C10 2.9 10.9 2 12 2ZM21 9V7L15 1H5C3.89 1 3 1.89 3 3V21C3 22.11 3.89 23 5 23H19C20.11 23 21 22.11 21 21V9M19 21H5V3H13V9H19Z" />
                </svg>
              </div>
              <div className="item-info">
                <h3 className="item-title">{item.name}</h3>
                <p className="item-category">
                  <span className="category-label" aria-label="Category">
                    {item.category}
                  </span>
                </p>
                <p className="item-price">
                  <span className="price-symbol" aria-hidden="true">$</span>
                  <span className="price-value" aria-label={`Price: ${item.price} dollars`}>
                    {item.price.toLocaleString()}
                  </span>
                </p>
              </div>
            </div>
          </Link>
        </article>
      </div>
    );
  }, [allItems]);

  // Memoized item count for performance
  const itemCount = useMemo(() => {
    return hasNextPage ? totalItemCount + 1 : totalItemCount;
  }, [totalItemCount, hasNextPage]);

  // Enhanced loading state component
  const LoadingState = () => (
    <div className="items-container" aria-live="polite" aria-label="Loading items">
      <div className="items-controls">
        <div className="search-container">
          <div className="skeleton-input" aria-hidden="true"></div>
        </div>
        <div className="page-size-container">
          <div className="skeleton-select" aria-hidden="true"></div>
        </div>
      </div>
      <div className="skeleton-list">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="skeleton-item" aria-hidden="true">
            <div className="skeleton-image"></div>
            <div className="skeleton-content">
              <div className="skeleton-title"></div>
              <div className="skeleton-category"></div>
              <div className="skeleton-price"></div>
            </div>
          </div>
        ))}
      </div>
      <div className="sr-only">Loading product catalog...</div>
    </div>
  );

  if (loading && allItems.length === 0) {
    return <LoadingState />;
  }

  return (
    <main className="items-container" role="main">
      {/* Search and Controls */}
      <section className="items-controls" aria-label="Search and filter controls">
        <div className="search-container">
          <label htmlFor="item-search" className="sr-only">
            Search for products
          </label>
          <div className="search-input-wrapper">
            <input
              id="item-search"
              type="search"
              value={searchQuery}
              onChange={handleSearchChange}
              placeholder="Search products by name or category..."
              className="search-input"
              disabled={loading && allItems.length === 0}
              aria-describedby="search-status"
              autoComplete="off"
            />
            <svg 
              className="search-icon" 
              viewBox="0 0 24 24" 
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
            </svg>
            {loading && allItems.length > 0 && (
              <div className="search-loading" aria-hidden="true">
                <div className="loading-spinner"></div>
              </div>
            )}
          </div>
          <div id="search-status" className="sr-only" aria-live="polite">
            {loading ? 'Searching...' : `Found ${totalItemCount} items`}
          </div>
        </div>
        
        <div className="page-size-container">
          <label htmlFor="pageSize" className="page-size-label">
            Items per page:
          </label>
          <select
            id="pageSize"
            value={pageSize}
            onChange={handlePageSizeChange}
            disabled={loading && allItems.length === 0}
            className="page-size-select"
            aria-describedby="page-size-help"
          >
            <option value="10">10</option>
            <option value="20">20</option>
            <option value="50">50</option>
            <option value="100">100</option>
          </select>
          <div id="page-size-help" className="sr-only">
            Choose how many items to load at once
          </div>
        </div>
      </section>

      {/* Search Results Info */}
      {(search.query || totalItemCount > 0) && (
        <section 
          className="search-info" 
          aria-live="polite"
          aria-label="Search results summary"
        >
          <p>
            {search.query 
              ? `Found ${totalItemCount.toLocaleString()} ${totalItemCount === 1 ? 'item' : 'items'} for "${search.query}" (${loadedItemCount.toLocaleString()} loaded)`
              : `${totalItemCount.toLocaleString()} ${totalItemCount === 1 ? 'item' : 'items'} available (${loadedItemCount.toLocaleString()} loaded)`
            }
          </p>
        </section>
      )}

      {/* Virtualized Items List */}
      {totalItemCount === 0 ? (
        <section className="no-items" role="status" aria-live="polite">
          <div className="empty-state">
            <svg 
              className="empty-icon" 
              viewBox="0 0 24 24" 
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,17A5,5 0 0,1 7,12A5,5 0 0,1 12,7A5,5 0 0,1 17,12A5,5 0 0,1 12,17M12,9A3,3 0 0,0 9,12A3,3 0 0,0 12,15A3,3 0 0,0 15,12A3,3 0 0,0 12,9Z"/>
            </svg>
            <h2 className="empty-title">
              {search.query ? 'No items found' : 'No items available'}
            </h2>
            <p className="empty-message">
              {search.query 
                ? `Try searching for something else or browse all items` 
                : 'Check back later for new products'
              }
            </p>
            {search.query && (
              <button 
                className="clear-search-btn"
                onClick={() => {
                  setSearchQuery('');
                  debouncedSearch('');
                }}
                aria-label="Clear search and show all items"
              >
                Show all items
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="virtualized-list-section" aria-label="Product list">
          <div className="list-header" aria-hidden="true">
            <span className="list-count">
              {totalItemCount.toLocaleString()} {totalItemCount === 1 ? 'Product' : 'Products'}
            </span>
          </div>
          <div className="virtualized-list-container">
            <InfiniteLoader
              isItemLoaded={isItemLoaded}
              itemCount={itemCount}
              loadMoreItems={loadMoreItems}
              threshold={5}
            >
              {({ onItemsRendered, ref }) => (
                <List
                  ref={ref}
                  height={600}
                  itemCount={itemCount}
                  itemSize={100}
                  onItemsRendered={onItemsRendered}
                  className="virtualized-list"
                  role="list"
                  aria-label={`List of ${totalItemCount} products`}
                >
                  {ItemRenderer}
                </List>
              )}
            </InfiniteLoader>
            
            {/* Loading indicator for infinite scroll */}
            {loading && allItems.length > 0 && (
              <div className="infinite-loading" aria-live="polite">
                <div className="loading-spinner-large" aria-hidden="true"></div>
                <p>Loading more items...</p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Stats Footer */}
      {totalItemCount > 0 && (
        <footer className="list-stats" role="contentinfo">
          <p>
            Showing {Math.min(loadedItemCount, totalItemCount).toLocaleString()} of {totalItemCount.toLocaleString()} items
            {hasNextPage && (
              <span>
                {' • '}
                <span className="scroll-hint">
                  Scroll down to load more
                </span>
              </span>
            )}
          </p>
        </footer>
      )}
    </main>
  );
}

// Simple debounce utility
function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

export default Items;