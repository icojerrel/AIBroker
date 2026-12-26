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
  let demoTimer = 0;
  let glassesHost = "";
  let translator = null;
  let translatorKey = "";

  function setMode(label) {
    modeEl.textContent = label;
  }

  function renderCaption(text) {
    const lines = hud.visibleLines(text, hud.VIEW_CHARS, hud.VIEW_LINES);
    captionEl.textContent = lines.length ? lines.join("\n") : " ";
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

  async function present(text) {
    const clean = String(text || "").trim();
    if (!clean) return;
    let shown = clean;
    if (translateEl.checked) {
      const source = langEl.value.startsWith("nl") ? "nl" : "en";
      const target = source === "nl" ? "en" : "nl";
      try {
        const active = await ensureTranslator(source, target);
        if (active) shown = await active.translate(clean);
        else liveStatus.textContent = "Vertalen zit niet in deze browser. De brontekst blijft staan.";
      } catch (error) {
        liveStatus.textContent = "Vertalen lukte niet. De brontekst blijft staan.";
      }
    }
    renderCaption(shown);
    sendToGlasses(shown);
  }

  async function sendToGlasses(text) {
    if (!glassesHost) return;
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
    if (recognition) {
      recognition.onend = null;
      recognition.stop();
      recognition = null;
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
    present(demoLines[0]);
    demoTimer = setInterval(function () {
      index = (index + 1) % demoLines.length;
      present(demoLines[index]);
    }, 2800);
  }

  function startListen() {
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) {
      liveStatus.textContent = "Deze browser heeft geen spraakherkenning. Gebruik het voorbeeld of typ een regel.";
      return;
    }
    stopAll();
    recognition = new Speech();
    recognition.lang = langEl.value;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = function (event) {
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
    recognition.onerror = function (event) {
      liveStatus.textContent = "Luisteren stopte: " + event.error + ".";
      setMode("wacht");
    };
    recognition.onend = function () {
      if (recognition) recognition.start();
    };
    recognition.start();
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
    stopAll();
    const input = document.getElementById("line");
    present(input.value);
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
    if (recognition) startListen();
  });

  tickClock();
  setInterval(tickClock, 10000);
  renderCaption("Druk op start. De tekst komt hier, rechtsboven in beeld.");
})();
