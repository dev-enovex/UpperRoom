
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

export default function SEO({ title, description }) {
  const location = useLocation();

  useEffect(() => {
    document.title = title;

    const setMeta = (attribute, key, content) => {
      let element = document.querySelector(
        `meta[${attribute}="${key}"]`
      );

      if (!element) {
        element = document.createElement('meta');
        element.setAttribute(attribute, key);
        document.head.appendChild(element);
      }

      element.setAttribute('content', content);
    };

    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta(
      'property',
      'og:url',
      `https://www.upperroomsoarcompany.com${location.pathname}`
    );

    let canonical = document.querySelector('link[rel="canonical"]');

    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }

    canonical.setAttribute(
      'href',
      `https://www.upperroomsoarcompany.com${location.pathname}`
    );
  }, [title, description, location.pathname]);

  return null;
}
