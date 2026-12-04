// Project filters
const filters = document.querySelectorAll(".filter");
const projects = document.querySelectorAll(".project, .feature");
filters.forEach((button) => {
  button.addEventListener("click", () => {
    filters.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
    const filter = button.dataset.filter;
    projects.forEach((card) => {
      card.hidden = !(filter === "all" || card.dataset.category.split(" ").includes(filter));
    });
  });
});

// Hero trace: replays the shape of a real agent run through the graph.
const SCENARIOS = [
  {
    run: "reconcile_program",
    steps: [
      { node: "in", text: "program P-4521 queued from Service Bus" },
      { node: "plan", edge: "e-in", text: "plan: ingest → ocr → reconcile → report" },
      { node: "tool", edge: "e-tool", text: "ocr: 14 receipts, 212 fields extracted" },
      { node: "ret", edge: "e-ret", text: "load 107 business rules for venue + speaker" },
      { node: "rev", edge: "e-tool-rev", text: "3 discrepancies flagged for review", state: "wait" },
      { node: "rev", text: "reviewer approved 3/3", state: "done" },
    ],
  },
  {
    run: "protocol_search",
    steps: [
      { node: "in", text: "query: dose-escalation criteria, phase II" },
      { node: "plan", edge: "e-in", text: "plan: filter → hybrid search → synthesise" },
      { node: "ret", edge: "e-ret", text: "opensearch: 24 sections, tenant-scoped" },
      { node: "tool", edge: "e-tool", text: "similarity: 6 related protocols" },
      { node: "rev", edge: "e-ret-rev", text: "judge: answer grounded, 5 citations", state: "wait" },
      { node: "rev", text: "answer returned with citations", state: "done" },
    ],
  },
  {
    run: "bedside_request",
    steps: [
      { node: "in", text: "asr: \"can I get another blanket\"" },
      { node: "plan", edge: "e-in", text: "intent: environmental · slot: blanket" },
      { node: "ret", edge: "e-ret", text: "guardrails: input rail passed" },
      { node: "tool", edge: "e-tool", text: "queue: priority 3, ward 4B" },
      { node: "rev", edge: "e-tool-rev", text: "output rail passed", state: "wait" },
      { node: "rev", text: "avatar reply streamed in 0.9 s", state: "done" },
    ],
  },
];

