const form = document.querySelector("#chat-form");
const input = document.querySelector("#question");
const messages = document.querySelector("#messages");
const statusEl = document.querySelector("#status");
const send = document.querySelector("#send");
const clear = document.querySelector("#clear");
const printChatBtn = document.querySelector("#print-chat");
const suggestions = document.querySelector("#suggestions");
const followupsEl = document.querySelector("#followups");
const filterDisaster = document.querySelector("#filter-disaster");
const filterPhase = document.querySelector("#filter-phase");
const filterReset = document.querySelector("#filter-reset");
const filterBadge = document.querySelector("#filter-badge");
const langButtons = document.querySelectorAll(".lang-btn");
const chatPanel = document.querySelector(".chat-panel");
const feedbackUrl = chatPanel?.dataset.feedbackUrl || "/api/feedback/";

let history = [];
let busy = false;
let currentLang = "en";
let messageCount = 0;

// ---------------------------------------------------------------------------
// Bilingual UI copy (EN / ES) — keeps all strings DOM-safe (no raw innerHTML).
// ---------------------------------------------------------------------------
const I18N = {
  en: {
    brandNote: "RECOVERY, TOGETHER",
    headerNote: "A little clarity. A next step.",
    introEyebrow: "YOUR RECOVERY COMPANION",
    pageTitleLine1: "Recovery starts",
    pageTitleLine2: "with a question.",
    introLead: "Ask about disaster recovery assistance, documents, or applications. Take it one step at a time.",
    privacyStrong: "No account needed.",
    privacyRest: "Leave out names, ID numbers, and other private details. Your conversation clears when you refresh or close this page.",
    chatEyebrow: "LET’S WORK THROUGH IT",
    chatHeading: "Ask Relay",
    printChat: "Print guide",
    newChat: "New chat",
    disasterLabel: "Disaster",
    allDisasters: "All disasters",
    phaseLabel: "Stage",
    allPhases: "All stages",
    resetFilters: "Reset",
    filterPrefix: "Filtering:",
    backendPending: "Project setup: the answer service is not connected yet. You can test sending a question, but recovery answers are not available.",
    welcomeTitle: "What would you like help with?",
    welcomeBody: "Use your own words. You don’t need to know where to start.",
    tagDocs: "Documents",
    tagAppeal: "Appeal",
    tagChecklist: "Checklist",
    tagEligibility: "Eligibility",
    tagHelp: "Get help",
    questionLabel: "Your question",
    placeholder: "Tell us what you need help understanding…",
    sendBtn: "Send",
    inputHelp: "Enter to send · Shift + Enter for a new line · Up to 2,000 characters",
    footerText: "Relay helps you understand recovery information. Assistance decisions are made by the relevant agency.",
    youLabel: "You",
    relayLabel: "Relay",
    sourcesLabel: "Sources",
    typeFirst: "Type a question first.",
    loading: "Getting your answer…",
    timeoutErr: "The answer took too long. Your question is still here; please try again.",
    invalidServer: "The server could not respond. Refresh the page and try again.",
    genericErr: "Could not get an answer. Please try again.",
    invalidAnswer: "The server returned an invalid answer. Please try again.",
    checklistProgress: (done, total) => `${done} of ${total} steps checked`,
    helpCard: {
      title: "Talk to a person",
      intro: "FEMA can answer questions about your situation directly:",
      call: "Call the FEMA Helpline",
      callHours: "7 a.m. to 11 p.m. Eastern, every day",
      online: "Apply or check your case online",
      visit: "Get in-person help at a Disaster Recovery Center",
      visitLink: "Find a center near you",
    },
    copyBtn: "Copy",
    copiedBtn: "Copied ✓",
    printBtn: "Print",
    helpfulPrompt: "Helpful?",
    yesBtn: "👍 Yes",
    noBtn: "👎 No",
    reasonPrompt: "What was missing?",
    reasons: [
      ["missing_info", "Missing details"],
      ["unclear", "Hard to understand"],
      ["off_topic", "Off-topic"],
      ["other", "Skip"],
    ],
    thanksFeedback: "Thanks for the feedback.",
    followupsLabel: "Next questions:",
    disasters: {
      flood: "Flood",
      hurricane: "Hurricane",
      wildfire: "Wildfire",
      tornado: "Tornado",
      earthquake: "Earthquake",
    },
    phases: {
      preparedness: "Preparedness",
      response: "Response",
      recovery: "Recovery",
    },
    followups: [
      { key: "checklist", text: "Turn this into a step-by-step checklist" },
      { key: "lost_docs", text: "What if my documents or ID were lost in the disaster?" },
      { key: "appeal", text: "What is the deadline and process to appeal a denial?" },
      { key: "free_help", text: "Where can I get free legal help or visit in person?" },
      { key: "citizenship", text: "How do citizenship rules affect a mixed-status household?" },
    ],
  },
  es: {
    brandNote: "RECUPERACIÓN, JUNTOS",
    headerNote: "Un poco de claridad. Un próximo paso.",
    introEyebrow: "TU COMPAÑERO DE RECUPERACIÓN",
    pageTitleLine1: "La recuperación empieza",
    pageTitleLine2: "con una pregunta.",
    introLead: "Pregunta sobre ayuda tras desastres, documentos o solicitudes. Paso a paso.",
    privacyStrong: "No necesitas cuenta.",
    privacyRest: "No escribas nombres, números de identificación ni datos privados. Tu conversación se borra al recargar o cerrar esta página.",
    chatEyebrow: "TRABAJÉMOSLO JUNTOS",
    chatHeading: "Pregúntale a Relay",
    printChat: "Imprimir guía",
    newChat: "Nuevo chat",
    disasterLabel: "Desastre",
    allDisasters: "Todos los desastres",
    phaseLabel: "Etapa",
    allPhases: "Todas las etapas",
    resetFilters: "Restablecer",
    filterPrefix: "Filtro:",
    backendPending: "Configuración del proyecto: el servicio de respuestas aún no está conectado. Puedes probar enviando una pregunta.",
    welcomeTitle: "¿En qué te gustaría ayuda?",
    welcomeBody: "Usa tus propias palabras. No necesitas saber por dónde empezar.",
    tagDocs: "Documentos",
    tagAppeal: "Apelación",
    tagChecklist: "Lista",
    tagEligibility: "Elegibilidad",
    tagHelp: "Ayuda",
    questionLabel: "Tu pregunta",
    placeholder: "Cuéntanos qué necesitas entender…",
    sendBtn: "Enviar",
    inputHelp: "Enter para enviar · Shift + Enter para nueva línea · Hasta 2,000 caracteres",
    footerText: "Relay te ayuda a entender la información de recuperación. Las decisiones las toma la agencia correspondiente.",
    youLabel: "Tú",
    relayLabel: "Relay",
    sourcesLabel: "Fuentes",
    typeFirst: "Escribe una pregunta primero.",
    loading: "Buscando tu respuesta…",
    timeoutErr: "La respuesta tardó demasiado. Tu pregunta sigue aquí; inténtalo de nuevo.",
    invalidServer: "El servidor no pudo responder. Recarga la página e inténtalo otra vez.",
    genericErr: "No se pudo obtener una respuesta. Inténtalo de nuevo.",
    invalidAnswer: "El servidor devolvió una respuesta inválida. Inténtalo de nuevo.",
    checklistProgress: (done, total) => `${done} de ${total} pasos marcados`,
    copyBtn: "Copiar",
    copiedBtn: "Copiado ✓",
    printBtn: "Imprimir",
    helpfulPrompt: "¿Te ayudó?",
    yesBtn: "👍 Sí",
    noBtn: "👎 No",
    reasonPrompt: "¿Qué faltó?",
    reasons: [
      ["missing_info", "Faltan detalles"],
      ["unclear", "Difícil de entender"],
      ["off_topic", "Fuera de tema"],
      ["other", "Omitir"],
    ],
    thanksFeedback: "Gracias por tu opinión.",
    followupsLabel: "Siguientes preguntas:",
    disasters: {
      flood: "Inundación",
      hurricane: "Huracán",
      wildfire: "Incendio forestal",
      tornado: "Tornado",
      earthquake: "Terremoto",
    },
    phases: {
      preparedness: "Preparación",
      response: "Respuesta",
      recovery: "Recuperación",
    },
    followups: [
      { key: "checklist", text: "Convierte esto en una lista de pasos a seguir" },
      { key: "lost_docs", text: "¿Qué hago si perdí mis documentos o identificación?" },
      { key: "appeal", text: "¿Cuál es el plazo y cómo apelo una denegación?" },
      { key: "free_help", text: "¿Dónde consigo ayuda legal gratuita o atención en persona?" },
      { key: "citizenship", text: "¿Cómo afectan las reglas de ciudadanía a hogares con estatus mixto?" },
    ],
  },
};

