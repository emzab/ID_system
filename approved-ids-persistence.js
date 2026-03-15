(function () {
  const storageKey = "idCardCreatorApprovedIdsV1";
  const cloudStore = window.idCardCloudStore || null;

  function readPersisted() {
    try {
      const cloudRaw = cloudStore ? cloudStore.getItem(storageKey) : null;
      if (cloudRaw && typeof cloudRaw === "string") {
        const parsed = JSON.parse(cloudRaw);
        if (Array.isArray(parsed)) {
          try {
            window.localStorage.setItem(storageKey, cloudRaw);
          } catch {}
          return parsed;
        }
      }
    } catch {}

    try {
      const localRaw = window.localStorage.getItem(storageKey);
      if (!localRaw) return [];
      const parsed = JSON.parse(localRaw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function persist(records) {
    const safe = Array.isArray(records) ? records : [];
    const raw = JSON.stringify(safe);
    try {
      if (cloudStore) cloudStore.setItem(storageKey, raw);
    } catch {}
    try {
      window.localStorage.setItem(storageKey, raw);
    } catch {}
  }

  const origSetApprovedIdsCache = typeof window.setApprovedIdsCache === "function" ? window.setApprovedIdsCache : null;
  const origLoadApprovedIds = typeof window.loadApprovedIds === "function" ? window.loadApprovedIds : null;

  if (origSetApprovedIdsCache) {
    window.setApprovedIdsCache = function patchedSetApprovedIdsCache(records) {
      origSetApprovedIdsCache(records);
      persist(records);
    };
  }

  if (origLoadApprovedIds) {
    window.loadApprovedIds = function patchedLoadApprovedIds() {
      const current = origLoadApprovedIds();
      if (Array.isArray(current) && current.length) return current;
      const persisted = readPersisted();
      if (persisted.length && typeof window.setApprovedIdsCache === "function") {
        window.setApprovedIdsCache(persisted);
      }
      const refreshed = origLoadApprovedIds();
      return Array.isArray(refreshed) ? refreshed : persisted;
    };
  }

  // Initial hydration to avoid losing approved IDs when cloud sync is unavailable.
  if (typeof window.setApprovedIdsCache === "function") {
    const persisted = readPersisted();
    if (persisted.length) {
      window.setApprovedIdsCache(persisted);
    }
  }
})();