const graph = document.getElementById("graph");
const log = document.getElementById("trace-log");
const runLabel = document.getElementById("trace-run");
const toggle = document.getElementById("trace-toggle");
const packet = document.getElementById("packet");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (graph && log) {
  const nodes = new Map([...graph.querySelectorAll(".node")].map((node) => [node.dataset.node, node]));
  let scenarioIndex = 0;
  let stepIndex = 0;
  let clock = 0;
  let paused = false;
  let visible = true;
  let timer = null;

  const fmt = (ms) => `${(ms / 1000).toFixed(2)}s`;

  function addLine(step, elapsed) {
    const item = document.createElement("li");
    const cls = step.state === "done" ? "ok" : step.state === "wait" ? "wait" : "";
    item.innerHTML = `<span class="t">${fmt(elapsed)}</span><span class="n"></span><span class="${cls}"></span>`;
    item.children[1].textContent = step.node === "rev" ? "review" : step.node === "ret" ? "retrieve" : step.node === "plan" ? "planner" : step.node;
    item.children[2].textContent = step.text;
    if (!reduceMotion) item.classList.add("is-new");
    log.append(item);
    while (log.children.length > 7) log.firstElementChild.remove();
  }

  function highlight(step) {
    nodes.forEach((node) => node.classList.remove("is-active", "is-wait", "is-done"));
    graph.querySelectorAll(".edges path").forEach((path) => path.classList.remove("is-hot"));
    const node = nodes.get(step.node);
    if (step.state === "wait") node.classList.add("is-wait");
    else if (step.state === "done") node.classList.add("is-done");
    else node.classList.add("is-active");
    if (step.edge) document.getElementById(step.edge).classList.add("is-hot");
  }

  function movePacket(edgeId, done) {
    const path = edgeId && document.getElementById(edgeId);
    if (!path || reduceMotion) {
      packet.setAttribute("cx", "-20");
      done();
      return;
    }
    const length = path.getTotalLength();
    const start = performance.now();
    const duration = 520;
    function frame(now) {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const point = path.getPointAtLength(eased * length);
      packet.setAttribute("cx", point.x);
      packet.setAttribute("cy", point.y);
      if (t < 1) requestAnimationFrame(frame);
      else {
        packet.setAttribute("cx", "-20");
        done();
      }
    }
    requestAnimationFrame(frame);
  }

  function tick() {
    timer = null;
    if (paused || !visible) return;
    const scenario = SCENARIOS[scenarioIndex];
    if (stepIndex === 0) {
      runLabel.textContent = `run · ${scenario.run}`;
      clock = 0;
    }
    const step = scenario.steps[stepIndex];
    movePacket(step.edge, () => {
      clock += 180 + Math.round(Math.random() * 900);
      highlight(step);
      addLine(step, clock);
      stepIndex += 1;
      let wait = step.state === "wait" ? 1500 : 900;
      if (stepIndex >= scenario.steps.length) {
        stepIndex = 0;
        scenarioIndex = (scenarioIndex + 1) % SCENARIOS.length;
        wait = 2600;
      }
      timer = setTimeout(tick, wait);
    });
  }

  function schedule() {
    if (!timer && !paused && visible) timer = setTimeout(tick, 400);
  }

  if (reduceMotion) {
    // Show one finished run, no movement.
    const scenario = SCENARIOS[0];
    let elapsed = 0;
    scenario.steps.forEach((step) => {
      elapsed += 600;
      addLine(step, elapsed);
    });
    highlight(scenario.steps.at(-1));
    toggle.hidden = true;
  } else {
    toggle.addEventListener("click", () => {
      paused = !paused;
      toggle.setAttribute("aria-pressed", String(paused));
      toggle.textContent = paused ? "Play" : "Pause";
      if (!paused) schedule();
    });
    new IntersectionObserver((entries) => {
      visible = entries[0].isIntersecting && !document.hidden;
      schedule();
    }).observe(graph);
    document.addEventListener("visibilitychange", () => {
      visible = !document.hidden;
      schedule();
    });
    schedule();
  }
}

// Rail navigation: mark the section being read.
const navLinks = [...document.querySelectorAll(".rail-nav a")];
const sections = navLinks.map((link) => document.getElementById(link.dataset.section)).filter(Boolean);
if (sections.length && "IntersectionObserver" in window) {
  const setCurrent = (id) => navLinks.forEach((link) => link.setAttribute("aria-current", String(link.dataset.section === id)));
  const spy = new IntersectionObserver(
    (entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setCurrent(visible[0].target.id);
    },
    { rootMargin: "-20% 0px -65% 0px" },
  );
  sections.forEach((section) => spy.observe(section));
}

// Live repository stats from the public GitHub API; the page reads fine without them.
(async () => {
  const cards = [...document.querySelectorAll("[data-repo]")];
  if (!cards.length) return;
  try {
    const res = await fetch("https://api.github.com/users/abhayraj-ai/repos?per_page=100&sort=pushed");
    if (!res.ok) return;
    const repos = new Map((await res.json()).map((repo) => [repo.name, repo]));
    const month = new Intl.DateTimeFormat("en", { month: "short", year: "numeric" });
    cards.forEach((card) => {
      const repo = repos.get(card.dataset.repo);
      const meta = card.querySelector(".repo-meta");
      if (!repo || !meta) return;
      const parts = [];
      if (repo.language) parts.push(repo.language);
      if (repo.stargazers_count > 0) parts.push(`★ ${repo.stargazers_count}`);
      parts.push(`updated ${month.format(new Date(repo.pushed_at))}`);
      meta.textContent = parts.join(" · ");
    });
  } catch {
    /* offline or rate-limited: leave the static content as is */
  }
})();