function t() {
  return I18N[currentLang];
}

function getCsrfToken() {
  return form.querySelector("[name=csrfmiddlewaretoken]")?.value || "";
}

function activeFilterValues() {
  return {
    disaster_type: filterDisaster?.value || "",
    phase: filterPhase?.value || "",
  };
}

function updateFilterBadge() {
  if (!filterDisaster || !filterPhase) return;
  const parts = [];
  if (filterDisaster.value) {
    parts.push(filterDisaster.options[filterDisaster.selectedIndex].textContent);
  }
  if (filterPhase.value) {
    parts.push(filterPhase.options[filterPhase.selectedIndex].textContent);
  }
  if (parts.length) {
    filterBadge.textContent = `${t().filterPrefix} ${parts.join(" · ")}`;
    filterBadge.hidden = false;
    filterReset.hidden = false;
  } else {
    filterBadge.hidden = true;
    filterReset.hidden = true;
  }
}

function applyLanguage(lang) {
  currentLang = lang === "es" ? "es" : "en";
  document.documentElement.lang = currentLang;
  const copy = t();

  langButtons.forEach((btn) => {
    const active = btn.dataset.lang === currentLang;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (key === "pageTitle") {
      el.textContent = "";
      el.append(copy.pageTitleLine1, " ", copy.pageTitleLine2);
    } else if (key === "privacyBox") {
      el.textContent = "";
      const strong = document.createElement("strong");
      strong.textContent = copy.privacyStrong;
      el.append(strong, document.createElement("br"), copy.privacyRest);
    } else if (typeof copy[key] === "string") {
      el.textContent = copy[key];
    }
  });

  input.placeholder = copy.placeholder;

  document.querySelectorAll("option[data-choice-type='disaster']").forEach((opt) => {
    if (copy.disasters[opt.value]) opt.textContent = copy.disasters[opt.value];
  });
  document.querySelectorAll("option[data-choice-type='phase']").forEach((opt) => {
    if (copy.phases[opt.value]) opt.textContent = copy.phases[opt.value];
  });

  suggestions.querySelectorAll("button").forEach((btn) => {
    const qText = btn.dataset[currentLang === "es" ? "qEs" : "qEn"];
    const span = btn.querySelector(".chip-text");
    if (span && qText) span.textContent = qText;
  });

  updateFilterBadge();
  if (!followupsEl.hidden) renderFollowups();
}

