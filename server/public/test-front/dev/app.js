(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const LOG_KEY = "miniblog-dev-request-logs";
  const state = {
    accessToken: localStorage.getItem("test-access-token") || "",
    refreshToken: localStorage.getItem("test-refresh-token") || "",
    logs: loadLogs(),
    articleSearch: { text: "", match: "title", tags: [], cursor: "" },
    articleAssmt: { likeStatus: 0, starred: false },
    eventCursor: null,
    articleCommentCursor: null,
    separateCommentCursor: null,
    expandedComments: new Set(),
    currentArticleId: null,
    separateArticleId: null,
    originalArticle: null,
    currentManageArticle: null,
    objectUrls: new Set()
  };
  const DEFAULT_AVATAR = "/default-avatar.png";
  const TEST_ACCOUNTS = Object.freeze({
    "a@a.com": "67676767",
    "a@b.com": "91919191",
    "a@c.com": "78787878"
  });

  function loadLogs() {
    try {
      const saved = JSON.parse(localStorage.getItem(LOG_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch (error) {
      console.error("无法读取请求日志：", error);
      return [];
    }

  }

  function redact(value, key) {
    if (key && /(password|pwd|verify.?code|cap.?input|token)/i.test(key)) return "[已脱敏]";
    if (Array.isArray(value)) return value.map((item) => redact(item));
    if (value && typeof value === "object") {
      const clean = {};
      for (const [childKey, childValue] of Object.entries(value)) clean[childKey] = redact(childValue, childKey);
      return clean;
    }
    return value;
  }

  function queryParams(url) {
    const params = new URL(url, window.location.href).searchParams;
    const query = {};
    for (const [key, value] of params) {
      if (Object.prototype.hasOwnProperty.call(query, key)) {
        query[key] = Array.isArray(query[key]) ? [...query[key], value] : [query[key], value];
      } else {
        query[key] = value;
      }
    }
    return query;
  }

  function writeLogs() {
    state.logs = state.logs.slice(-120);
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(state.logs));
    } catch (error) {
      console.error("无法保存请求日志：", error);
    }
    renderLogs();
  }

  function renderLogs() {
    $("log-count").textContent = String(state.logs.length);
    const container = $("request-logs");
    container.replaceChildren();
    if (!state.logs.length) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "暂无请求记录。";
      container.appendChild(empty);
      return;
    }
    for (const entry of [...state.logs].reverse()) {
      const details = document.createElement("details");
      details.className = "log-entry";
      const summary = document.createElement("summary");
      const method = document.createElement("span");
      method.className = "log-method";
      method.textContent = entry.method;
      const purpose = document.createElement("strong");
      purpose.textContent = entry.purpose;
      const status = document.createElement("span");
      status.className = `log-status${entry.ok ? "" : " error"}`;
      status.textContent = entry.ok ? `HTTP ${entry.status}` : (entry.status ? `HTTP ${entry.status}` : "网络错误");
      const time = document.createElement("time");
      time.className = "log-time";
      time.textContent = entry.time;
      const url = document.createElement("span");
      url.className = "log-url";
      url.textContent = entry.url;
      summary.append(method, purpose, status, time, url);
      const content = document.createElement("div");
      content.className = "log-details";
      appendLogPart(content, "请求内容", entry.request);
      appendLogPart(content, "返回结果", entry.response);
      details.append(summary, content);
      container.appendChild(details);
    }
  }

  function appendLogPart(parent, title, value) {
    const heading = document.createElement("strong");
    heading.textContent = title;
    const pre = document.createElement("pre");
    pre.textContent = JSON.stringify(value, null, 2);
    parent.append(heading, pre);
  }

  async function api(method, url, body, options) {
    const opts = options || {};
    const headers = {};
    if (opts.auth && state.accessToken) headers.Authorization = `Bearer ${state.accessToken}`;
    if (body !== undefined && !opts.form) headers["Content-Type"] = "application/json";
    let requestBody = body;
    let loggedBody = body;
    if (opts.form && body instanceof FormData) {
      loggedBody = {};
      for (const [key, value] of body.entries()) {
        loggedBody[key] = value instanceof File
          ? { name: value.name, size: value.size, type: value.type }
          : value;
      }
    }
    const entry = {
      time: new Date().toLocaleString("zh-CN", { hour12: false }),
      method,
      url,
      purpose: opts.purpose || `${method} ${url}`,
      request: redact({
        headers: opts.auth ? { Authorization: "Bearer [已脱敏]" } : {},
        query: queryParams(url),
        body: loggedBody === undefined ? null : loggedBody
      }),
      response: null,
      status: null,
      ok: false
    };

    try {
      const response = await fetch(url, {
        method,
        headers,
        body: requestBody === undefined ? undefined : (opts.form ? requestBody : JSON.stringify(requestBody))
      });
      if (opts.binary) {
        const blob = await response.blob();
        entry.status = response.status;
        entry.ok = response.ok;
        entry.response = {
          contentType: response.headers.get("Content-Type"),
          size: blob.size,
          filename: response.headers.get("Content-Disposition")
        };
        state.logs.push(entry);
        writeLogs();
        return { ok: response.ok, status: response.status, data: blob, headers: response.headers };
      }
      const text = await response.text();
      let data;
      try { data = text ? JSON.parse(text) : null; } catch { data = text; }
      entry.status = response.status;
      entry.ok = response.ok;
      entry.response = redact(data);
      state.logs.push(entry);
      writeLogs();
      return { ok: response.ok, status: response.status, data, headers: response.headers };
    } catch (error) {
      entry.response = { error: error instanceof Error ? error.message : String(error) };
      state.logs.push(entry);
      writeLogs();
      throw error;
    }
  }

  function setOutput(id, value, ok) {
    const output = $(id);
    if (!output) return;
    output.textContent = typeof value === "string" ? value : JSON.stringify(value, null, 2);
    output.style.borderColor = ok === false ? "#e4b7bb" : "";
    output.style.background = ok === false ? "#fff8f8" : "";
  }

  function responseView(result) {
    return { status: result.status, result: result.data };
  }

  function setTokens(accessToken, refreshToken) {
    if (typeof accessToken === "string") state.accessToken = accessToken;
    if (typeof refreshToken === "string") state.refreshToken = refreshToken;
    localStorage.setItem("test-access-token", state.accessToken);
    localStorage.setItem("test-refresh-token", state.refreshToken);
    $("access-token").value = state.accessToken;
    $("refresh-token").value = state.refreshToken;
    $("session-label").textContent = state.accessToken ? "已登录" : "未登录";
  }

  function queryString(values) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(values)) {
      if (value !== "" && value !== undefined && value !== null) params.set(key, String(value));
    }
    const result = params.toString();
    return result ? `?${result}` : "";
  }

  function parseTags(value) {
    return String(value || "")
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean);
  }

  function articleSearchQuery(text, match, tags, cursor, limit) {
    const params = new URLSearchParams();
    if (text) params.set("text", text);
    if (match) params.set("match", match);
    tags.forEach((tag) => params.append("tags", tag));
    if (cursor) params.set("cursor", cursor);
    params.set("limit", String(limit || 20));
    return params.toString();
  }

  function showPage(name) {
    document.querySelectorAll(".page").forEach((page) => page.classList.toggle("active", page.id === `page-${name}`));
    document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link.dataset.page === name));
  }

  function makeButton(text, action, values) {
    const button = document.createElement("button");
    button.className = "button button-outline";
    button.textContent = text;
    button.dataset.action = action;
    for (const [key, value] of Object.entries(values || {})) button.dataset[key] = value;
    return button;
  }

  function appendArticleCards(containerId, results) {
    const container = $(containerId);
    container.replaceChildren();
    if (!Array.isArray(results) || results.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "没有找到文章。";
      container.appendChild(empty);
      return;
    }
    for (const article of results) {
      const card = document.createElement("article");
      card.className = "result-card";
      const title = document.createElement("h3");
      title.textContent = article.title || article.slug || "未命名文章";
      const summary = document.createElement("p");
      summary.textContent = article.summary || "暂无摘要";
      const metadata = document.createElement("p");
      metadata.textContent = `Slug：${article.slug || "—"}　作者：${article.authorId || "—"}　版本：${article.ver ?? article.currentVer ?? "—"}`;
      const tags = document.createElement("p");
      tags.textContent = `标签：${Array.isArray(article.tags) ? article.tags.join("、") : "无"}`;
      const actions = document.createElement("div");
      actions.className = "actions";
      if (article.slug) actions.appendChild(makeButton("阅读", "read-from-card", { slug: article.slug }));
      if (article.authorId) actions.appendChild(makeButton("查看作者文章", "author-from-card", { uid: article.authorId }));
      card.append(title, summary, metadata, tags, actions);
      container.appendChild(card);
    }
  }

  function appendUserCards(containerId, results) {
    const container = $(containerId);
    container.replaceChildren();
    if (!Array.isArray(results) || results.length === 0) {
      const empty = document.createElement("p");
      empty.className = "muted";
      empty.textContent = "没有找到用户。";
      container.appendChild(empty);
      return;
    }
    for (const user of results) {
      const card = document.createElement("article");
      card.className = "result-card";
      const title = document.createElement("h3");
      title.textContent = user.nickname || "未命名用户";
      const signature = document.createElement("p");
      signature.textContent = user.signature || "这个用户还没有签名。";
      const id = document.createElement("p");
      id.textContent = user.id;
      const button = makeButton("查看资料", "public-user-from-card", { uid: user.id });
      card.append(title, signature, id, button);
      container.appendChild(card);
    }
  }

  function showProfile(containerId, user) {
    const container = $(containerId);
    releaseImageUrls(container);
    container.replaceChildren();
    if (!user || !user.id) return;
    const card = document.createElement("div");
    card.className = "profile-card";
    const image = document.createElement("img");
    image.alt = "用户头像";
    image.src = DEFAULT_AVATAR;
    const info = document.createElement("div");
    const nickname = document.createElement("strong");
    nickname.textContent = user.nickname || "未命名用户";
    const signature = document.createElement("p");
    signature.textContent = user.signature || "暂无签名";
    const uid = document.createElement("p");
    uid.textContent = `ID：${user.id}`;
    info.append(nickname, signature, uid);
    card.append(image, info);
    container.appendChild(card);
    if (user.avatarId) loadImage(image, `/api/files/${encodeURIComponent(user.avatarId)}`, true);
  }

  function releaseImageUrls(container) {
    if (!container) return;
    for (const image of container.querySelectorAll("img[data-object-url]")) {
      URL.revokeObjectURL(image.dataset.objectUrl);
      state.objectUrls.delete(image.dataset.objectUrl);
      delete image.dataset.objectUrl;
    }
  }

  async function loadImage(image, url, auth) {
    if (image.dataset.objectUrl) {
      URL.revokeObjectURL(image.dataset.objectUrl);
      state.objectUrls.delete(image.dataset.objectUrl);
      delete image.dataset.objectUrl;
    }
    image.onerror = null;
    try {
      const result = await api("GET", url, undefined, { binary: true, auth, purpose: `读取图片 ${url}` });
      if (!result.ok) throw new Error(`HTTP ${result.status}`);
      const objectUrl = URL.createObjectURL(result.data);
      state.objectUrls.add(objectUrl);
      image.dataset.objectUrl = objectUrl;
      image.src = objectUrl;
      image.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        state.objectUrls.delete(objectUrl);
        delete image.dataset.objectUrl;
        image.src = DEFAULT_AVATAR;
      };
    } catch (error) {
      image.src = DEFAULT_AVATAR;
      console.error("图片加载失败：", error);
    }
  }

  const FILE_ID_PATTERN = "[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}";

  function isFileImageUrl(url) {
    return new RegExp(`^/api/files/${FILE_ID_PATTERN}$`, "i").test(url);
  }

  function appendInlineMarkdown(parent, text) {
    const pattern = /(!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)|\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)|`([^`]+)`|\*\*([\s\S]+?)\*\*|__([\s\S]+?)__|~~([\s\S]+?)~~|\*([^*\n]+)\*|_([^_\n]+)_)/g;
    let cursor = 0;
    let match;
    while ((match = pattern.exec(text))) {
      if (match.index > cursor) parent.appendChild(document.createTextNode(text.slice(cursor, match.index)));
      if (match[2] !== undefined) {
        if (isFileImageUrl(match[3])) {
          const image = document.createElement("img");
          image.alt = match[2];
          image.loading = "lazy";
          if (match[4]) image.title = match[4];
          parent.appendChild(image);
          loadImage(image, match[3], true);
        } else {
          parent.appendChild(document.createTextNode(match[0]));
        }
      } else if (match[5] !== undefined) {
        let linkUrl;
        try { linkUrl = new URL(match[6], window.location.href); } catch { linkUrl = null; }
        if (linkUrl && ["http:", "https:", "mailto:"].includes(linkUrl.protocol)) {
          const link = document.createElement("a");
          link.href = linkUrl.href;
          link.textContent = match[5];
          if (match[7]) link.title = match[7];
          if (linkUrl.origin !== window.location.origin) {
            link.target = "_blank";
            link.rel = "noopener noreferrer";
          }
          parent.appendChild(link);
        } else {
          parent.appendChild(document.createTextNode(match[0]));
        }
      } else if (match[8] !== undefined) {
        const code = document.createElement("code");
        code.textContent = match[8];
        parent.appendChild(code);
      } else if (match[9] !== undefined || match[10] !== undefined) {
        const strong = document.createElement("strong");
        strong.textContent = match[9] ?? match[10];
        parent.appendChild(strong);
      } else if (match[11] !== undefined) {
        const deletion = document.createElement("del");
        deletion.textContent = match[11];
        parent.appendChild(deletion);
      } else {
        const emphasis = document.createElement("em");
        emphasis.textContent = match[12] ?? match[13];
        parent.appendChild(emphasis);
      }
      cursor = pattern.lastIndex;
    }
    if (cursor < text.length) parent.appendChild(document.createTextNode(text.slice(cursor)));
  }

  function isMarkdownBlockStart(lines, index) {
    const line = lines[index];
    if (!line || !line.trim()) return true;
    if (/^\s{0,3}(#{1,6}\s|```|~~~|>|[-*_]\s*[-*_]\s*[-*_]\s*$)/.test(line)) return true;
    if (/^\s{0,3}([-+*]|\d+[.)])\s+/.test(line)) return true;
    return index + 1 < lines.length && line.includes("|") && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[index + 1]);
  }

  function markdownTableCells(line) {
    return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
  }

  function renderMarkdown(source, target) {
    releaseImageUrls(target);
    target.replaceChildren();
    const lines = String(source || "").replace(/\r\n?/g, "\n").split("\n");
    let index = 0;
    while (index < lines.length) {
      const line = lines[index];
      if (!line.trim()) { index += 1; continue; }

      const fence = line.match(/^\s{0,3}(```|~~~)(.*)$/);
      if (fence) {
        const codeLines = [];
        index += 1;
        while (index < lines.length && !new RegExp(`^\\s{0,3}${fence[1][0]}{3,}\\s*$`).test(lines[index])) {
          codeLines.push(lines[index++]);
        }
        if (index < lines.length) index += 1;
        const pre = document.createElement("pre");
        const code = document.createElement("code");
        code.textContent = codeLines.join("\n");
        const language = fence[2].trim().split(/\s+/)[0];
        if (language) code.className = `language-${language.replace(/[^a-z0-9_-]/gi, "")}`;
        pre.appendChild(code);
        target.appendChild(pre);
        continue;
      }

      const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
      if (heading) {
        const element = document.createElement(`h${heading[1].length}`);
        appendInlineMarkdown(element, heading[2]);
        target.appendChild(element);
        index += 1;
        continue;
      }

      if (/^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
        target.appendChild(document.createElement("hr"));
        index += 1;
        continue;
      }

      if (line.trim().startsWith(">")) {
        const quoteLines = [];
        while (index < lines.length && lines[index].trim().startsWith(">")) {
          quoteLines.push(lines[index++].replace(/^\s*>\s?/, ""));
        }
        const quote = document.createElement("blockquote");
        renderMarkdown(quoteLines.join("\n"), quote);
        target.appendChild(quote);
        continue;
      }

      const listStart = line.match(/^\s{0,3}([-+*]|\d+[.)])\s+(.+)$/);
      if (listStart) {
        const ordered = /^\d/.test(listStart[1]);
        const list = document.createElement(ordered ? "ol" : "ul");
        if (ordered) list.start = Number.parseInt(listStart[1], 10);
        while (index < lines.length) {
          const itemMatch = lines[index].match(/^\s{0,3}([-+*]|\d+[.)])\s+(.+)$/);
          if (!itemMatch || /^\d/.test(itemMatch[1]) !== ordered) break;
          const item = document.createElement("li");
          appendInlineMarkdown(item, itemMatch[2]);
          list.appendChild(item);
          index += 1;
        }
        target.appendChild(list);
        continue;
      }

      if (index + 1 < lines.length && line.includes("|") && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[index + 1])) {
        const headers = markdownTableCells(line);
        const table = document.createElement("table");
        const head = document.createElement("thead");
        const headerRow = document.createElement("tr");
        headers.forEach((value) => {
          const cell = document.createElement("th");
          appendInlineMarkdown(cell, value);
          headerRow.appendChild(cell);
        });
        head.appendChild(headerRow);
        table.appendChild(head);
        index += 2;
        const body = document.createElement("tbody");
        while (index < lines.length && lines[index].includes("|")) {
          const row = document.createElement("tr");
          markdownTableCells(lines[index++]).forEach((value) => {
            const cell = document.createElement("td");
            appendInlineMarkdown(cell, value);
            row.appendChild(cell);
          });
          body.appendChild(row);
        }
        table.appendChild(body);
        target.appendChild(table);
        continue;
      }

      const paragraphLines = [line];
      index += 1;
      while (index < lines.length && !isMarkdownBlockStart(lines, index)) paragraphLines.push(lines[index++]);
      const paragraph = document.createElement("p");
      appendInlineMarkdown(paragraph, paragraphLines.join("\n"));
      target.appendChild(paragraph);
    }
  }

  function showAssetPreview(containerId, fileId, altText) {
    const container = $(containerId);
    releaseImageUrls(container);
    container.replaceChildren();
    if (!fileId) return;
    const image = document.createElement("img");
    image.alt = altText;
    container.appendChild(image);
    loadImage(image, `/api/files/${encodeURIComponent(fileId)}`, true);
  }

  function updateAssmtButtons() {
    document.querySelectorAll("[data-assmt]").forEach((button) => {
      const isActive = button.dataset.assmt === "like"
        ? state.articleAssmt.likeStatus === 1
        : button.dataset.assmt === "dislike"
          ? state.articleAssmt.likeStatus === -1
          : state.articleAssmt.starred;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }

  function eventLabel(type) {
    return {
      created: "创建文章",
      updated: "更新文章",
      submitted: "提交审核",
      rejected: "审核拒绝",
      published: "发布文章",
      trashed: "移入回收站",
      restored: "恢复文章",
      archived: "归档文章",
      hidden: "隐藏文章",
      shown: "显示文章"
    }[type] || type;
  }

  function renderEventTimeline(events, append) {
    const timeline = $("event-timeline");
    if (!append) timeline.replaceChildren();
    if (!Array.isArray(events) || events.length === 0) {
      if (!append) {
        const empty = document.createElement("p");
        empty.className = "muted";
        empty.textContent = "暂无文章事件。";
        timeline.appendChild(empty);
      }
      return;
    }
    for (const event of events) {
      const item = document.createElement("article");
      item.className = "event-item";
      const title = document.createElement("strong");
      title.textContent = eventLabel(event.event);
      const details = document.createElement("p");
      const time = new Date(Number(event.happenedAt) * 1000);
      const timeText = Number.isFinite(time.getTime())
        ? time.toLocaleString("zh-CN", { hour12: false })
        : String(event.happenedAt);
      details.textContent = `${timeText}　事件 #${event.id}${event.ver == null ? "" : `　版本 ${event.ver}`}${event.operatorId ? `　操作人 ${event.operatorId}` : ""}`;
      item.append(title, details);
      timeline.appendChild(item);
    }
  }

  function setHeaderAvatar(fileId) {
    const image = $("brand-avatar");
    if (!fileId) {
      if (image.dataset.objectUrl) {
        URL.revokeObjectURL(image.dataset.objectUrl);
        state.objectUrls.delete(image.dataset.objectUrl);
        delete image.dataset.objectUrl;
      }
      image.src = DEFAULT_AVATAR;
      return;
    }
    loadImage(image, `/api/files/${encodeURIComponent(fileId)}`, true);
  }

  async function copyMarkdown(button, status) {
    const text = button.dataset.markdown;
    let clipboardError;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(text);
        status.textContent = "已复制 Markdown 图片语句";
        return;
      } catch (error) {
        clipboardError = error;
      }
    }
    try {
      const field = document.createElement("textarea");
      field.value = text;
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      let copied = false;
      try {
        field.select();
        copied = document.execCommand("copy");
      } finally {
        field.remove();
      }
      if (!copied) throw clipboardError || new Error("浏览器未能复制到剪贴板");
      status.textContent = "已复制 Markdown 图片语句";
    } catch (error) {
      status.textContent = `复制失败：${error.message}`;
    }
  }

  function addBodyImagePreview(fileId) {
    const card = document.createElement("div");
    card.className = "uploaded-image-card";
    const image = document.createElement("img");
    image.alt = "刚上传的正文图片预览";
    const snippet = `![图片](/api/files/${fileId})`;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button button-outline";
    button.textContent = snippet;
    button.dataset.markdown = snippet;
    const status = document.createElement("span");
    status.className = "copy-status";
    button.addEventListener("click", () => copyMarkdown(button, status));
    card.append(image, button, status);
    $("body-image-previews").prepend(card);
    loadImage(image, `/api/files/${encodeURIComponent(fileId)}`, true);
  }

  async function articleSearch(more) {
    if (!more) state.articleSearch.cursor = "";
    const text = more ? state.articleSearch.text : $("article-search-text").value.trim();
    const tags = more ? state.articleSearch.tags : parseTags($("article-search-tags").value);
    const match = more ? state.articleSearch.match : $("article-search-match").value;
    if (!text && tags.length === 0) {
      setOutput("article-search-output", "请输入搜索关键词或标签。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/articles/search?${articleSearchQuery(
        text,
        match,
        tags,
        more ? state.articleSearch.cursor : "",
        $("article-search-limit").value || 20
      )}`, undefined, { purpose: "搜索已发布文章" });
      setOutput("article-search-output", responseView(result), result.ok);
      if (result.ok) {
        state.articleSearch = { text, match, tags, cursor: result.data.nextCursor || "" };
        appendArticleCards("article-search-results", result.data.items);
        $("article-search-more").hidden = !state.articleSearch.cursor;
      }
    } catch (error) { setOutput("article-search-output", error.message, false); }
  }

  async function loadAuthorArticles(uid, outputId, resultsId) {
    if (!uid) {
      setOutput(outputId, "请输入作者用户 ID。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/articles${queryString({
        uid,
        cursor: $("author-cursor").value.trim(),
        limit: $("author-limit").value || 20
      })}`, undefined, { purpose: `查看作者文章：${uid}` });
      setOutput(outputId, responseView(result), result.ok);
      if (result.ok) appendArticleCards(resultsId, result.data.items);
    } catch (error) { setOutput(outputId, error.message, false); }
  }

  async function readArticle(slug, version) {
    if (!slug) {
      setOutput("article-read-output", "请输入文章 Slug。", false);
      return;
    }
    state.articleAssmt = { likeStatus: 0, starred: false };
    updateAssmtButtons();
    try {
      const meta = await api("GET", `/api/articles/${encodeURIComponent(slug)}${queryString({ ver: version })}`, undefined, { purpose: `读取文章元数据：${slug}` });
      setOutput("article-read-output", responseView(meta), meta.ok);
      $("article-read-meta").textContent = meta.ok
        ? `${meta.data.title}　·　作者 ${meta.data.authorId}　·　版本 ${meta.data.ver}${meta.data.summary ? `　·　${meta.data.summary}` : ""}`
        : "";
      if (!meta.ok) {
        renderMarkdown("文章读取失败。", $("article-read-content"));
        return;
      }
      state.currentArticleId = meta.data.id || null;
      $("read-slug").value = slug;
      $("read-version").value = String(meta.data.ver);
      showAssetPreview("article-read-cover", meta.data.coverId, "文章封面");
      const content = await api("GET", `/api/articles/${encodeURIComponent(slug)}/content${queryString({ ver: meta.data.ver })}`, undefined, { purpose: `读取文章正文：${slug}（版本 ${meta.data.ver}）` });
      renderMarkdown(content.ok ? String(content.data ?? "") : JSON.stringify(responseView(content), null, 2), $("article-read-content"));
    } catch (error) {
      setOutput("article-read-output", error.message, false);
      renderMarkdown("文章读取失败。", $("article-read-content"));
    }
  }

  async function readArticleVersions() {
    const slug = $("read-slug").value.trim();
    if (!slug) {
      setOutput("article-read-output", "请输入文章 Slug。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/articles/${encodeURIComponent(slug)}/versions${queryString({
        cursor: $("read-version-cursor").value,
        limit: 20
      })}`, undefined, { purpose: `读取已发布文章版本：${slug}` });
      setOutput("article-read-output", responseView(result), result.ok);
    } catch (error) { setOutput("article-read-output", error.message, false); }
  }

  async function readPublicUser(uid) {
    if (!uid) {
      setOutput("public-user-output", "请输入用户 ID。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/users/${encodeURIComponent(uid)}`, undefined, { purpose: `读取公开用户资料：${uid}` });
      setOutput("public-user-output", responseView(result), result.ok);
      showProfile("public-profile", result.ok ? result.data : null);
    } catch (error) { setOutput("public-user-output", error.message, false); }
  }

  async function getMyProfile() {
    try {
      const result = await api("GET", "/api/users/me", undefined, { auth: true, purpose: "读取我的个人资料" });
      setOutput("my-profile-output", responseView(result), result.ok);
      if (result.ok) {
        showProfile("my-profile", result.data);
        $("profile-nickname").value = result.data.nickname || "";
        $("profile-signature").value = result.data.signature || "";
        $("profile-avatar-id").value = result.data.avatarId || "";
        showAssetPreview("profile-avatar-preview", result.data.avatarId, "头像预览");
        setHeaderAvatar(result.data.avatarId);
      }
    } catch (error) { setOutput("my-profile-output", error.message, false); }
  }

  async function listManagedArticles() {
    try {
      const result = await api("GET", `/api/articles/manage${queryString({
        estatus: $("manage-estatus").value,
        vstatus: $("manage-vstatus").value,
        cursor: $("manage-cursor").value.trim(),
        limit: $("manage-limit").value || 20
      })}`, undefined, { auth: true, purpose: "读取我的文章列表" });
      setOutput("manage-list-output", responseView(result), result.ok);
      if (!result.ok) return;
      appendArticleCards("manage-results", result.data.items);
      const cards = $("manage-results").querySelectorAll(".result-card");
      result.data.items.forEach((article, index) => {
        const card = cards[index];
        const id = document.createElement("p");
        id.textContent = `文章 ID：${article.id}　状态：${article.status}`;
        card.insertBefore(id, card.querySelector(".actions"));
        card.querySelector(".actions").prepend(makeButton("管理", "select-managed-article", {
          aid: article.id,
          status: article.status || ""
        }));
      });
    } catch (error) { setOutput("manage-list-output", error.message, false); }
  }

  function captureOriginalArticle(aid, data) {
    state.originalArticle = {
      aid,
      ver: Number(data.ver ?? data.currentVer),
      desiredSlug: data.desiredSlug ?? "",
      coverId: data.coverId ?? "",
      tags: Array.isArray(data.tags) ? [...data.tags] : [],
      title: data.title ?? "",
      summary: data.summary ?? "",
      content: undefined
    };
  }

  async function ensureOriginalArticle(aid, ver) {
    const requestedVer = ver === "" ? undefined : Number(ver);
    const original = state.originalArticle;
    if (!original || original.aid !== aid || (requestedVer !== undefined && original.ver !== requestedVer)) {
      const meta = await api("GET", `/api/articles/manage/${encodeURIComponent(aid)}${queryString({ ver })}`, undefined, {
        auth: true,
        purpose: `读取原文章字段：${aid}`
      });
      if (!meta.ok) throw new Error(`读取原文章字段失败：HTTP ${meta.status}`);
      captureOriginalArticle(aid, meta.data);
    }
    const currentContent = $("draft-content").value;
    if (currentContent !== "" && state.originalArticle.content === undefined) {
      const content = await api("GET", `/api/articles/manage/${encodeURIComponent(aid)}/content${queryString({
        ver: state.originalArticle.ver
      })}`, undefined, {
        auth: true,
        purpose: `读取原文章正文：${aid}`
      });
      if (!content.ok) throw new Error(`读取原文章正文失败：HTTP ${content.status}`);
      state.originalArticle.content = String(content.data ?? "");
    }
    return state.originalArticle;
  }

  function buildArticleUpdateBody(original) {
    const title = $("draft-title").value;
    const summary = $("draft-summary").value;
    const content = $("draft-content").value;
    const coverId = $("draft-cover").value.trim();
    const desiredSlug = $("draft-slug").value.trim();
    const newTags = parseTags($("draft-new-tags").value);
    const delTags = parseTags($("draft-del-tags").value);
    const body = {
      desiredSlug: undefined,
      coverId: undefined,
      newTags: undefined,
      delTags: undefined,
      title: undefined,
      summary: undefined,
      content: undefined
    };

    if (desiredSlug && desiredSlug !== original.desiredSlug) body.desiredSlug = desiredSlug;
    if (coverId && coverId !== original.coverId) body.coverId = coverId;
    if (title.trim() && title !== original.title) body.title = title;
    if (summary !== "" && summary !== original.summary) body.summary = summary;
    if (content !== "" && content !== original.content) body.content = content;

    const additions = newTags.filter((tag) => !original.tags.includes(tag));
    const deletions = delTags.filter((tag) => original.tags.includes(tag));
    if (additions.length) body.newTags = additions;
    if (deletions.length) body.delTags = deletions;
    return body;
  }

  function applyOriginalArticleUpdate(body) {
    const original = state.originalArticle;
    if (!original) return;
    if (body.desiredSlug !== undefined) original.desiredSlug = body.desiredSlug;
    if (body.coverId !== undefined) original.coverId = body.coverId;
    if (body.title !== undefined) original.title = body.title;
    if (body.summary !== undefined) original.summary = body.summary;
    if (body.content !== undefined) original.content = body.content;
    if (body.newTags !== undefined) {
      original.tags = [...new Set([...original.tags, ...body.newTags])];
    }
    if (body.delTags !== undefined) {
      original.tags = original.tags.filter((tag) => !body.delTags.includes(tag));
    }
  }

  async function manageDetail() {
    const aid = $("edit-aid").value.trim();
    if (!aid) {
      setOutput("manage-detail-output", "请输入文章 ID。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/articles/manage/${encodeURIComponent(aid)}${queryString({ ver: $("edit-version").value })}`, undefined, { auth: true, purpose: `读取文章管理详情：${aid}` });
      setOutput("manage-detail-output", responseView(result), result.ok);
      if (result.ok) {
        state.currentManageArticle = result.data;
        captureOriginalArticle(aid, result.data);
        $("edit-version").value = result.data.ver ?? result.data.currentVer ?? "";
        $("draft-title").value = result.data.title || "";
        $("draft-summary").value = result.data.summary || "";
        $("draft-slug").value = result.data.desiredSlug || "";
        $("draft-cover").value = result.data.coverId || "";
        showAssetPreview("draft-cover-preview", result.data.coverId, "文章封面预览");
      }
    } catch (error) { setOutput("manage-detail-output", error.message, false); }
  }

  async function manageContent() {
    const aid = $("edit-aid").value.trim();
    const version = $("edit-version").value;
    if (!aid || version === "") {
      setOutput("manage-detail-output", "读取正文需要填写文章 ID 和版本号。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/articles/manage/${encodeURIComponent(aid)}/content${queryString({ ver: version })}`, undefined, { auth: true, purpose: `读取管理文章正文：${aid}（版本 ${version}）` });
      setOutput("manage-detail-output", responseView(result), result.ok);
      if (result.ok) {
        $("draft-content").value = String(result.data ?? "");
        if (state.originalArticle?.aid === aid && state.originalArticle.ver === Number(version)) {
          state.originalArticle.content = $("draft-content").value;
        }
        renderMarkdown($("draft-content").value, $("draft-preview"));
      }
    } catch (error) { setOutput("manage-detail-output", error.message, false); }
  }

  async function manageVersions() {
    const aid = $("edit-aid").value.trim();
    if (!aid) {
      setOutput("manage-detail-output", "请输入文章 ID。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/articles/manage/${encodeURIComponent(aid)}/versions${queryString({ cursor: $("event-cursor").value, limit: 20 })}`, undefined, { auth: true, purpose: `读取文章版本列表：${aid}` });
      setOutput("manage-detail-output", responseView(result), result.ok);
    } catch (error) { setOutput("manage-detail-output", error.message, false); }
  }

  async function manageEvents(more) {
    const aid = $("edit-aid").value.trim();
    if (!aid) {
      setOutput("article-interact-output", "请输入文章 ID。", false);
      return;
    }
    const scope = $("event-scope").value;
    const ver = $("event-ver").value;
    if (!scope && ver === "") {
      setOutput("article-interact-output", "scope 为空时必须填写版本号。", false);
      return;
    }
    if (scope && ver !== "") {
      setOutput("article-interact-output", "scope 与版本号不可同时填写。", false);
      return;
    }
    const cursor = more ? state.eventCursor : $("event-cursor").value;
    try {
      const result = await api("GET", `/api/articles/manage/${encodeURIComponent(aid)}/events${queryString({
        scope,
        ver,
        type: $("event-type").value,
        cursor,
        limit: $("event-limit").value || 20
      })}`, undefined, { auth: true, purpose: `读取文章事件：${aid}` });
      setOutput("article-interact-output", responseView(result), result.ok);
      if (result.ok) {
        renderEventTimeline(result.data.events, more);
        state.eventCursor = result.data.nextCursor;
        $("event-more").hidden = state.eventCursor == null;
      }
    } catch (error) { setOutput("article-interact-output", error.message, false); }
  }

  async function manageAssmts() {
    const aid = $("edit-aid").value.trim();
    if (!aid) {
      setOutput("article-interact-output", "请输入文章 ID。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/articles/manage/${encodeURIComponent(aid)}/assmts${queryString({
        cursor: $("event-cursor").value,
        limit: $("event-limit").value || 20
      })}`, undefined, { auth: true, purpose: `读取文章评价：${aid}` });
      setOutput("article-interact-output", responseView(result), result.ok);
    } catch (error) { setOutput("article-interact-output", error.message, false); }
  }

  async function putArticleAssmt(target) {
    const slug = $("read-slug").value.trim();
    if (!slug) {
      setOutput("article-read-output", "请先填写文章 Slug。", false);
      return;
    }
    const previous = { ...state.articleAssmt };
    if (target === "like") {
      state.articleAssmt.likeStatus = state.articleAssmt.likeStatus === 1 ? 0 : 1;
    } else if (target === "dislike") {
      state.articleAssmt.likeStatus = state.articleAssmt.likeStatus === -1 ? 0 : -1;
    } else if (target === "star") {
      state.articleAssmt.starred = !state.articleAssmt.starred;
    } else {
      setOutput("article-read-output", "未识别的评价操作。", false);
      return;
    }
    updateAssmtButtons();
    const body = { ...state.articleAssmt };
    try {
      const result = await api("PUT", `/api/articles/${encodeURIComponent(slug)}/assmts`, body, { auth: true, purpose: `更新文章评价：${slug}` });
      setOutput("article-read-output", responseView(result), result.ok);
      if (!result.ok) {
        state.articleAssmt = previous;
        updateAssmtButtons();
      }
    } catch (error) {
      state.articleAssmt = previous;
      updateAssmtButtons();
      setOutput("article-read-output", error.message, false);
    }
  }

  async function getSelfArticleAssmts() {
    try {
      const result = await api("GET", `/api/articles/assmts/me${queryString({
        cursor: $("article-self-assmt-cursor").value,
        limit: $("article-self-assmt-limit").value || 20
      })}`, undefined, { auth: true, purpose: "读取本人文章评价" });
      setOutput("self-article-assmts-output", responseView(result), result.ok);
    } catch (error) { setOutput("self-article-assmts-output", error.message, false); }
  }

  function formatCommentTime(timestamp) {
    const time = new Date(Number(timestamp) * 1000);
    return Number.isFinite(time.getTime())
      ? time.toLocaleString("zh-CN", { hour12: false })
      : String(timestamp);
  }

  async function updateCommentAssmt(cid, likeStatus) {
    try {
      const result = await api("PUT", `/api/comments/${encodeURIComponent(cid)}/assmts`, { likeStatus }, {
        auth: true,
        purpose: `更新评论评价：${cid}`
      });
      setOutput("article-comment-output", responseView(result), result.ok);
      if (result.ok) {
        if (state.currentArticleId) await loadArticleComments(true);
        const separateAid = $("comments-aid").value.trim();
        if (separateAid) await loadSeparateArticleComments(true);
      }
    } catch (error) { setOutput("article-comment-output", error.message, false); }
  }

  function createCommentItem(comment, depth, reloadChildren) {
    const item = document.createElement("article");
    item.className = "comment-item";
    item.dataset.cid = comment.id;
    item.dataset.depth = String(Math.min(depth, 5));

    const author = document.createElement("div");
    author.className = "comment-author";
    author.textContent = `用户 ${comment.authorId}`;

    const content = document.createElement("div");
    content.className = "comment-content";
    content.textContent = comment.hiddenBy ? "评论已隐藏" : (comment.content || "");

    const meta = document.createElement("div");
    meta.className = "comment-meta";
    meta.textContent = `${formatCommentTime(comment.createdAt)}　赞 ${comment.likeCount}　踩 ${comment.dislikeCount}　回复 ${comment.childCount}`;

    const actions = document.createElement("div");
    actions.className = "comment-actions";
    const like = document.createElement("button");
    like.type = "button";
    like.className = "button button-outline comment-assmt";
    like.textContent = "👍";
    like.dataset.action = "comment-like";
    like.dataset.cid = comment.id;
    like.title = "赞成";
    const dislike = document.createElement("button");
    dislike.type = "button";
    dislike.className = "button button-outline comment-assmt";
    dislike.textContent = "👎";
    dislike.dataset.action = "comment-dislike";
    dislike.dataset.cid = comment.id;
    dislike.title = "不赞成";
    const reply = document.createElement("button");
    reply.type = "button";
    reply.className = "button button-outline";
    reply.textContent = "回复";
    reply.dataset.action = "comment-reply";
    reply.dataset.cid = comment.id;
    const hide = document.createElement("button");
    hide.type = "button";
    hide.className = "button button-outline";
    hide.textContent = comment.hiddenBy ? "显示评论" : "隐藏评论";
    hide.dataset.action = comment.hiddenBy ? "show-comment" : "hide-comment";
    hide.dataset.cid = comment.id;
    actions.append(like, dislike, reply, hide);

    if (comment.childCount > 0) {
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "button button-outline";
      toggle.dataset.action = "toggle-comment-children";
      toggle.dataset.cid = comment.id;
      toggle.dataset.childCount = String(comment.childCount);
      const expanded = state.expandedComments.has(comment.id);
      toggle.textContent = expanded ? "收起" : `共${comment.childCount}条评论 展开`;
      actions.append(toggle);
    }

    item.append(author, content, meta, actions);

    if (state.expandedComments.has(comment.id)) {
      const children = document.createElement("div");
      children.className = "comment-children";
      children.dataset.parentId = comment.id;
      item.appendChild(children);
      reloadChildren(comment.id, children);
    }
    return item;
  }

  async function loadCommentChildren(parentId, container, cursor, append) {
    const aid = state.currentArticleId;
    if (!aid && $("comments-aid").value.trim()) {
      // Separate comment tree supplies the article but children only need pcid.
    }
    try {
      const result = await api("GET", `/api/comments${queryString({
        by: "pcid",
        id: parentId,
        cursor,
        limit: 20
      })}`, undefined, { auth: !!state.accessToken, purpose: `读取子评论：${parentId}` });
      if (!result.ok) throw new Error(`HTTP ${result.status}`);
      if (!append) container.replaceChildren();
      const items = result.data.items || [];
      for (const comment of items) {
        container.appendChild(createCommentItem(comment, 1, (cid, childContainer) => {
          loadCommentChildren(cid, childContainer);
        }));
      }
      container.dataset.nextCursor = result.data.nextCursor || "";
    } catch (error) {
      container.textContent = `子评论加载失败：${error.message}`;
    }
  }

  async function loadArticleComments(reset) {
    if (!state.currentArticleId) {
      setOutput("article-comment-output", "请先打开一篇文章。", false);
      return;
    }
    if (reset) state.articleCommentCursor = null;
    try {
      const result = await api("GET", `/api/comments${queryString({
        by: "aid",
        id: state.currentArticleId,
        cursor: reset ? "" : state.articleCommentCursor,
        limit: 20
      })}`, undefined, { auth: !!state.accessToken, purpose: `读取文章评论：${state.currentArticleId}` });
      setOutput("article-comment-output", responseView(result), result.ok);
      if (!result.ok) return;
      const tree = $("article-comment-tree");
      if (reset) tree.replaceChildren();
      for (const comment of result.data.items || []) {
        tree.appendChild(createCommentItem(comment, 0, (cid, childContainer) => loadCommentChildren(cid, childContainer)));
      }
      state.articleCommentCursor = result.data.nextCursor;
      $("article-comment-more").hidden = state.articleCommentCursor == null;
    } catch (error) { setOutput("article-comment-output", error.message, false); }
  }

  async function loadSeparateArticleComments(reset) {
    const aid = $("comments-aid").value.trim();
    if (!aid) {
      setOutput("separate-comment-output", "请输入文章 ID。", false);
      return;
    }
    state.separateArticleId = aid;
    if (reset) state.separateCommentCursor = null;
    try {
      const result = await api("GET", `/api/comments${queryString({
        by: "aid",
        id: aid,
        cursor: reset ? "" : state.separateCommentCursor,
        limit: $("comments-limit").value || 20
      })}`, undefined, { auth: !!state.accessToken, purpose: `读取文章评论：${aid}` });
      setOutput("separate-comment-output", responseView(result), result.ok);
      if (!result.ok) return;
      const tree = $("separate-comment-tree");
      if (reset) tree.replaceChildren();
      for (const comment of result.data.items || []) {
        tree.appendChild(createCommentItem(comment, 0, (cid, childContainer) => loadCommentChildren(cid, childContainer)));
      }
      state.separateCommentCursor = result.data.nextCursor;
      $("separate-comment-more").hidden = state.separateCommentCursor == null;
    } catch (error) { setOutput("separate-comment-output", error.message, false); }
  }

  async function createArticleComment(parentId, explicitAid) {
    const aid = explicitAid || (parentId ? (state.currentArticleId || state.separateArticleId) : state.currentArticleId);
    if (!aid) {
      setOutput("article-comment-output", "请先打开一篇文章。", false);
      return;
    }
    const contentId = parentId ? `reply-${parentId}` : "article-comment-content";
    const contentField = $(contentId);
    const content = contentField ? contentField.value.trim() : "";
    if (!content) {
      setOutput("article-comment-output", "请输入评论内容。", false);
      return;
    }
    try {
      const result = await api("POST", "/api/comments", {
        aid,
        pcid: parentId || null,
        content
      }, { auth: true, purpose: parentId ? `回复评论：${parentId}` : "发表评论到文章" });
      setOutput("article-comment-output", responseView(result), result.ok);
      if (result.ok) {
        if (parentId) state.expandedComments.add(parentId);
        if (explicitAid && explicitAid === state.separateArticleId) {
          await loadSeparateArticleComments(true);
        } else {
          await loadArticleComments(true);
        }
      }
    } catch (error) { setOutput("article-comment-output", error.message, false); }
  }

  async function getSelfCommentAssmts() {
    try {
      const result = await api("GET", `/api/comments/assmts/me${queryString({
        cursor: $("comment-self-assmt-cursor").value,
        limit: $("comment-self-assmt-limit").value || 20
      })}`, undefined, { auth: true, purpose: "读取本人评论评价" });
      setOutput("self-comment-assmts-output", responseView(result), result.ok);
    } catch (error) { setOutput("self-comment-assmts-output", error.message, false); }
  }

  async function getCommentAssmts() {
    const cid = $("comment-assmt-cid").value.trim();
    if (!cid) {
      setOutput("comment-assmts-output", "请输入评论 ID。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/comments/${encodeURIComponent(cid)}/assmts${queryString({
        cursor: $("comment-assmt-cursor").value,
        limit: $("comment-assmt-limit").value || 20
      })}`, undefined, { auth: true, purpose: `读取评论评价：${cid}` });
      setOutput("comment-assmts-output", responseView(result), result.ok);
    } catch (error) { setOutput("comment-assmts-output", error.message, false); }
  }

  async function getOwnComment() {
    const cid = $("own-comment-id").value.trim();
    if (!cid) {
      setOutput("own-comment-output", "请输入评论 ID。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/comments/${encodeURIComponent(cid)}`, undefined, {
        auth: !!state.accessToken,
        purpose: `读取评论详情：${cid}`
      });
      setOutput("own-comment-output", responseView(result), result.ok);
    } catch (error) { setOutput("own-comment-output", error.message, false); }
  }

  async function articleMutation(action, purpose, body) {
    const aid = $("edit-aid").value.trim();
    if (!aid) {
      setOutput("manage-detail-output", "请输入文章 ID。", false);
      return;
    }
    if (action === "trash" && !window.confirm("确定将这篇文章移入回收站吗？")) return;
    if (action === "delete-force" && !window.confirm("确定直接删除这篇文章吗？此操作不可恢复。")) return;
    try {
      let method = "POST";
      let url = `/api/articles/manage/${encodeURIComponent(aid)}`;
      if (action === "submit") url += "/submit";
      if (action === "restore") url += "/restore";
      if (action === "visibility") {
        method = "PATCH";
        url += "/vis";
        body = { vis: state.currentManageArticle?.status === "hidden" };
      }
      if (action === "trash") method = "DELETE";
      if (action === "delete-force") {
        method = "DELETE";
        url += "?force=true";
      }
      const result = await api(method, url, body, { auth: true, purpose });
      setOutput("manage-detail-output", responseView(result), result.ok);
      if (result.ok && action === "visibility" && state.currentManageArticle) {
        state.currentManageArticle.status = body.vis ? "normal" : "hidden";
      }
    } catch (error) { setOutput("manage-detail-output", error.message, false); }
  }

  async function queryFiles() {
    const by = $("file-query-by").value;
    const raw = $("file-query-id").value.trim();
    if (!raw) {
      setOutput("file-query-output", "请输入资源 ID 或预览图 ID。", false);
      return;
    }
    const params = new URLSearchParams();
    params.set("by", by);
    if (by === "prvwIds") {
      raw.split(",").map((id) => id.trim()).filter(Boolean).forEach((id) => params.append("ids", id));
    } else {
      params.set("id", raw);
    }
    try {
      const result = await api("GET", `/api/files?${params.toString()}`, undefined, { purpose: `查询文件：${by}` });
      setOutput("file-query-output", responseView(result), result.ok);
      const container = $("file-query-results");
      container.replaceChildren();
      if (result.ok && Array.isArray(result.data)) {
        for (const file of result.data) {
          const row = document.createElement("div");
          row.className = "file-row";
          const image = document.createElement("img");
          image.alt = "文件预览";
          image.src = DEFAULT_AVATAR;
          const info = document.createElement("div");
          info.className = "file-info";
          info.textContent = `原图：${file.originId}　预览图：${file.prvwId || "无"}`;
          const choose = makeButton("选用原图", "use-file-id", { fid: file.originId });
          row.append(image, info, choose);
          container.appendChild(row);
          loadImage(image, `/api/files/${encodeURIComponent(file.prvwId || file.originId)}`, true);
        }
      }
    } catch (error) { setOutput("file-query-output", error.message, false); }
  }

  async function previewFile() {
    const fid = $("preview-file-id").value.trim();
    if (!fid) {
      setOutput("file-action-output", "请输入文件 ID。", false);
      return;
    }
    const image = $("file-preview").querySelector("img");
    image.src = DEFAULT_AVATAR;
    try {
      const result = await api("GET", `/api/files/${encodeURIComponent(fid)}`, undefined, { binary: true, auth: true, purpose: `预览文件：${fid}` });
      if (!result.ok) {
        setOutput("file-action-output", { status: result.status, error: "文件读取失败" }, false);
        return;
      }
      const objectUrl = URL.createObjectURL(result.data);
      state.objectUrls.add(objectUrl);
      image.src = objectUrl;
      setOutput("file-action-output", { status: result.status, size: result.data.size, type: result.data.type }, true);
    } catch (error) { setOutput("file-action-output", error.message, false); }
  }

  async function downloadFile() {
    const fid = $("preview-file-id").value.trim();
    if (!fid) {
      setOutput("file-action-output", "请输入文件 ID。", false);
      return;
    }
    try {
      const result = await api("GET", `/api/files/${encodeURIComponent(fid)}/download`, undefined, { binary: true, auth: true, purpose: `下载文件：${fid}` });
      if (!result.ok) {
        setOutput("file-action-output", { status: result.status, error: "下载失败" }, false);
        return;
      }
      const url = URL.createObjectURL(result.data);
      const link = document.createElement("a");
      link.href = url;
      link.download = `file-${fid}`;
      link.click();
      URL.revokeObjectURL(url);
      setOutput("file-action-output", { status: result.status, size: result.data.size, message: "下载已开始" }, true);
    } catch (error) { setOutput("file-action-output", error.message, false); }
  }

  async function uploadImageAsset(file, purpose, articleId) {
    const form = new FormData();
    form.append("purpose", purpose);
    if (articleId) form.append("articleId", articleId);
    form.append("file", file);
    return api("POST", "/api/files/single", form, {
      auth: true,
      form: true,
      purpose: `上传${purpose === "avatar" ? "头像" : purpose === "cover" ? "文章封面" : "正文图片"}：${file.name}`
    });
  }

  async function uploadProfileAvatar() {
    const file = $("profile-avatar-file").files[0];
    if (!file) {
      setOutput("profile-update-output", "请先选择头像图片。", false);
      return;
    }
    try {
      const upload = await uploadImageAsset(file, "avatar");
      if (!upload.ok) {
        setOutput("profile-update-output", responseView(upload), false);
        return;
      }
      const avatarId = upload.data.prvwId || upload.data.id;
      $("profile-avatar-id").value = avatarId;
      showAssetPreview("profile-avatar-preview", avatarId, "新头像预览");
      const update = await api("PATCH", "/api/users/me", { avatarId }, { auth: true, purpose: "应用新头像到个人资料" });
      setOutput("profile-update-output", {
        upload: responseView(upload),
        appliedAvatarId: avatarId,
        profileUpdate: responseView(update)
      }, update.ok);
      if (update.ok) await getMyProfile();
    } catch (error) { setOutput("profile-update-output", error.message, false); }
  }

  async function uploadArticleCover() {
    const file = $("cover-image-file").files[0];
    if (!file) {
      setOutput("draft-output", "请先选择封面图片。", false);
      return;
    }
    const aid = $("edit-aid").value.trim();
    try {
      const upload = await uploadImageAsset(file, "cover", aid);
      if (!upload.ok) {
        setOutput("draft-output", responseView(upload), false);
        return;
      }
      const coverId = upload.data.prvwId || upload.data.id;
      $("draft-cover").value = coverId;
      showAssetPreview("draft-cover-preview", coverId, "文章封面预览");
      if (!aid) {
        setOutput("draft-output", {
          upload: responseView(upload),
          selectedCoverId: coverId,
          message: "封面已上传并填入封面 ID；填写文章 ID 后点击“更新草稿”应用。"
        }, true);
        return;
      }
      const update = await api("PATCH", `/api/articles/manage/${encodeURIComponent(aid)}`, { coverId }, {
        auth: true,
        purpose: `更新文章封面：${aid}`
      });
      setOutput("draft-output", {
        upload: responseView(upload),
        appliedCoverId: coverId,
        articleUpdate: responseView(update)
      }, update.ok);
      if (update.ok && state.currentManageArticle) state.currentManageArticle.coverId = coverId;
      if (update.ok && state.originalArticle) state.originalArticle.coverId = coverId;
    } catch (error) { setOutput("draft-output", error.message, false); }
  }

  async function uploadBodyImage() {
    const files = Array.from($("body-image-file").files || []);
    if (files.length === 0) {
      setOutput("draft-output", "请先选择正文图片。", false);
      return;
    }
    const aid = $("edit-aid").value.trim();
    const uploads = [];
    const failures = [];
    try {
      for (const file of files) {
        const upload = await uploadImageAsset(file, "article", aid);
        if (!upload.ok) {
          failures.push({ filename: file.name, status: upload.status, result: upload.data });
          continue;
        }
        const imageId = upload.data.prvwId || upload.data.id;
        uploads.push({ file: file.name, imageId, upload });
        addBodyImagePreview(imageId);
      }
      const snippets = uploads.map(({ imageId }) => `![图片](/api/files/${imageId})`);
      if (snippets.length) {
        const field = $("draft-content");
        const current = field.value;
        const separator = current.length === 0 ? "" : (current.endsWith("\n") ? "\n" : "\n\n");
        field.value = `${current}${separator}${snippets.join("\n\n")}`;
        renderMarkdown(field.value, $("draft-preview"));
      }
      setOutput("draft-output", {
        uploadedCount: uploads.length,
        failedCount: failures.length,
        uploaded: uploads.map(({ file, imageId, upload }) => ({
          file,
          imageId,
          response: responseView(upload)
        })),
        failures,
        markdown: snippets,
        message: snippets.length
          ? "图片已依次上传，并已将 Markdown 图片语句追加到文章末尾；预览卡片可单击复制。"
          : "没有图片上传成功。"
      }, failures.length === 0);
    } catch (error) { setOutput("draft-output", error.message, false); }
  }

  async function uploadFile() {
    const input = $("upload-file");
    const file = input.files && input.files[0];
    if (!file) {
      setOutput("upload-output", "请先选择文件。", false);
      return;
    }
    const articleId = $("upload-article-id").value.trim();
    const commentId = $("upload-comment-id").value.trim();
    if (articleId && commentId) {
      setOutput("upload-output", "文章 ID 与评论 ID 最多填写一个。", false);
      return;
    }
    const form = new FormData();
    form.append("purpose", $("upload-purpose").value);
    if (articleId) form.append("articleId", articleId);
    if (commentId) form.append("commentId", commentId);
    form.append("file", file);
    try {
      const result = await api("POST", "/api/files/single", form, { auth: true, form: true, purpose: `上传文件：${file.name}` });
      setOutput("upload-output", responseView(result), result.ok);
      if (result.ok) $("preview-file-id").value = result.data.prvwId || result.data.id;
    } catch (error) { setOutput("upload-output", error.message, false); }
  }

  async function loadCaptcha() {
    try {
      const result = await api("GET", "/api/auth/captcha", undefined, { purpose: "获取图形验证码" });
      setOutput("captcha-output", responseView(result), result.ok);
      if (result.ok) {
        $("captcha-id").value = result.data.id;
        $("captcha-image").src = result.data.image || "";
      }
    } catch (error) { setOutput("captcha-output", error.message, false); }
  }

  async function sendCode() {
    const body = {
      email: $("auth-email").value.trim(),
      purpose: $("code-purpose").value,
      capId: $("captcha-id").value.trim(),
      capInput: $("captcha-input").value.trim()
    };
    try {
      const result = await api("POST", "/api/auth/send-code", body, { purpose: "发送邮箱验证码" });
      setOutput("captcha-output", responseView(result), result.ok);
      if (result.ok) {
        $("register-email").value = body.email;
        $("login-email").value = body.email;
        $("reset-email").value = body.email;
        await loadCaptcha();
      }
    } catch (error) { setOutput("captcha-output", error.message, false); }
  }

  async function authenticate(kind) {
    let body;
    let endpoint;
    if (kind === "register") {
      endpoint = "/api/auth/register";
      body = {
        email: $("register-email").value.trim(),
        nickname: $("register-nickname").value.trim(),
        pwd: $("register-password").value,
        verifyCode: $("register-code").value.trim()
      };
    } else {
      endpoint = "/api/auth/login";
      const method = $("login-method").value;
      const testEmail = $("test-login-account").value;
      if (method === "pwd") {
        const pwd = testEmail && TEST_ACCOUNTS[testEmail]
          ? TEST_ACCOUNTS[testEmail]
          : $("login-password").value;
        body = { method, email: $("login-email").value.trim(), pwd };
      } else {
        body = { method, email: $("login-email").value.trim(), verifyCode: $("login-code").value.trim() };
      }
    }
    try {
      const result = await api("POST", endpoint, body, { purpose: kind === "register" ? "注册账户" : "登录账户" });
      setOutput("auth-output", responseView(result), result.ok);
      if (result.ok && result.data && result.data.accessToken) setTokens(result.data.accessToken, result.data.refreshToken);
    } catch (error) { setOutput("auth-output", error.message, false); }
  }

  async function refreshTokens() {
    const refreshToken = $("refresh-token").value.trim() || state.refreshToken;
    if (!refreshToken) {
      setOutput("token-output", "请先填写 Refresh Token。", false);
      return;
    }
    try {
      const result = await api("POST", "/api/auth/refresh", { refreshToken }, { purpose: "刷新访问令牌" });
      setOutput("token-output", responseView(result), result.ok);
      if (result.ok) setTokens(result.data.accessToken, result.data.refreshToken);
    } catch (error) { setOutput("token-output", error.message, false); }
  }

  async function logout() {
    if (!state.accessToken) {
      setOutput("auth-output", "当前没有已登录的 Access Token。", false);
      return;
    }
    try {
      const result = await api("POST", "/api/auth/logout", { refreshToken: state.refreshToken }, { auth: true, purpose: "退出登录" });
      setOutput("auth-output", responseView(result), result.ok);
      if (result.ok) setTokens("", "");
    } catch (error) { setOutput("auth-output", error.message, false); }
  }

  async function resetPassword() {
    const body = {
      email: $("reset-email").value.trim(),
      verifyCode: $("reset-code").value.trim(),
      newPwd: $("reset-password").value
    };
    try {
      const result = await api("POST", "/api/auth/reset-pwd", body, { purpose: "找回账户密码" });
      setOutput("account-action-output", responseView(result), result.ok);
    } catch (error) { setOutput("account-action-output", error.message, false); }
  }

  async function unregister() {
    if (!window.confirm("注销账户会删除或停用当前账户，确定继续吗？")) return;
    const method = $("unregister-method").value;
    const body = method === "pwd"
      ? { method, pwd: $("unregister-password").value }
      : { method, verifyCode: $("unregister-code").value.trim() };
    try {
      const result = await api("POST", "/api/auth/unregister", body, { auth: true, purpose: "注销账户" });
      setOutput("account-action-output", responseView(result), result.ok);
      if (result.ok) setTokens("", "");
    } catch (error) { setOutput("account-action-output", error.message, false); }
  }

  document.addEventListener("click", async (event) => {
    const pageLink = event.target.closest("[data-page]");
    if (pageLink) {
      showPage(pageLink.dataset.page);
      return;
    }
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "article-search") return articleSearch(false);
    if (action === "article-search-more") return articleSearch(true);
    if (action === "author-articles") return loadAuthorArticles($("author-id").value.trim(), "author-output", "author-results");
    if (action === "author-from-card") {
      $("author-id").value = button.dataset.uid;
      showPage("discover");
      return loadAuthorArticles(button.dataset.uid, "author-output", "author-results");
    }
    if (action === "read-article") return readArticle($("read-slug").value.trim(), $("read-version").value);
    if (action === "read-versions") return readArticleVersions();
    if (action === "read-from-card") {
      $("read-slug").value = button.dataset.slug;
      showPage("discover");
      return readArticle(button.dataset.slug, "");
    }
    if (action === "manage-list") return listManagedArticles();
    if (action === "create-article") {
      const body = {};
      if ($("create-slug").value.trim()) body.desiredSlug = $("create-slug").value.trim();
      const tags = parseTags($("create-tags").value);
      if (tags.length) body.tags = tags;
      try {
        const result = await api("POST", "/api/articles/manage", body, { auth: true, purpose: "创建文章" });
        setOutput("create-output", responseView(result), result.ok);
        if (result.ok && typeof result.data === "string") $("edit-aid").value = result.data;
      } catch (error) { setOutput("create-output", error.message, false); }
      return;
    }
    if (action === "select-managed-article") {
      $("edit-aid").value = button.dataset.aid;
      state.currentManageArticle = { status: button.dataset.status };
      return manageDetail();
    }
    if (action === "manage-detail") return manageDetail();
    if (action === "manage-content") return manageContent();
    if (action === "manage-versions") return manageVersions();
    if (action === "manage-events") return manageEvents(false);
    if (action === "event-more") return manageEvents(true);
    if (action === "manage-assmts") return manageAssmts();
    if (action === "put-article-assmt") return putArticleAssmt(button.dataset.assmt);
    if (action === "self-article-assmts") return getSelfArticleAssmts();
    if (action === "self-comment-assmts") return getSelfCommentAssmts();
    if (action === "comment-assmts") return getCommentAssmts();
    if (action === "get-own-comment") return getOwnComment();
    if (action === "create-article-comment") return createArticleComment();
    if (action === "load-article-comments") return loadArticleComments(true);
    if (action === "article-comment-more") return loadArticleComments(false);
    if (action === "load-comments-by-article") return loadSeparateArticleComments(true);
    if (action === "separate-comment-more") return loadSeparateArticleComments(false);
    if (action === "toggle-comment-children") {
      const cid = button.dataset.cid;
      if (state.expandedComments.has(cid)) {
        state.expandedComments.delete(cid);
        button.textContent = `共${button.dataset.childCount}条评论 展开`;
        const item = button.closest(".comment-item");
        item.querySelector(".comment-children")?.remove();
      } else {
        state.expandedComments.add(cid);
        button.textContent = "收起";
        const item = button.closest(".comment-item");
        let children = item.querySelector(".comment-children");
        if (!children) {
          children = document.createElement("div");
          children.className = "comment-children";
          item.appendChild(children);
        }
        await loadCommentChildren(cid, children);
      }
      return;
    }
    if (action === "comment-like") return updateCommentAssmt(button.dataset.cid, 1);
    if (action === "comment-dislike") return updateCommentAssmt(button.dataset.cid, -1);
    if (action === "hide-comment" || action === "show-comment") {
      const cid = button.dataset.cid;
      const vis = action === "show-comment";
      try {
        const result = await api("PATCH", `/api/comments/${encodeURIComponent(cid)}/vis`, { vis }, {
          auth: true,
          purpose: `${vis ? "显示" : "隐藏"}评论：${cid}`
        });
        setOutput("article-comment-output", responseView(result), result.ok);
        if (result.ok) {
          if (state.currentArticleId) await loadArticleComments(true);
          if (state.separateArticleId) await loadSeparateArticleComments(true);
        }
      } catch (error) { setOutput("article-comment-output", error.message, false); }
      return;
    }
    if (action === "comment-reply") {
      const cid = button.dataset.cid;
      const item = button.closest(".comment-item");
      if (item.querySelector(".comment-reply-box")) {
        item.querySelector(".comment-reply-box").remove();
        return;
      }
      const box = document.createElement("div");
      box.className = "comment-reply-box";
      const textarea = document.createElement("textarea");
      textarea.id = `reply-${cid}`;
      textarea.rows = 3;
      textarea.maxLength = 1000;
      textarea.placeholder = "回复评论";
      const send = document.createElement("button");
      send.type = "button";
      send.className = "button";
      send.textContent = "发布回复";
      send.dataset.action = "send-comment-reply";
      send.dataset.cid = cid;
      box.append(textarea, send);
      item.appendChild(box);
      return;
    }
    if (action === "send-comment-reply") {
      const explicitAid = button.closest("#separate-comment-tree") ? state.separateArticleId : state.currentArticleId;
      return createArticleComment(button.dataset.cid, explicitAid);
    }
    if (action === "submit-article") return articleMutation("submit", "提交文章发布");
    if (action === "toggle-visibility") return articleMutation("visibility", "更新文章可见性");
    if (action === "trash-article") return articleMutation("trash", "将文章移入回收站");
    if (action === "delete-article-force") return articleMutation("delete-force", "直接删除文章");
    if (action === "restore-article") return articleMutation("restore", "恢复文章");
    if (action === "create-draft" || action === "update-draft") {
      const aid = $("edit-aid").value.trim();
      if (!aid) {
        setOutput("draft-output", "请先创建文章或填写文章 ID。", false);
        return;
      }
      const creating = action === "create-draft";
      const body = {};
      if (creating) {
        body.title = $("draft-title").value;
        body.content = $("draft-content").value;
        if ($("draft-summary").value !== "") body.summary = $("draft-summary").value;
      } else {
        try {
          const original = await ensureOriginalArticle(aid, $("edit-version").value);
          Object.assign(body, buildArticleUpdateBody(original));
        } catch (error) {
          setOutput("draft-output", error.message, false);
          return;
        }
        if (!Object.values(body).some((value) => value !== undefined)) {
          setOutput("draft-output", "没有字段发生变化。", false);
          return;
        }
      }
      try {
        const result = creating
          ? await api("POST", `/api/articles/manage/${encodeURIComponent(aid)}/draft`, body, { auth: true, purpose: "新建文章草稿" })
          : await api("PATCH", `/api/articles/manage/${encodeURIComponent(aid)}${queryString({ ver: $("edit-version").value })}`, body, { auth: true, purpose: "更新文章草稿" });
        setOutput("draft-output", responseView(result), result.ok);
        if (!creating && result.ok) applyOriginalArticleUpdate(body);
      } catch (error) { setOutput("draft-output", error.message, false); }
      return;
    }
    if (action === "user-search") {
      try {
        const result = await api("GET", `/api/users/search${queryString({
          text: $("user-search-text").value.trim(),
          cursor: $("user-search-cursor").value.trim(),
          limit: $("user-search-limit").value || 20
        })}`, undefined, { purpose: "搜索用户" });
        setOutput("user-search-output", responseView(result), result.ok);
        if (result.ok) appendUserCards("user-search-results", result.data.items);
      } catch (error) { setOutput("user-search-output", error.message, false); }
      return;
    }
    if (action === "public-user") return readPublicUser($("public-user-id").value.trim());
    if (action === "public-user-from-card") {
      $("public-user-id").value = button.dataset.uid;
      return readPublicUser(button.dataset.uid);
    }
    if (action === "my-profile") return getMyProfile();
    if (action === "update-profile") {
      const body = {};
      if ($("profile-nickname").value.trim()) body.nickname = $("profile-nickname").value.trim();
      if ($("profile-signature").value !== "") body.signature = $("profile-signature").value;
      if ($("profile-avatar-id").value.trim()) body.avatarId = $("profile-avatar-id").value.trim();
      if (!Object.keys(body).length) {
        setOutput("profile-update-output", "请填写至少一个需要更新的字段。", false);
        return;
      }
      try {
        const result = await api("PATCH", "/api/users/me", body, { auth: true, purpose: "更新我的个人资料" });
        setOutput("profile-update-output", responseView(result), result.ok);
        if (result.ok) await getMyProfile();
      } catch (error) { setOutput("profile-update-output", error.message, false); }
      return;
    }
    if (action === "query-files") return queryFiles();
    if (action === "preview-file") return previewFile();
    if (action === "download-file") return downloadFile();
    if (action === "delete-file") {
      const fid = $("preview-file-id").value.trim();
      if (!fid) {
        setOutput("file-action-output", "请输入文件 ID。", false);
        return;
      }
      if (!window.confirm("确定删除这个文件吗？")) return;
      try {
        const result = await api("DELETE", `/api/files/${encodeURIComponent(fid)}`, undefined, { auth: true, purpose: `删除文件：${fid}` });
        setOutput("file-action-output", responseView(result), result.ok);
        if (result.ok) $("file-preview").querySelector("img").src = DEFAULT_AVATAR;
      } catch (error) { setOutput("file-action-output", error.message, false); }
      return;
    }
    if (action === "use-file-id") {
      $("preview-file-id").value = button.dataset.fid;
      return previewFile();
    }
    if (action === "upload-file") return uploadFile();
    if (action === "upload-profile-avatar") return uploadProfileAvatar();
    if (action === "upload-article-cover") return uploadArticleCover();
    if (action === "upload-body-image") return uploadBodyImage();
    if (action === "captcha") return loadCaptcha();
    if (action === "send-code") return sendCode();
    if (action === "register" || action === "login") return authenticate(action);
    if (action === "save-tokens") {
      setTokens($("access-token").value.trim(), $("refresh-token").value.trim());
      setOutput("token-output", "令牌已保存在当前浏览器。", true);
      return;
    }
    if (action === "refresh-token") return refreshTokens();
    if (action === "logout") return logout();
    if (action === "reset-password") return resetPassword();
    if (action === "unregister") return unregister();
    if (action === "export-logs") {
      const blob = new Blob([JSON.stringify(state.logs, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "miniblog-request-logs.json";
      link.click();
      URL.revokeObjectURL(url);
      return;
    }
    if (action === "clear-logs") {
      if (!window.confirm("确定清空本地请求日志吗？")) return;
      state.logs = [];
      writeLogs();
    }
  });

  $("file-query-by").addEventListener("change", () => {
    $("file-query-id").placeholder = $("file-query-by").value === "prvwIds" ? "UUIDv7，多个用逗号分隔" : "UUIDv7";
  });
  let markdownPreviewTimer;
  $("draft-content").addEventListener("input", () => {
    window.clearTimeout(markdownPreviewTimer);
    markdownPreviewTimer = window.setTimeout(() => {
      renderMarkdown($("draft-content").value, $("draft-preview"));
    }, 250);
  });
  $("login-method").addEventListener("change", () => {
    if ($("test-login-account").value && $("login-method").value !== "pwd") {
      $("test-login-account").value = "";
    }
    $("login-password").disabled = $("login-method").value !== "pwd";
    $("login-code").disabled = $("login-method").value !== "code";
    $("manual-login-password-field").hidden = $("login-method").value !== "pwd";
    $("manual-login-code-field").hidden = $("login-method").value !== "code";
  });
  $("test-login-account").addEventListener("change", () => {
    const email = $("test-login-account").value;
    if (email) {
      $("login-email").value = email;
      $("login-method").value = "pwd";
      $("login-method").disabled = true;
      $("login-password").value = "";
      $("login-password").disabled = true;
      $("login-code").disabled = true;
      $("manual-login-password-field").hidden = true;
      $("manual-login-code-field").hidden = true;
      return;
    }
    $("login-method").disabled = false;
    $("login-method").value = "pwd";
    $("login-password").value = "";
    $("login-password").disabled = false;
    $("login-code").disabled = true;
    $("manual-login-password-field").hidden = false;
    $("manual-login-code-field").hidden = true;
  });
  $("login-email").addEventListener("input", () => {
    const selectedEmail = $("test-login-account").value;
    if (selectedEmail && $("login-email").value.trim() !== selectedEmail) {
      $("test-login-account").value = "";
      $("login-method").disabled = false;
    }
  });
  $("unregister-method").addEventListener("change", () => {
    $("unregister-password").disabled = $("unregister-method").value !== "pwd";
    $("unregister-code").disabled = $("unregister-method").value !== "code";
  });

  setTokens(state.accessToken, state.refreshToken);
  updateAssmtButtons();
  $("login-password").disabled = $("login-method").value !== "pwd";
  $("login-code").disabled = $("login-method").value !== "code";
  $("manual-login-password-field").hidden = $("login-method").value !== "pwd";
  $("manual-login-code-field").hidden = $("login-method").value !== "code";
  $("unregister-password").disabled = $("unregister-method").value !== "pwd";
  $("unregister-code").disabled = $("unregister-method").value !== "code";
  renderLogs();
  loadCaptcha();
})();
