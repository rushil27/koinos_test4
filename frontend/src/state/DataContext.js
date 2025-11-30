import React, { createContext, useCallback, useContext, useState, useRef } from 'react';

const DataContext = createContext();

export function DataProvider({ children }) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    pageSize: 10,
    total: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPrevPage: false
  });
  const [search, setSearch] = useState({
    query: '',
    totalItems: 0,
    filteredItems: 0
  });
  const [loading, setLoading] = useState(false);
  const abortControllerRef = useRef(null);

  const fetchItems = useCallback(async (options = {}, signal) => {
    const { page = 1, pageSize = 10, query = '' } = options;
    
    // Cancel any existing request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }

    // Create new abort controller for this request
    const controller = new AbortController();
    abortControllerRef.current = controller;

    // Use provided signal or the controller's signal
    const requestSignal = signal || controller.signal;

    try {
      setLoading(true);
      
      // Build query parameters
      const params = new URLSearchParams({
        page: page.toString(),
        pageSize: pageSize.toString()
      });
      
      if (query.trim()) {
        params.append('q', query.trim());
      }

      const res = await fetch(`http://localhost:3001/api/items?${params.toString()}`, {
        signal: requestSignal
      });
      
      if (!requestSignal.aborted) {
        const responseData = await res.json();
        
        // Handle both paginated and legacy response formats
        if (responseData.data && responseData.pagination) {
          // New paginated format - always replace items for virtualization
          // The component will handle accumulation
          setItems(responseData.data);
          setPagination(responseData.pagination);
          setSearch(responseData.search);
        } else {
          // Legacy format (array of items)
          setItems(responseData);
          setPagination({
            page: 1,
            pageSize: responseData.length,
            total: responseData.length,
            totalPages: 1,
            hasNextPage: false,
            hasPrevPage: false
          });
          setSearch({
            query: query || '',
            totalItems: responseData.length,
            filteredItems: responseData.length
          });
        }
      }
    } catch (error) {
      // Don't set state or throw if request was aborted
      if (!requestSignal.aborted) {
        throw error;
      }
    } finally {
      if (!requestSignal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  // Legacy fetchItems for backward compatibility
  const fetchItemsLegacy = useCallback(async (signal) => {
    return fetchItems({ page: 1, pageSize: 500, query: '' }, signal);
  }, [fetchItems]);

  return (
    <DataContext.Provider value={{ 
      items, 
      pagination, 
      search, 
      loading,
      fetchItems
    }}>
      {children}
    </DataContext.Provider>
  );
}

export const useData = () => useContext(DataContext);