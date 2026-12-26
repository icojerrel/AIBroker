(function () {
  const hud = window.BrilHud;
  const captionEl = document.getElementById("caption");
  const clockEl = document.getElementById("clock");
  const modeEl = document.getElementById("mode-label");
  const liveStatus = document.getElementById("live-status");
  const linkStatus = document.getElementById("link-status");
  const langEl = document.getElementById("lang");
  const translateEl = document.getElementById("translate");
  const hostEl = document.getElementById("host");

  const demoLines = [
    "Hoi, ik ben net begonnen met de bril.",
    "De tekst blijft rechtsboven, de rest van het glas blijft vrij.",
    "Kun je dat nog een keer zeggen?",
    "Ja. Eerst het prisma scherp zetten, daarna pas de firmware.",
    "En als het beeld dubbel is?",
    "Dan zit het prisma een halve millimeter scheef. Dat eerst rechtzetten.",
  ];

  let recognition = null;
  let listenActive = false;
  let demoTimer = 0;
  let glassesHost = "";
  let translator = null;
  let translatorKey = "";
  let presentSeq = 0;
  let lastCaption = "Druk op start. De tekst komt hier, rechtsboven in beeld.";

  function viewChars() {
    return window.innerWidth <= 360 ? 12 : hud.VIEW_CHARS;
  }

  function setMode(label) {
    modeEl.textContent = label;
  }

  function renderCaption(text) {
    lastCaption = text;
    const lines = hud.visibleLines(text, viewChars(), hud.VIEW_LINES);
    captionEl.textContent = lines.length ? lines.join("\n") : " ";
    return lines;
  }

  function tickClock() {
    clockEl.textContent = hud.formatClock(new Date());
  }

  async function ensureTranslator(source, target) {
    const key = source + ">" + target;
    if (translator && translatorKey === key) return translator;
    if (!("Translator" in window)) return null;
    translator = await window.Translator.create({
      sourceLanguage: source,
      targetLanguage: target,
    });
    translatorKey = key;
    return translator;
  }

  async function present(text, sourceLang) {
    const clean = String(text || "").trim();
    if (!clean) return;
    const seq = ++presentSeq;
    let shown = clean;
    if (translateEl.checked) {
      const language = sourceLang || langEl.value;
      const source = language.startsWith("nl") ? "nl" : "en";
      const target = source === "nl" ? "en" : "nl";
      try {
        const active = await ensureTranslator(source, target);
        if (seq !== presentSeq) return;
        if (active) shown = await active.translate(clean);
        else liveStatus.textContent = "Vertalen zit niet in deze browser. De brontekst blijft staan.";
      } catch (error) {
        if (seq !== presentSeq) return;
        liveStatus.textContent = "Vertalen lukte niet. De brontekst blijft staan.";
      }
    }
    if (seq !== presentSeq) return;
    const lines = renderCaption(shown);
    sendToGlasses(lines.join("\n"));
  }

  async function sendToGlasses(text) {
    if (!glassesHost || !text) return;
    try {
      const response = await fetch("http://" + glassesHost + "/hud", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text }),
      });
      if (!response.ok) throw new Error("bad status");
      linkStatus.textContent = "Gekoppeld met " + glassesHost + ". Laatste regel is verstuurd.";
    } catch (error) {
      linkStatus.textContent = "De bril op " + glassesHost + " antwoordt niet. De tekst staat wel op dit scherm.";
    }
  }

  function stopAll() {
    presentSeq += 1;
    listenActive = false;
    if (recognition) {
      const current = recognition;
      recognition = null;
      current.onresult = null;
      current.onerror = null;
      current.onend = null;
      current.stop();
    }
    if (demoTimer) {
      clearInterval(demoTimer);
      demoTimer = 0;
    }
    setMode("wacht");
  }

  function startDemo() {
    stopAll();
    let index = 0;
    setMode("voorbeeld");
    liveStatus.textContent = "Voorbeeldgesprek loopt. Er gaat geen microfoon aan.";
    present(demoLines[0], "nl-NL");
    demoTimer = setInterval(function () {
      index = (index + 1) % demoLines.length;
      present(demoLines[index], "nl-NL");
    }, 2800);
  }

  function startListen() {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) {
      liveStatus.textContent = "Deze browser heeft geen spraakherkenning. Gebruik het voorbeeld of typ een regel.";
      return;
    }
    stopAll();
    const session = new Speech();
    recognition = session;
    listenActive = true;
    session.lang = langEl.value;
    session.continuous = true;
    session.interimResults = true;
    session.onresult = function (event) {
      if (!listenActive || recognition !== session) return;
      let finalText = "";
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalText += piece;
        else interim += piece;
      }
      if (interim) renderCaption(interim);
      if (finalText) present(finalText);
    };
    session.onerror = function (event) {
      if (recognition !== session) return;
      if (event.error === "no-speech" || event.error === "aborted") return;
      listenActive = false;
      recognition = null;
      liveStatus.textContent = "Luisteren stopte: " + event.error + ".";
      setMode("wacht");
    };
    session.onend = function () {
      if (!listenActive || recognition !== session) return;
      session.start();
    };
    session.start();
    setMode("luistert");
    liveStatus.textContent = "Aan het luisteren. Praat in de gekozen taal.";
  }

  document.querySelectorAll(".tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      document.querySelectorAll(".tab").forEach(function (other) {
        other.classList.toggle("is-active", other === tab);
      });
      document.getElementById("view-hud").hidden = tab.dataset.view !== "hud";
      document.getElementById("view-build").hidden = tab.dataset.view !== "build";
    });
  });

  document.getElementById("listen").addEventListener("click", startListen);
  document.getElementById("demo").addEventListener("click", startDemo);
  document.getElementById("stop").addEventListener("click", function () {
    stopAll();
    liveStatus.textContent = "Gestopt.";
  });

  document.getElementById("manual").addEventListener("submit", function (event) {
    event.preventDefault();
    const input = document.getElementById("line");
    const value = input.value.trim();
    if (!value) {
      liveStatus.textContent = "Typ eerst een regel.";
      return;
    }
    stopAll();
    present(value);
    setMode("regel");
    liveStatus.textContent = "Regel op het glas gezet.";
  });

  document.getElementById("link").addEventListener("submit", async function (event) {
    event.preventDefault();
    const host = hostEl.value.trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
    if (!host) {
      glassesHost = "";
      linkStatus.textContent = "Nog niet gekoppeld. De tekst blijft op dit scherm.";
      return;
    }
    glassesHost = host;
    linkStatus.textContent = "Bezig met verbinden…";
    try {
      const response = await fetch("http://" + host + "/status");
      if (!response.ok) throw new Error("bad status");
      linkStatus.textContent = "Gekoppeld met " + host + ".";
    } catch (error) {
      linkStatus.textContent = "Geen antwoord van " + host + ". Controleer wifi en het IP-adres.";
    }
  });

  langEl.addEventListener("change", function () {
    translator = null;
    translatorKey = "";
    if (listenActive) startListen();
  });

  window.addEventListener("resize", function () {
    renderCaption(lastCaption);
  });

  tickClock();
  setInterval(tickClock, 10000);
  renderCaption(lastCaption);
})();