// ---------------------------------------------------------------------------
// Minimal Markdown renderer for assistant answers (DOM-only, never innerHTML).
// Lists with 2+ items automatically become interactive checklists.
// ---------------------------------------------------------------------------

const INLINE = /(`[^`\n]+`)|(\*\*(?=\S)[\s\S]*?\S\*\*|__(?=\S)[\s\S]*?\S__)|(\*(?=[^\s*])[^*\n]*?[^\s*]\*|\*[^\s*]\*)|\[(\d{1,2})\]|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;

function safeUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url : null;
  } catch { return null; }
}

function renderInline(text, cite) {
  const fragment = document.createDocumentFragment();
  let last = 0;
  for (const match of text.matchAll(INLINE)) {
    if (match.index > last) fragment.append(text.slice(last, match.index));
    last = match.index + match[0].length;
    const [whole, code, bold, italic, citation, linkText, linkUrl] = match;
    if (code) {
      const el = document.createElement("code");
      el.textContent = code.slice(1, -1);
      fragment.append(el);
    } else if (bold) {
      const el = document.createElement("strong");
      el.append(renderInline(bold.slice(2, -2), cite));
      fragment.append(el);
    } else if (italic) {
      const el = document.createElement("em");
      el.append(renderInline(italic.slice(1, -1), cite));
      fragment.append(el);
    } else if (citation) {
      fragment.append(cite(Number(citation)) || whole);
    } else if (linkText) {
      const url = safeUrl(linkUrl);
      if (url) {
        const el = document.createElement("a");
        el.href = url.href;
        el.target = "_blank";
        el.rel = "noopener noreferrer";
        el.textContent = linkText;
        fragment.append(el);
      } else { fragment.append(whole); }
    }
  }
  if (last < text.length) fragment.append(text.slice(last));
  return fragment;
}

function enhanceChecklists(container) {
  container.querySelectorAll("ol, ul").forEach((list) => {
    const items = Array.from(list.children).filter((el) => el.tagName === "LI");
    if (items.length < 2) return;

    const wrap = document.createElement("div");
    wrap.className = "checklist-wrap";

    const progress = document.createElement("p");
    progress.className = "checklist-progress";
    const updateProgress = () => {
      const done = list.querySelectorAll("input[type='checkbox']:checked").length;
      progress.textContent = t().checklistProgress(done, items.length);
    };

    list.parentNode.insertBefore(wrap, list);
    wrap.append(progress, list);
    list.classList.add("checklist");

    items.forEach((li) => {
      li.classList.add("checklist-item");
      const label = document.createElement("label");
      label.className = "checklist-label";
      const box = document.createElement("input");
      box.type = "checkbox";
      const textWrap = document.createElement("span");
      textWrap.className = "checklist-text";
      while (li.firstChild) textWrap.append(li.firstChild);
      box.addEventListener("change", () => {
        li.classList.toggle("checked", box.checked);
        updateProgress();
      });
      label.append(box, textWrap);
      li.append(label);
    });
    updateProgress();
  });
}

function renderMarkdown(text, cite) {
  const root = document.createDocumentFragment();
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let paragraph = [];
  let list = null;

  const flushParagraph = () => {
    if (!paragraph.length) return;
    const p = document.createElement("p");
    paragraph.forEach((line, i) => {
      if (i) p.append(document.createElement("br"));
      p.append(renderInline(line, cite));
    });
    root.append(p);
    paragraph = [];
  };
  const closeList = () => { list = null; };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      flushParagraph(); closeList();
      const body = [];
      while (++i < lines.length && !lines[i].trim().startsWith("```")) body.push(lines[i]);
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      code.textContent = body.join("\n");
      pre.append(code);
      root.append(pre);
      continue;
    }
    if (!trimmed) { flushParagraph(); closeList(); continue; }
    if (/^([-*_])\1{2,}$/.test(trimmed.replace(/\s/g, ""))) {
      flushParagraph(); closeList();
      root.append(document.createElement("hr"));
      continue;
    }
    const heading = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      flushParagraph(); closeList();
      const el = document.createElement("p");
      el.className = "md-heading";
      const strong = document.createElement("strong");
      strong.append(renderInline(heading[2].replace(/\s+#+$/, ""), cite));
      el.append(strong);
      root.append(el);
      continue;
    }
    const quote = trimmed.match(/^>\s?(.*)$/);
    if (quote) {
      flushParagraph(); closeList();
      const el = document.createElement("blockquote");
      el.append(renderInline(quote[1], cite));
      root.append(el);
      continue;
    }
    const bullet = line.match(/^\s*[-*+]\s+(.*)$/);
    const numbered = line.match(/^\s*(\d{1,3})[.)]\s+(.*)$/);
    if (bullet || numbered) {
      flushParagraph();
      const tag = bullet ? "UL" : "OL";
      if (!list || list.tagName !== tag) {
        list = document.createElement(tag.toLowerCase());
        if (numbered && numbered[1] !== "1") list.start = Number(numbered[1]);
        root.append(list);
      }
      const item = document.createElement("li");
      item.append(renderInline(bullet ? bullet[1] : numbered[2], cite));
      list.append(item);
      continue;
    }
    if (list && /^\s{2,}\S/.test(line)) {
      list.lastElementChild.append(" ", renderInline(trimmed, cite));
      continue;
    }
    closeList();
    paragraph.push(trimmed);
  }
  flushParagraph();
  return root;
}

