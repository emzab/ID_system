(function () {
  // Default project values (used as initial values in setup screen).
  const defaultConfig = {
    url: "https://ngpeixlnnllbaxhdhgzk.supabase.co",
    anonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5ncGVpeGxubmxsYmF4aGRoZ3prIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM0OTM1NzYsImV4cCI6MjA4OTA2OTU3Nn0.06bzdGQ2-EZ4m2YqxhXgdvLz6uHJpK35BghJnmG1mMY",
    // Public URL for phone scan links (use your hosted domain for always-on preview).
    publicBaseUrl: "https://arseniuretted-chauncey-oversteadily.ngrok-free.dev/"
  };

  const setupDoneKey = "idCardSupabaseSetupDoneV1";
  const licenseActivatedKey = "idCardLicenseActivatedV1";
  const storageUrlKey = "idCardSupabaseUrlV1";
  const storageAnonKey = "idCardSupabaseAnonKeyV1";
  const storagePublicBaseKey = "idCardSupabasePublicBaseUrlV1";

  function readLocalConfig() {
    try {
      const url = String(window.localStorage.getItem(storageUrlKey) || "").trim();
      const anonKey = String(window.localStorage.getItem(storageAnonKey) || "").trim();
      const publicBaseUrl = String(window.localStorage.getItem(storagePublicBaseKey) || "").trim();
      if (!url || !anonKey) return null;
      return { url, anonKey, publicBaseUrl };
    } catch {
      return null;
    }
  }

  const localConfig = readLocalConfig();
  const config = localConfig || defaultConfig;

  window.IDCARD_SUPABASE = config;

  window.getIdCardSupabaseConfig = function getIdCardSupabaseConfig() {
    return {
      url: String(config.url || "").trim(),
      anonKey: String(config.anonKey || "").trim(),
      publicBaseUrl: String(config.publicBaseUrl || "").trim()
    };
  };

  window.getIdCardSupabaseDefaultConfig = function getIdCardSupabaseDefaultConfig() {
    return {
      url: String(defaultConfig.url || "").trim(),
      anonKey: String(defaultConfig.anonKey || "").trim(),
      publicBaseUrl: String(defaultConfig.publicBaseUrl || "").trim()
    };
  };

  (function ensureSetupOnFirstRun() {
    try {
      const path = String((window.location && window.location.pathname) || "").toLowerCase();
      const onSetupPage = path.endsWith("/setup.html") || path.endsWith("setup.html");
      if (onSetupPage) return;
      const done = String(window.localStorage.getItem(setupDoneKey) || "").trim() === "1";
      const licensed = String(window.localStorage.getItem(licenseActivatedKey) || "").trim() === "1";
      if (done && licensed) return;
      const nextPath = window.location.pathname + (window.location.search || "");
      const next = encodeURIComponent(nextPath || "/index.html");
      window.location.replace("setup.html?next=" + next);
    } catch {
      // ignore setup redirect failures
    }
  })();
})();