const { app, BrowserWindow, shell } = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const fsp = fs.promises;
const http = require("http");
const os = require("os");
const path = require("path");

const ROOT_DIR = __dirname;
const QR_BASE_KEY = "idCardCreatorQrBaseUrlV1";
const PREFERRED_PORT = Number(process.env.PORT || 11195);
const ENABLE_NGROK = process.env.ENABLE_NGROK !== "0";
const NGROK_BIN = process.env.NGROK_BIN || "ngrok";
const NETWORK_CHECK_INTERVAL_MS = 4000;

let staticServer = null;
let localBaseUrl = "";
let lanBaseUrl = "";
let ngrokBaseUrl = "";
let ngrokProcess = null;
let staticServerPort = 0;
let networkWatcher = null;

function applyQrBaseUrlToWindow(win, baseUrl) {
  if (!win || win.isDestroyed()) return;
  const js = baseUrl
    ? `window.localStorage.setItem(${JSON.stringify(QR_BASE_KEY)}, ${JSON.stringify(baseUrl)});`
    : `window.localStorage.removeItem(${JSON.stringify(QR_BASE_KEY)});`;
  win.webContents.executeJavaScript(js).catch(() => {});
}

function applyQrBaseUrlToAllWindows(baseUrl) {
  const wins = BrowserWindow.getAllWindows();
  wins.forEach((win) => applyQrBaseUrlToWindow(win, baseUrl));
}

function getQrBaseUrl() {
  return ngrokBaseUrl || lanBaseUrl || "";
}

function refreshLanBaseUrl() {
  if (!staticServerPort) return false;
  const lanIp = getPreferredLanIp();
  const nextLanBaseUrl = lanIp ? `http://${lanIp}:${staticServerPort}/` : "";
  if (nextLanBaseUrl === lanBaseUrl) return false;

  lanBaseUrl = nextLanBaseUrl;
  return true;
}

function startNetworkWatcher() {
  if (networkWatcher || !staticServerPort) return;

  networkWatcher = setInterval(() => {
    if (!refreshLanBaseUrl()) return;
    applyQrBaseUrlToAllWindows(getQrBaseUrl());
    console.log(`[network] LAN URL updated: ${lanBaseUrl || "none"}`);
  }, NETWORK_CHECK_INTERVAL_MS);
}

function stopNetworkWatcher() {
  if (!networkWatcher) return;
  clearInterval(networkWatcher);
  networkWatcher = null;
}

function maybeStartNgrok(port, mainWindow, usePooling = false) {
  if (!ENABLE_NGROK || !port || ngrokProcess) return;

  const args = ["http", String(port), "--log", "stdout", "--log-format", "logfmt"];
  if (usePooling) args.push("--pooling-enabled");

  let shouldRetryWithPooling = false;

  try {
    ngrokProcess = spawn(NGROK_BIN, args, { windowsHide: true });
  } catch {
    ngrokProcess = null;
    return;
  }

  const handleOutput = (chunk) => {
    const text = String(chunk || "");

    if (!usePooling && text.includes("ERR_NGROK_334")) {
      shouldRetryWithPooling = true;
      try {
        ngrokProcess.kill();
      } catch {
        // ignore kill errors
      }
      return;
    }

    const m = text.match(/url=(https:\/\/[^\s]+)/i);
    if (!m || !m[1]) return;
    const nextBase = `${m[1].replace(/\/+$/, "")}/`;
    if (nextBase === ngrokBaseUrl) return;

    ngrokBaseUrl = nextBase;
    applyQrBaseUrlToAllWindows(getQrBaseUrl());
    console.log(`[ngrok] tunnel ready: ${ngrokBaseUrl}`);
  };

  ngrokProcess.stdout.on("data", handleOutput);
  ngrokProcess.stderr.on("data", handleOutput);
  ngrokProcess.on("error", () => {
    ngrokProcess = null;
  });
  ngrokProcess.on("close", () => {
    ngrokProcess = null;
    ngrokBaseUrl = "";
    applyQrBaseUrlToAllWindows(getQrBaseUrl());

    if (shouldRetryWithPooling && !usePooling) {
      console.log("[ngrok] endpoint already online; retrying with pooling enabled");
      maybeStartNgrok(port, mainWindow, true);
    }
  });
}
function stopNgrok() {
  if (!ngrokProcess) return;
  try {
    ngrokProcess.kill();
  } catch {
    // ignore kill errors
  }
  ngrokProcess = null;
}

function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".js":
      return "application/javascript; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".json":
      return "application/json; charset=utf-8";
    case ".svg":
      return "image/svg+xml";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".ico":
      return "image/x-icon";
    default:
      return "application/octet-stream";
  }
}

function getPreferredLanIp() {
  const interfaces = os.networkInterfaces();
  const all = [];
  const skipName = /(vEthernet|Hyper-V|VMware|VirtualBox|WSL|Loopback|Tailscale|ZeroTier|Hamachi)/i;

  const collect = (skipVirtual) => {
    Object.entries(interfaces || {}).forEach(([ifName, arr]) => {
      if (skipVirtual && skipName.test(String(ifName || ""))) return;
      (arr || []).forEach((entry) => {
        if (!entry) return;
        const family = entry.family;
        const isIpv4 = family === "IPv4" || family === 4;
        if (!isIpv4) return;
        if (entry.internal) return;
        const ip = String(entry.address || "").trim();
        if (!ip || ip.startsWith("169.254.")) return;
        all.push({ ifName, ip });
      });
    });
  };

  collect(true);
  if (!all.length) collect(false);
  if (!all.length) return "";

  const rank = (row) => {
    const ip = row.ip;
    const name = String(row.ifName || "").toLowerCase();
    let score = 20;
    if (ip.startsWith("192.168.")) score = 1;
    else if (ip.startsWith("10.")) score = 2;
    else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) score = 3;

    if (name.includes("wi-fi") || name.includes("wifi") || name.includes("wlan")) score -= 0.5;
    if (name.includes("ethernet") || name.includes("lan")) score -= 0.25;
    return score;
  };

  all.sort((a, b) => rank(a) - rank(b));
  return all[0] ? all[0].ip : "";
}