// ---------------------------------------------------------------------------
// Feedback, Copy, Print, and Follow-up Chips
// ---------------------------------------------------------------------------

async function sendFeedback(helpful, reason = "") {
  const filters = activeFilterValues();
  try {
    await fetch(feedbackUrl, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": getCsrfToken(),
      },
      body: JSON.stringify({
        helpful,
        reason,
        language: currentLang,
        disaster_type: filters.disaster_type,
        phase: filters.phase,
      }),
    });
  } catch {
    // Feedback is best-effort; never interrupt the survivor's session.
  }
}

function formatCopyText(text, sources) {
  if (!sources.length) return text;
  const list = sources
    .map((s, i) => `[${i + 1}] ${s.title}${s.url ? ` — ${s.url}` : ""}`)
    .join("\n");
  return `${text}\n\n${t().sourcesLabel}:\n${list}`;
}

function buildMessageTools(text, sources) {
  const copy = t();
  const bar = document.createElement("div");
  bar.className = "message-tools";

  const actions = document.createElement("div");
  actions.className = "tool-group";

  const copyBtn = document.createElement("button");
  copyBtn.type = "button";
  copyBtn.className = "tool-btn";
  copyBtn.textContent = copy.copyBtn;
  copyBtn.addEventListener("click", async () => {
    const payload = formatCopyText(text, sources);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload);
      } else {
        const helper = document.createElement("textarea");
        helper.value = payload;
        document.body.append(helper);
        helper.select();
        document.execCommand("copy");
        helper.remove();
      }
      copyBtn.textContent = t().copiedBtn;
      setTimeout(() => { copyBtn.textContent = t().copyBtn; }, 2000);
    } catch {
      // Ignore clipboard permission errors silently.
    }
  });

  const printBtn = document.createElement("button");
  printBtn.type = "button";
  printBtn.className = "tool-btn";
  printBtn.textContent = copy.printBtn;
  printBtn.addEventListener("click", () => window.print());

  actions.append(copyBtn, printBtn);

  const feedbackGroup = document.createElement("div");
  feedbackGroup.className = "tool-group";
  const promptSpan = document.createElement("span");
  promptSpan.className = "feedback-prompt";
  promptSpan.textContent = copy.helpfulPrompt;

  const yesBtn = document.createElement("button");
  yesBtn.type = "button";
  yesBtn.className = "tool-btn";
  yesBtn.textContent = copy.yesBtn;

  const noBtn = document.createElement("button");
  noBtn.type = "button";
  noBtn.className = "tool-btn";
  noBtn.textContent = copy.noBtn;

  const reasonRow = document.createElement("div");
  reasonRow.className = "feedback-reasons";
  reasonRow.hidden = true;

  const finishFeedback = (statusText) => {
    feedbackGroup.textContent = "";
    const done = document.createElement("span");
    done.className = "feedback-status";
    done.textContent = statusText;
    feedbackGroup.append(done);
    reasonRow.hidden = true;
  };

  yesBtn.addEventListener("click", () => {
    finishFeedback(t().thanksFeedback);
    sendFeedback(true);
  });

  noBtn.addEventListener("click", () => {
    noBtn.classList.add("active");
    yesBtn.disabled = true;
    noBtn.disabled = true;
    reasonRow.textContent = "";
    const label = document.createElement("span");
    label.className = "feedback-prompt";
    label.textContent = t().reasonPrompt;
    reasonRow.append(label);
    t().reasons.forEach(([value, textLabel]) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tool-btn";
      btn.textContent = textLabel;
      btn.addEventListener("click", () => {
        const reasonValue = value === "other" ? "" : value;
        finishFeedback(t().thanksFeedback);
        sendFeedback(false, reasonValue);
      });
      reasonRow.append(btn);
    });
    reasonRow.hidden = false;
  });

  feedbackGroup.append(promptSpan, yesBtn, noBtn);
  bar.append(actions, feedbackGroup, reasonRow);
  return bar;
}

