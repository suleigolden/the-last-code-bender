import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { getRouteMeta } from '@/lib/seo';

function setMeta(selector: string, attr: 'content', value: string) {
  document.head.querySelector(selector)?.setAttribute(attr, value);
}

/** Keeps the document title, description, canonical and social tags in sync with the current route. */
export function useRouteMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const { title, description } = getRouteMeta(pathname);
    document.title = title;
    setMeta('meta[name="title"]', 'content', title);
    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', description);

    const url = `${window.location.origin}${pathname}`;
    document.head.querySelector('link[rel="canonical"]')?.setAttribute('href', url);
    setMeta('meta[property="og:url"]', 'content', url);
    setMeta('meta[name="twitter:url"]', 'content', url);
  }, [pathname]);
}
