(() => {
  const url = new URL(location.href);
  const style = url.searchParams.get("style");
  const explicit = style === "paper" || style === "classic";
  let theme = explicit ? style : "paper";
  try {
    if (explicit) {
      localStorage.setItem("gallery-appearance", style);
      url.searchParams.delete("style");
      history.replaceState(history.state, "", url);
    } else {
      theme = localStorage.getItem("gallery-appearance") || theme;
    }
  } catch {
    // Restricted webviews can still use the URL to select a theme.
  }
  const active = theme !== "classic";
  if (active) {
    document.documentElement.lang = "en";
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "/lab/paper.css?rev=home49";
    document.head.append(css);
  }
  // The router reads the language before DOMContentLoaded.
  document.addEventListener("DOMContentLoaded", init, { once: true });
  function init() {
    const button = document.getElementById("paper");
    button.textContent = active ? "深色中文" : "English · Light";
    button.onclick = () => {
      const next = new URL(location.href);
      next.searchParams.set("style", active ? "classic" : "paper");
      location.replace(next);
    };
    if (!active) return;
    document.querySelector("h1").innerHTML = "Agent<span>Scope</span>";
    dict = window.galleryTerms;
    attach(document);
    document.title = translate(document.title);
  }
  let dict;
  const han = /[一-龥]/;
  const translate = (s) =>
    dict[s] ||
    s
      .replace(/信 息 河/g, "Message river")
      .replace(/(\d+)月(\d+)日/g, "$1/$2")
      .replace(/(\d+)日/g, "$1")
      .replace(/(\d+(?:\.\d+)?)万/g, (_, n) =>
        Math.round(Number(n) * 10000).toLocaleString("en-US"),
      )
      .replace(/[一-龥]+/g, (m, i) =>
        dict[m]
          ? (i && /[a-z0-9]/i.test(s[i - 1]) ? " " : "") +
            dict[m] +
            (/[a-z0-9]/i.test(s[i + m.length] || "") ? " " : "")
          : m,
      );
  const installed = new WeakSet();

  const parse = (s) => {
    if (!s || !s.startsWith("rgb")) return null;
    const [r, g, b, a = 1] = s.match(/[0-9.]+/g).map(Number);
    return {
      r,
      g,
      b,
      a,
      light: 0.25 * r + 0.62 * g + 0.13 * b,
      spread: Math.max(r, g, b) - Math.min(r, g, b),
    };
  };
  function paint(el, cs) {
    // Heatmap values determine both the background and the contrasting text.
    if (el.matches(".cell")) return;
    if (el.namespaceURI === "http://www.w3.org/2000/svg") {
      if (el.closest("defs,pattern,marker,symbol")) return;
      const fill = parse(cs.fill),
        stroke = parse(cs.stroke);
      const label = el.matches("text,tspan,textPath");
      if (
        !label &&
        fill &&
        fill.light > 155 &&
        fill.spread > 60 &&
        el.matches("path,circle") &&
        !el.closest(".network,.agent-layer,.react-flow,.mark,.elk")
      ) {
        el.style.setProperty(
          "fill",
          "rgb(" +
            [fill.r, fill.g, fill.b]
              .map((c) => Math.round(c * 0.79))
              .join(",") +
            ")",
        );
      }
      if (label) {
        if (el.matches('#braid text[pointer-events="none"]')) return;
        if (!fill || fill.light > 139)
          el.style.setProperty(
            "fill",
            fill && fill.spread > 48 ? "#176c70" : "#263f53",
            "important",
          );
        if (stroke && stroke.light < 80)
          el.style.setProperty("stroke", "white", "important");
      } else {
        if (fill && fill.a > 0.1 && fill.light < 65 && fill.b < 115)
          el.style.setProperty(
            "fill",
            fill.r > fill.b
              ? "#ffe2dc"
              : fill.light < 35
                ? "#ffffff"
                : "#eaf1f6",
            "important",
          );
        if (
          stroke &&
          stroke.light < 96 &&
          stroke.b > stroke.r &&
          stroke.b < 145
        )
          el.style.setProperty("stroke", "#c6d5df", "important");
      }
      return;
    }
    const bg = parse(cs.backgroundColor),
      color = parse(cs.color);
    if (
      bg &&
      bg.a > 0.25 &&
      bg.light < 102 &&
      bg.b >= bg.r &&
      !(el.tagName === "I" || el.matches(".swatch,[class*=dot]"))
    ) {
      el.style.setProperty(
        "background-color",
        bg.light < 42 ? "#fff" : bg.g > bg.b ? "#d5eee8" : "#f0f5f8",
        "important",
      );
      if (cs.backgroundImage.includes("gradient"))
        el.style.setProperty("background-image", "none", "important");
    }
    if (color && color.light > 140)
      el.style.setProperty(
        "color",
        color.spread > 69 ? "#137368" : "#233f53",
        "important",
      );
    if (cs.borderTopWidth !== "0px" && parse(cs.borderTopColor)?.light < 98)
      el.style.setProperty("border-color", "#d5e0e8", "important");
  }
  function attach(doc, root = doc) {
    if (installed.has(root)) return;
    installed.add(root);
    if (root === doc) doc.documentElement.lang = "en";
    if (root !== document) {
      const link = doc.createElement("link");
      link.rel = "stylesheet";
      link.href = "/lab/paper.css?rev=home49";
      (root.head || root).append(link);
    }
    const pending = new Set();
    const translated = new WeakMap();
    function visit(n) {
      if (n.nodeType === 3) {
        if (
          han.test(n.data) && translated.get(n) !== n.data &&
          !n.parentElement?.closest(
            "script,style,pre,code,textarea,[contenteditable],#paper",
          )
        ) {
          const old = n.data,
            next = translate(old);
          if (next !== old) {
            if (
              n.parentElement?.tagName === "OPTION" &&
              !n.parentElement.hasAttribute("value")
            )
              n.parentElement.value = old;
            translated.set(n, next);
            n.data = next;
          }
        }
        return;
      }
      if (n.nodeType !== 1 || n.matches("script,style,link,pre,code,defs,head"))
        return;
      for (const a of ["placeholder", "aria-label", "title"]) {
        const value = n.getAttribute(a);
        if (value && han.test(value)) n.setAttribute(a, translate(value));
      }
      if (n.shadowRoot) attach(doc, n.shadowRoot);
      if (n.tagName === "IFRAME" && !installed.has(n)) {
        installed.add(n);
        const onload = () => {
          if (n.contentDocument?.body) attach(n.contentDocument);
        };
        n.addEventListener("load", onload);
        onload();
      }
      if (doc !== document && !n.matches("g,svg use,stop,br,.alluvial-svg path")) pending.add(n);
      for (const c of n.childNodes) visit(c);
    }
    let timer = 0;
    function flush() {
      timer = 0;
      const list = [];
      for (const n of pending) {
        if (!n.isConnected) continue;
        const cs = doc.defaultView?.getComputedStyle(n);
        if (!cs) continue;
        list.push([
          n,
          n.namespaceURI.includes("svg")
            ? { fill: cs.fill, stroke: cs.stroke }
            : {
                backgroundColor: cs.backgroundColor,
                color: cs.color,
                backgroundImage: cs.backgroundImage,
                borderTopWidth: cs.borderTopWidth,
                borderTopColor: cs.borderTopColor,
              },
        ]);
      }
      pending.clear();
      for (const [n, cs] of list) paint(n, cs);
    }
    const schedule = () => {
      if (!timer && pending.size) timer = requestAnimationFrame(flush);
    };
    const observe = new MutationObserver((records) => {
      for (const o of records) {
        if (o.type === "characterData") visit(o.target);
        else for (const n of o.addedNodes) visit(n);
      }
      schedule();
    });
    observe.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    for (const n of (root.body || root).childNodes) visit(n);
    schedule();
  }
})();