function renderFollowups() {
  const copy = t();
  const asked = new Set(
    history.filter((m) => m.role === "user").map((m) => m.content.toLowerCase())
  );
  const candidates = copy.followups
    .filter((item) => !asked.has(item.text.toLowerCase()))
    .slice(0, 3);

  followupsEl.textContent = "";
  if (!candidates.length || !history.length) {
    followupsEl.hidden = true;
    return;
  }
  const label = document.createElement("span");
  label.className = "followups-label";
  label.textContent = copy.followupsLabel;
  followupsEl.append(label);

  candidates.forEach((item) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "followup-btn";
    btn.textContent = item.text;
    btn.addEventListener("click", () => {
      if (busy) return;
      input.value = item.text;
      form.requestSubmit();
    });
    followupsEl.append(btn);
  });
  followupsEl.hidden = false;
}

// Shown when Relay could not answer from its sources, so the user still has a
// next step. Contact details come from the FEMA pages in the dataset.
const HELP_CONTACTS = {
  phone: "1-800-621-3362",
  phoneHref: "tel:+18006213362",
  onlineHref: "https://www.disasterassistance.gov/",
  onlineText: "DisasterAssistance.gov",
  visitHref: "https://www.fema.gov/drc",
};

function buildHelpCard() {
  const copy = t().helpCard || I18N.en.helpCard;
  const card = document.createElement("aside");
  card.className = "help-card";
  card.setAttribute("aria-label", copy.title);

  const title = document.createElement("p");
  title.className = "help-title";
  title.textContent = copy.title;
  const intro = document.createElement("p");
  intro.className = "help-intro";
  intro.textContent = copy.intro;

  const list = document.createElement("ul");
  const addItem = (label, href, linkText, note, external) => {
    const item = document.createElement("li");
    const labelEl = document.createElement("span");
    labelEl.className = "help-label";
    labelEl.textContent = label;
    const link = document.createElement("a");
    link.href = href;
    link.textContent = linkText;
    if (external) { link.target = "_blank"; link.rel = "noopener noreferrer"; }
    item.append(labelEl, link);
    if (note) {
      const noteEl = document.createElement("span");
      noteEl.className = "help-note";
      noteEl.textContent = note;
      item.append(noteEl);
    }
    list.append(item);
  };
  addItem(copy.call, HELP_CONTACTS.phoneHref, HELP_CONTACTS.phone, copy.callHours, false);
  addItem(copy.online, HELP_CONTACTS.onlineHref, HELP_CONTACTS.onlineText, "", true);
  addItem(copy.visit, HELP_CONTACTS.visitHref, copy.visitLink, "", true);

  card.append(title, intro, list);
  return card;
}

