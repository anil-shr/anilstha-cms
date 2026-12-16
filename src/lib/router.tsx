import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';

interface RouterContextType {
  path: string;
  search: string;
  navigate: (to: string) => void;
  params: Record<string, string>;
}

const RouterContext = createContext<RouterContextType>({
  path: '/',
  search: '',
  navigate: () => {},
  params: {},
});

export const useRouter = () => useContext(RouterContext);

// Normalize path: clean query params, hashes, decode percent-encoding, and remove trailing slash (except root '/')
export const normalizePath = (rawPath: string): string => {
  if (!rawPath) return '/';
  const clean = rawPath.split('?')[0].split('#')[0];
  let decoded = clean;
  try {
    decoded = decodeURIComponent(clean);
  } catch {
    decoded = clean;
  }
  const trimmed = decoded.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
};

export const RouterProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const getInitialPath = (): string => {
    if (typeof window === 'undefined') return '/';
    const hash = window.location.hash;
    if (hash && hash.startsWith('#/')) {
      return normalizePath(hash.slice(1));
    }
    return normalizePath(window.location.pathname);
  };

  const getInitialSearch = (): string => {
    if (typeof window === 'undefined') return '';
    const hash = window.location.hash;
    if (hash && hash.startsWith('#/') && hash.includes('?')) {
      return '?' + hash.split('?')[1];
    }
    return window.location.search || '';
  };

  const [path, setPath] = useState<string>(getInitialPath);
  const [search, setSearch] = useState<string>(getInitialSearch);

  useEffect(() => {
    const handlePopState = () => {
      const hash = window.location.hash;
      if (hash && hash.startsWith('#/')) {
        const sliced = hash.slice(1);
        setPath(normalizePath(sliced));
        setSearch(sliced.includes('?') ? '?' + sliced.split('?')[1] : '');
      } else {
        setPath(normalizePath(window.location.pathname));
        setSearch(window.location.search || '');
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = useCallback((to: string) => {
    const targetUrl = to || '/';
    const normalizedTo = normalizePath(targetUrl);
    const qIdx = targetUrl.indexOf('?');
    const hashIdx = targetUrl.indexOf('#');
    const nextSearch =
      qIdx >= 0
        ? targetUrl.slice(qIdx, hashIdx > qIdx ? hashIdx : undefined)
        : '';

    if (typeof window !== 'undefined') {
      const currentFull = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      const normalizedTargetFull =
        targetUrl.startsWith('/') ? targetUrl : `/${targetUrl}`;
      const currentNorm = normalizePath(window.location.pathname);
      if (normalizedTargetFull === currentFull && normalizedTo === currentNorm) return;
      const hashChanged = targetUrl.includes('#');
      window.history.pushState({}, '', normalizedTargetFull);
      setPath(normalizedTo);
      setSearch(nextSearch);
      if (hashChanged) {
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      setPath(normalizedTo);
      setSearch(nextSearch);
    }
  }, []);

  // Helper to extract route parameters
  const getParams = (): Record<string, string> => {
    // Check /work/:slug
    const workMatch = path.match(/^\/work\/([^/]+)$/);
    if (workMatch) {
      return { slug: workMatch[1] };
    }
    // Check /blog/category/:slug
    const blogCategoryMatch = path.match(/^\/blog\/category\/([^/]+)$/);
    if (blogCategoryMatch) {
      return { categorySlug: blogCategoryMatch[1] };
    }
    // Check /blog/tag/:slug
    const blogTagMatch = path.match(/^\/blog\/tag\/([^/]+)$/);
    if (blogTagMatch) {
      return { tagSlug: blogTagMatch[1] };
    }
    // Check /blog/author/:slug
    const blogAuthorMatch = path.match(/^\/blog\/author\/([^/]+)$/);
    if (blogAuthorMatch) {
      return { authorSlug: blogAuthorMatch[1] };
    }
    // Check /blog/:slug (excluding /blog/search)
    const blogMatch = path.match(/^\/blog\/([^/]+)$/);
    if (blogMatch && blogMatch[1] !== 'search') {
      return { slug: blogMatch[1] };
    }
    // Check /arcade/:arcadeSlug
    const arcadeMatch = path.match(/^\/arcade\/([^/]+)$/);
    if (arcadeMatch) {
      return { arcadeSlug: arcadeMatch[1] };
    }
    // Check /admin/projects/:id
    const adminProjMatch = path.match(/^\/admin\/projects\/([^/]+)$/);
    if (adminProjMatch && adminProjMatch[1] !== 'new') {
      return { id: adminProjMatch[1] };
    }
    // Check /admin/blog/:id
    const adminBlogMatch = path.match(/^\/admin\/blog\/([^/]+)$/);
    if (adminBlogMatch && adminBlogMatch[1] !== 'new') {
      return { id: adminBlogMatch[1] };
    }
    return {};
  };

  return (
    <RouterContext.Provider value={{ path, search, navigate, params: getParams() }}>
      {children}
    </RouterContext.Provider>
  );
};

export const Link: React.FC<{
  to: string;
  children: React.ReactNode;
  className?: string;
  activeClassName?: string;
  onClick?: () => void;
  [key: string]: any;
}> = ({ to, children, className = '', activeClassName = '', onClick, ...props }) => {
  const { path, navigate } = useRouter();
  const normalizedTo = normalizePath(to);
  const isActive = path === normalizedTo || (normalizedTo !== '/' && path.startsWith(normalizedTo));

  const handleClick = (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // Allow opening in new tab
    e.preventDefault();
    if (onClick) onClick();
    navigate(to);
  };

  return (
    <a
      href={to}
      onClick={handleClick}
      className={`${className} ${isActive ? activeClassName : ''}`}
      {...props}
    >
      {children}
    </a>
  );
};
