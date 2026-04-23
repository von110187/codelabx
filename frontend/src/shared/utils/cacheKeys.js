export const CACHE_KEYS = {
  PAGE_DATA: (id) => `page:${id || 'home'}`,
  SIDEBAR:   (offset, limit) => `sidebar:${offset}:${limit}`,
};
