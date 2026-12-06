import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT_DIR, "dist");
const OUTPUT_FILE = path.join(ROOT_DIR, "offline-preview.html");

function walkHtmlFiles(dirPath) {
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkHtmlFiles(full));
    } else if (entry.isFile() && entry.name.endsWith(".html")) {
      results.push(full);
    }
  }
  return results.sort();
}

function fileToRoute(htmlFile) {
  const rel = path.relative(DIST_DIR, htmlFile).replace(/\\/g, "/");
  if (rel === "index.html") return "/";
  if (rel.endsWith("/index.html")) return `/${rel.slice(0, -"index.html".length)}`;
  return `/${rel}`;
}

function categorizeRoute(route) {
  if (route === "/" || ["/ranking/", "/providers/", "/tier-list/", "/database/", "/search/"].includes(route)) {
    return "1. 首页与核心榜单";
  }
  if (route.startsWith("/reviews/")) return "2. 品牌评测（20 家）";
  if (route.startsWith("/compare/")) return "3. 方案对比";
  if (route.startsWith("/recommend/")) return "4. 采购专题";
  if (route.startsWith("/guides/")) return "5. 深度指南";
  if (route.startsWith("/clients/")) return "6. 客户端适配";
  if (route.startsWith("/issues/")) return "7. 常见问题排障";
  return "8. 方法论与信任页";
}

function collectSharedCss() {
  const astroDir = path.join(DIST_DIR, "_astro");
  if (!fs.existsSync(astroDir)) return "";
  const cssFiles = fs
    .readdirSync(astroDir)
    .filter((f) => f.endsWith(".css"))
    .sort();
  return cssFiles
    .map((f) => fs.readFileSync(path.join(astroDir, f), "utf8"))
    .join("\n");
}

function escapeForInlineScript(str) {
  return str.replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
}

