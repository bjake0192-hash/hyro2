import { useEffect } from 'react';

/**
 * Custom hook to set the page title dynamically
 * @param title - The title to set (will be appended with " | Hyro")
 * @param dependencies - Optional dependencies array to update title when they change
 */
export function usePageTitle(title: string | null | undefined, dependencies: any[] = []) {
  useEffect(() => {
    if (title) {
      document.title = `${title} | Hyro`;
    } else {
      document.title = 'Hyro - Rent Anything, Safe, Speedy, Sorted.';
    }
    
    // Cleanup: reset to default when component unmounts
    return () => {
      document.title = 'Hyro - Rent Anything, Safe, Speedy, Sorted.';
    };
  }, [title, ...dependencies]);
}