function addMessage(role, text, sources = [], {showHelp = false} = {}) {
  const id = `m${++messageCount}`;
  const copy = t();
  const article = document.createElement("article");
  article.className = `message ${role}`;
  const label = document.createElement("strong");
  label.textContent = role === "user" ? copy.youLabel : copy.relayLabel;
  article.append(label);

  if (role === "assistant") {
    const content = document.createElement("div");
    content.className = "message-body";
    const cite = (n) => {
      if (n < 1 || n > sources.length) return null;
      const sup = document.createElement("sup");
      sup.className = "cite";
      const link = document.createElement("a");
      link.href = `#${id}-source-${n}`;
      link.textContent = `[${n}]`;
      link.setAttribute("aria-label", `Source ${n}: ${sources[n - 1].title}`);
      sup.append(link);
      return sup;
    };
    content.append(renderMarkdown(text, cite));
    enhanceChecklists(content);
    article.append(content);
    if (showHelp) article.append(buildHelpCard());
  } else {
    const content = document.createElement("p");
    content.textContent = text;
    article.append(content);
  }

  if (sources.length) {
    const heading = document.createElement("p");
    heading.className = "sources-label";
    heading.textContent = copy.sourcesLabel;
    const list = document.createElement("ol");
    list.className = "sources";
    list.setAttribute("aria-label", "Supporting sources");
    sources.forEach((source, index) => {
      const item = document.createElement("li");
      item.id = `${id}-source-${index + 1}`;
      const url = safeUrl(source.url);
      if (url) {
        const link = document.createElement("a");
        link.textContent = source.title;
        link.href = url.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        item.append(link);
      } else { item.append(source.title); }
      if (source.snippet) {
        const snippet = document.createElement("span");
        snippet.className = "snippet";
        snippet.textContent = `“${source.snippet}”`;
        item.append(snippet);
      }
      list.append(item);
    });
    article.append(heading, list);
  }

  if (role === "assistant") {
    article.append(buildMessageTools(text, sources));
  }

  messages.append(article);
  // Start long answers at their heading instead of jumping past their content.
  const top = role === "assistant"
    ? messages.scrollTop + article.getBoundingClientRect().top - messages.getBoundingClientRect().top - 12
    : messages.scrollHeight;
  messages.scrollTo({top, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  return article;
}

// ---------------------------------------------------------------------------
// Event listeners
// ---------------------------------------------------------------------------

langButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    if (!busy) applyLanguage(btn.dataset.lang);
  });
});