function resolveRequestedFile(urlPath) {
  let reqPath = String(urlPath || "/");
  const qIndex = reqPath.indexOf("?");
  if (qIndex >= 0) reqPath = reqPath.slice(0, qIndex);
  try {
    reqPath = decodeURIComponent(reqPath);
  } catch {
    return null;
  }
  if (!reqPath || reqPath === "/") reqPath = "/index.html";

  const normalized = path.normalize(reqPath).replace(/^([/\\])+/, "");
  const absPath = path.resolve(ROOT_DIR, normalized);
  if (!absPath.startsWith(ROOT_DIR)) return null;
  return absPath;
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const filePath = resolveRequestedFile(req.url || "/");
        if (!filePath) {
          res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("Bad request");
          return;
        }

        const stat = await fsp.stat(filePath).catch(() => null);
        if (!stat || !stat.isFile()) {
          res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
          res.end("Not found");
          return;
        }

        res.writeHead(200, {
          "Content-Type": getMimeType(filePath),
          "Cache-Control": "no-store"
        });
        fs.createReadStream(filePath).pipe(res);
      } catch {
        res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Server error");
      }
    });

    const finalize = () => {
      const addr = server.address();
      const port = addr && typeof addr === "object" ? addr.port : 0;
      staticServer = server;
      staticServerPort = port;
      localBaseUrl = `http://127.0.0.1:${port}/`;
      const lanIp = getPreferredLanIp();
      lanBaseUrl = lanIp ? `http://${lanIp}:${port}/` : "";
      resolve({ port, lanIp });
    };

    server.once("error", (err) => {
      if (err && err.code === "EADDRINUSE") {
        server.listen(0, "0.0.0.0", finalize);
        return;
      }
      reject(err);
    });
    server.listen(PREFERRED_PORT, "0.0.0.0", finalize);
  });
}

function createSplashWindow() {
  const splash = new BrowserWindow({
    width: 520,
    height: 300,
    frame: false,
    transparent: false,
    alwaysOnTop: true,
    resizable: false,
    movable: true,
    autoHideMenuBar: true,
    backgroundColor: "#0a0a0c",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  splash.loadURL(
    "data:text/html;charset=UTF-8," +
      encodeURIComponent(`
        <!doctype html>
        <html>
          <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            <title>ID Card Generator</title>
            <style>
              :root { color-scheme: dark; }
              html, body { height: 100%; margin: 0; }
              body {
                display: grid;
                place-items: center;
                background:
                  radial-gradient(circle at 15% 10%, rgba(255,255,255,.08), transparent 36%),
                  radial-gradient(circle at 85% 0%, rgba(150,150,160,.08), transparent 36%),
                  linear-gradient(180deg, #121216, #060607);
                color: #f2f2f4;
                font-family: "Segoe UI", Arial, sans-serif;
              }
              .wrap {
                text-align: center;
                padding: 24px;
                border: 1px solid rgba(220,220,230,.22);
                border-radius: 14px;
                background: rgba(20,20,24,.85);
                box-shadow: 0 18px 40px rgba(0,0,0,.55);
                min-width: 360px;
              }
              h1 {
                margin: 0 0 8px;
                font-size: 26px;
                letter-spacing: .04em;
                text-transform: uppercase;
              }
              p {
                margin: 0;
                color: #c7c9cf;
                font-size: 15px;
              }
            </style>
          </head>
          <body>
            <div class="wrap">
              <h1>ID Card Generator</h1>
              <p>Created by Emmanuel Betinol</p>
            </div>
          </body>
        </html>
      `)
  );

  return splash;
}

function createWindow(startUrl) {
  const win = new BrowserWindow({
    width: 1366,
    height: 860,
    minWidth: 980,
    minHeight: 640,
    show: false,
    autoHideMenuBar: true,
    title: "ID Card Generator by Rafael Betinol",
    icon: path.join(__dirname, "assets", "rb.ico"),
    backgroundColor: "#0b0b0d",
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  if (startUrl) {
    win.loadURL(startUrl);
  } else {
    win.loadFile(path.join(__dirname, "index.html"));
  }

  win.webContents.on("did-finish-load", () => {
    applyQrBaseUrlToWindow(win, getQrBaseUrl());
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  return win;
}

app.whenReady().then(async () => {
  const splash = createSplashWindow();

  let startUrl = "";
  let serverPort = 0;
  try {
    const serverInfo = await startStaticServer();
    serverPort = Number(serverInfo && serverInfo.port) || 0;
    startUrl = `${localBaseUrl}index.html`;
  } catch {
    startUrl = "";
  }

  const mainWindow = createWindow(startUrl);
  maybeStartNgrok(serverPort, mainWindow);
  startNetworkWatcher();

  mainWindow.once("ready-to-show", () => {
    setTimeout(() => {
      if (!splash.isDestroyed()) splash.close();
      mainWindow.show();
    }, 1200);
  });

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(startUrl);
  });
});

app.on("window-all-closed", () => {
  stopNetworkWatcher();
  stopNgrok();
  if (staticServer) {
    try {
      staticServer.close();
    } catch {
      // ignore server close errors
    }
    staticServer = null;
    staticServerPort = 0;
  }
  if (process.platform !== "darwin") app.quit();
});


app.on("before-quit", () => {
  stopNetworkWatcher();
  stopNgrok();
});
