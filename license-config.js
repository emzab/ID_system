(function () {
  const config = {
    owner: "Emmanuel Betinol",
    // You can add more keys in this list.
    allowedKeys: [
      "EMMANUELBETINOL-PRO-2026-X9QK-7M2D-L4NP"
    ]
  };

  window.IDCARD_LICENSE = config;

  window.getIdCardLicenseConfig = function getIdCardLicenseConfig() {
    return {
      owner: String(config.owner || "").trim(),
      allowedKeys: Array.isArray(config.allowedKeys) ? config.allowedKeys.map((k) => String(k || "").trim()).filter(Boolean) : []
    };
  };
})();