filterDisaster?.addEventListener("change", updateFilterBadge);
filterPhase?.addEventListener("change", updateFilterBadge);
filterReset?.addEventListener("click", () => {
  if (busy) return;
  filterDisaster.value = "";
  filterPhase.value = "";
  updateFilterBadge();
});

printChatBtn?.addEventListener("click", () => window.print());

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = input.value.trim();
  const copy = t();
  if (busy) return;
  if (!question) { statusEl.textContent = copy.typeFirst; input.focus(); return; }
  busy = true;
  send.disabled = clear.disabled = input.disabled = true;
  messages.querySelector(".welcome")?.remove();
  suggestions.hidden = true;
  followupsEl.hidden = true;
  const pendingMessage = addMessage("user", question);
  statusEl.textContent = copy.loading;
  statusEl.classList.add("is-loading");
  messages.setAttribute("aria-busy", "true");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  const filters = activeFilterValues();
  try {
    const payload = {
      question,
      history: history.slice(-20),
      language: currentLang,
    };
    if (filters.disaster_type) payload.disaster_type = filters.disaster_type;
    if (filters.phase) payload.phase = filters.phase;

    const response = await fetch(form.action, {
      method: "POST",
      credentials: "same-origin",
      headers: {"Content-Type": "application/json", "X-CSRFToken": getCsrfToken()},
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    let data;
    try { data = await response.json(); } catch { throw new Error(copy.invalidServer); }
    if (!response.ok) throw new Error(data.error || copy.genericErr);
    if (typeof data.answer !== "string") throw new Error(copy.invalidAnswer);
    addMessage("assistant", data.answer, data.sources || [], {showHelp: data.show_help === true});
    history.push({role: "user", content: question}, {role: "assistant", content: data.answer.slice(0, 12000)});
    history = history.slice(-20);
    if (printChatBtn) printChatBtn.hidden = false;
    renderFollowups();
    input.value = "";
    statusEl.textContent = "";
  } catch (error) {
    pendingMessage.remove();
    if (!history.length) suggestions.hidden = false;
    else renderFollowups();
    statusEl.textContent = error.name === "AbortError" ? copy.timeoutErr : error.message;
  } finally {
    clearTimeout(timeout);
    statusEl.classList.remove("is-loading");
    busy = false;
    send.disabled = clear.disabled = input.disabled = false;
    messages.removeAttribute("aria-busy");
    input.focus();
  }
});

input.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) { event.preventDefault(); form.requestSubmit(); }
});

suggestions.addEventListener("click", (event) => {
  const btn = event.target.closest("button");
  if (!btn || busy) return;
  const textSpan = btn.querySelector(".chip-text");
  input.value = textSpan ? textSpan.textContent : btn.textContent;
  input.focus();
});

clear.addEventListener("click", () => {
  if (busy) return;
  history = [];
  messages.textContent = "";
  const welcomeDiv = document.createElement("div");
  welcomeDiv.className = "welcome";
  const mini = document.createElement("span");
  mini.className = "mini-mark";
  mini.setAttribute("aria-hidden", "true");
  mini.textContent = "r.";
  const h3 = document.createElement("h3");
  h3.dataset.i18n = "welcomeTitle";
  h3.textContent = t().welcomeTitle;
  const p = document.createElement("p");
  p.dataset.i18n = "welcomeBody";
  p.textContent = t().welcomeBody;
  welcomeDiv.append(mini, h3, p);
  messages.append(welcomeDiv);

  if (printChatBtn) printChatBtn.hidden = true;
  followupsEl.hidden = true;
  followupsEl.textContent = "";
  input.value = "";
  statusEl.textContent = "";
  suggestions.hidden = false;
  input.focus();
});

applyLanguage("en");