function buildOfflineHtml() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error("未找到 dist/ 目录，请先执行 `npm run build` 构建静态站点。");
  }

  const sharedCss = collectSharedCss();
  const htmlFiles = walkHtmlFiles(DIST_DIR);
  const pages = {};
  const catalog = [];

  for (const file of htmlFiles) {
    const route = fileToRoute(file);
    let html = fs.readFileSync(file, "utf8");
    const titleMatch = html.match(/<title>([\s\S]*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1].trim() : route;

    // Strip external Vite stylesheet links; sharedCss is injected once dynamically by the offline shell
    html = html.replace(/<link\b[^>]*rel=["']stylesheet["'][^>]*\/?>/gi, "");

    pages[route] = html;
    catalog.push({
      route,
      title,
      group: categorizeRoute(route),
    });
  }

  catalog.sort((a, b) => {
    if (a.group !== b.group) return a.group.localeCompare(b.group, "zh-CN");
    if (a.route === "/") return -1;
    if (b.route === "/") return 1;
    return a.route.localeCompare(b.route);
  });

  const payloadJson = escapeForInlineScript(JSON.stringify({ sharedCss, pages, catalog }));

  const shell = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>2027 变体 B 离线全站预览包（共 ${catalog.length} 页）</title>
  <style>
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      height: 100%;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, "PingFang SC", "Microsoft YaHei", sans-serif;
      background: #FAF8F5;
      color: #18181B;
      overflow: hidden;
    }
    .shell {
      display: flex;
      flex-direction: column;
      height: 100vh;
      width: 100vw;
    }
    .toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      height: 48px;
      padding: 0 14px;
      background: #18181B;
      color: #FAF8F5;
      border-bottom: 1px solid #27272A;
      flex-shrink: 0;
      overflow-x: auto;
    }
    .toolbar-group {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .badge {
      background: #C2410C;
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 999px;
      white-space: nowrap;
    }
    .btn {
      background: #27272A;
      color: #F4F4F5;
      border: 1px solid #3F3F46;
      border-radius: 6px;
      padding: 4px 9px;
      font-size: 12px;
      cursor: pointer;
      white-space: nowrap;
    }
    .btn:hover:not(:disabled) {
      background: #C2410C;
      border-color: #C2410C;
      color: #FFFFFF;
    }
    .btn:disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }
    .route-select {
      max-width: 320px;
      background: #27272A;
      color: #FFFFFF;
      border: 1px solid #3F3F46;
      border-radius: 6px;
      padding: 4px 8px;
      font-size: 12px;
      cursor: pointer;
    }
    .route-pill {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
      color: #FED7AA;
      background: #27272A;
      padding: 3px 8px;
      border-radius: 6px;
      max-width: 240px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .frame {
      flex: 1;
      width: 100%;
      border: 0;
      background: #FAF8F5;
    }
  </style>
</head>
<body>
  <div class="shell">
    <div class="toolbar">
      <div class="toolbar-group">
        <span class="badge">离线单文件预览 · ${catalog.length} 页</span>
        <button type="button" class="btn" id="btn-back" title="上一页">← 后退</button>
        <button type="button" class="btn" id="btn-forward" title="下一页">前进 →</button>
        <button type="button" class="btn" id="btn-home" title="回到首页总览">首页总览</button>
      </div>
      <div class="toolbar-group">
        <select id="page-select" class="route-select" aria-label="选择离线页面"></select>
        <span id="route-pill" class="route-pill">/</span>
      </div>
      <div class="toolbar-group">
        <button type="button" class="btn" data-jump="/ranking/">精选榜</button>
        <button type="button" class="btn" data-jump="/providers/">全部20家</button>
        <button type="button" class="btn" data-jump="/compare/">1v1对比</button>
        <button type="button" class="btn" data-jump="/recommend/">8大专题</button>
        <button type="button" class="btn" data-jump="/methodology/">评分公式</button>
      </div>
    </div>
    <iframe id="preview-frame" class="frame" title="离线站点预览窗口"></iframe>
  </div>

  <script id="offline-bundle-data" type="application/json">${payloadJson}</script>
  <script>
    (() => {
      const bundle = JSON.parse(document.getElementById("offline-bundle-data").textContent);
      const frame = document.getElementById("preview-frame");
      const selectEl = document.getElementById("page-select");
      const pillEl = document.getElementById("route-pill");
      const btnBack = document.getElementById("btn-back");
      const btnForward = document.getElementById("btn-forward");
      const btnHome = document.getElementById("btn-home");

      const groups = new Map();
      for (const item of bundle.catalog) {
        if (!groups.has(item.group)) groups.set(item.group, []);
        groups.get(item.group).push(item);
      }
      for (const [groupName, items] of groups.entries()) {
        const og = document.createElement("optgroup");
        og.label = groupName;
        for (const item of items) {
          const opt = document.createElement("option");
          opt.value = item.route;
          opt.textContent = item.route + " — " + item.title.slice(0, 36);
          og.appendChild(opt);
        }
        selectEl.appendChild(og);
      }

      const historyStack = [];
      let historyIndex = -1;

      function normalizeRoute(raw) {
        if (!raw) return "/";
        let clean = raw.split("#")[0].split("?")[0].trim();
        if (!clean.startsWith("/")) clean = "/" + clean;
        if (clean !== "/" && !clean.endsWith("/") && !/\\.[a-z0-9]+$/i.test(clean)) {
          clean += "/";
        }
        return clean;
      }

      function buildSrcDoc(rawHtml, route, hash, query) {
        const styleTag = "<style>" + bundle.sharedCss + "</style>";
        const bridgeScript =
          "<script>" +
          "window.__OFFLINE_ROUTE__=" + JSON.stringify(route) + ";" +
          "window.__OFFLINE_HASH__=" + JSON.stringify(hash || "") + ";" +
          "window.__OFFLINE_QUERY__=" + JSON.stringify(query || "") + ";" +
          "(function(){" +
          "document.addEventListener('click',function(e){" +
          "var a=e.target&&e.target.closest?e.target.closest('a'):null;" +
          "if(!a)return;" +
          "var href=a.getAttribute('href')||'';" +
          "if(!href||href.startsWith('mailto:')||href.startsWith('tel:'))return;" +
          "if(href.startsWith('http://')||href.startsWith('https://'))return;" +
          "if(href.startsWith('#')){return;}" +
          "e.preventDefault();" +
          "var parts=href.split('#');" +
          "var pathAndQ=parts[0].split('?');" +
          "var q='';" +
          "if(pathAndQ[1]){try{q=new URLSearchParams(pathAndQ[1]).get('q')||'';}catch(err){}}" +
          "window.parent.postMessage({type:'OFFLINE_NAV',route:pathAndQ[0],hash:parts[1]||'',query:q},'*');" +
          "},true);" +
          "document.addEventListener('submit',function(e){" +
          "var form=e.target;" +
          "if(!form||!form.getAttribute)return;" +
          "var action=form.getAttribute('action')||'';" +
          "if(action.indexOf('/search')!==-1){" +
          "e.preventDefault();" +
          "var qInput=form.querySelector('input[name=q]');" +
          "window.parent.postMessage({type:'OFFLINE_NAV',route:'/search/',hash:'',query:qInput?qInput.value:''},'*');" +
          "}" +
          "},true);" +
          "window.addEventListener('DOMContentLoaded',function(){" +
          "if(window.__OFFLINE_QUERY__){" +
          "var sInput=document.getElementById('search-input');" +
          "if(sInput){sInput.value=window.__OFFLINE_QUERY__;sInput.dispatchEvent(new Event('input'));}" +
          "}" +
          "if(window.__OFFLINE_HASH__){" +
          "var el=document.getElementById(window.__OFFLINE_HASH__);" +
          "if(el)el.scrollIntoView();" +
          "}" +
          "});" +
          "})();" +
          "<\\/script>";

        let out = rawHtml;
        if (out.includes("</head>")) {
          out = out.replace("</head>", styleTag + "</head>");
        } else {
          out = styleTag + out;
        }
        if (out.includes("</body>")) {
          out = out.replace("</body>", bridgeScript + "</body>");
        } else {
          out = out + bridgeScript;
        }
        return out;
      }

      function updateNavButtons() {
        btnBack.disabled = historyIndex <= 0;
        btnForward.disabled = historyIndex >= historyStack.length - 1;
      }

      function navigate(rawRoute, options) {
        const opts = options || {};
        const route = normalizeRoute(rawRoute);
        const rawHtml = bundle.pages[route];
        if (!rawHtml) {
          alert("离线包中未包含静态路由: " + route + "（如 feed.xml 或 sitemap-*.xml 属于 XML 接口而非 HTML 页面）");
          return;
        }
        if (!opts.fromHistory) {
          historyStack.splice(historyIndex + 1);
          historyStack.push({ route, hash: opts.hash || "", query: opts.query || "" });
          historyIndex = historyStack.length - 1;
        }
        selectEl.value = route;
        pillEl.textContent = opts.query ? route + "?q=" + opts.query : (opts.hash ? route + "#" + opts.hash : route);
        frame.srcdoc = buildSrcDoc(rawHtml, route, opts.hash, opts.query);
        try {
          window.location.hash = "route=" + encodeURIComponent(route);
        } catch (err) {}
        updateNavButtons();
      }

      window.addEventListener("message", (event) => {
        const data = event.data;
        if (data && data.type === "OFFLINE_NAV") {
          navigate(data.route, { hash: data.hash, query: data.query });
        }
      });

      selectEl.addEventListener("change", () => navigate(selectEl.value));
      btnHome.addEventListener("click", () => navigate("/"));
      btnBack.addEventListener("click", () => {
        if (historyIndex > 0) {
          historyIndex -= 1;
          const item = historyStack[historyIndex];
          navigate(item.route, { hash: item.hash, query: item.query, fromHistory: true });
        }
      });
      btnForward.addEventListener("click", () => {
        if (historyIndex < historyStack.length - 1) {
          historyIndex += 1;
          const item = historyStack[historyIndex];
          navigate(item.route, { hash: item.hash, query: item.query, fromHistory: true });
        }
      });
      document.querySelectorAll("[data-jump]").forEach((btn) => {
        btn.addEventListener("click", () => navigate(btn.getAttribute("data-jump")));
      });

      let initialRoute = "/";
      if (window.location.hash && window.location.hash.startsWith("#route=")) {
        try {
          initialRoute = decodeURIComponent(window.location.hash.slice("#route=".length)) || "/";
        } catch (err) {}
      }
      if (!bundle.pages[normalizeRoute(initialRoute)]) initialRoute = "/";
      navigate(initialRoute);
    })();
  </script>
</body>
</html>`;

  fs.writeFileSync(OUTPUT_FILE, shell, "utf8");
  const sizeMb = (Buffer.byteLength(shell, "utf8") / (1024 * 1024)).toFixed(2);
  console.log(`[Offline Preview OK] Generated ${path.relative(ROOT_DIR, OUTPUT_FILE)} (${catalog.length} pages, ${sizeMb} MB)`);
}

buildOfflineHtml();
