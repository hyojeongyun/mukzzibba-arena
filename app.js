(() => {
  "use strict";

  const STORAGE_KEY = "rps-tracker-v2";
  const GOAL_WINS = 300;

  const $ = (sel) => document.querySelector(sel);

  const els = {
    setupScreen: $("#setup-screen"),
    setupForm: $("#setup-form"),
    setupP1: $("#setup-p1"),
    setupP2: $("#setup-p2"),
    appScreen: $("#app-screen"),

    heroNameA: $("#hero-name-a"),
    heroNameB: $("#hero-name-b"),
    heroWinsA: $("#hero-wins-a"),
    heroWinsB: $("#hero-wins-b"),
    heroRateA: $("#hero-rate-a"),
    heroRateB: $("#hero-rate-b"),
    heroDraws: $("#hero-draws"),
    heroTotal: $("#hero-total"),
    crownA: $("#crown-a"),
    crownB: $("#crown-b"),

    raceFillA: $("#race-fill-a"),
    raceFillB: $("#race-fill-b"),
    raceNumA: $("#race-num-a"),
    raceNumB: $("#race-num-b"),

    championBelt: $("#champion-belt"),
    championName: $("#champion-name"),

    champion300: $("#champion-300"),
    champion300Name: $("#champion-300-name"),

    roundNum: $("#round-num"),
    nextRoundNum: $("#next-round-num"),

    btnAName: $("#btn-a-name"),
    btnBName: $("#btn-b-name"),
    resultButtons: document.querySelectorAll(".btn-result"),
    undoBtn: $("#undo-btn"),
    renameBtn: $("#rename-btn"),

    historyAccordion: $("#history-accordion"),
    historyCount: $("#history-count"),
    historyList: $("#history-list"),

    resetBtn: $("#reset-btn"),
  };

  /** @type {{p1: string, p2: string, matches: {id: string, t: number, w: "A"|"B"|null}[]} | null} */
  let state = loadState();

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (typeof p?.p1 !== "string" || typeof p?.p2 !== "string") return null;
      if (!p.p1.trim() || !p.p2.trim()) return null;
      return {
        p1: p.p1,
        p2: p.p2,
        matches: Array.isArray(p.matches) ? p.matches : [],
      };
    } catch {
      return null;
    }
  }

  function saveState() {
    if (state) localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[c]);
  }

  function formatTime(t) {
    const d = new Date(t);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear().toString().slice(2)}.${pad(d.getMonth() + 1)}.${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function toRoman(num) {
    if (!Number.isFinite(num) || num <= 0) return String(num);
    if (num > 3999) return String(num);
    const map = [
      [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"],
      [100, "C"], [90, "XC"], [50, "L"], [40, "XL"],
      [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
    ];
    let n = Math.floor(num), out = "";
    for (const [v, s] of map) {
      while (n >= v) { out += s; n -= v; }
    }
    return out;
  }

  /* ---------- screen switching ---------- */
  function showSetup(prefill = false) {
    els.appScreen.hidden = true;
    els.setupScreen.hidden = false;
    if (prefill && state) {
      els.setupP1.value = state.p1;
      els.setupP2.value = state.p2;
    } else {
      els.setupP1.value = "";
      els.setupP2.value = "";
    }
    setTimeout(() => els.setupP1.focus(), 50);
  }

  function showApp() {
    els.setupScreen.hidden = true;
    els.appScreen.hidden = false;
    render();
  }

  /* ---------- handlers ---------- */
  els.setupForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const p1 = els.setupP1.value.trim();
    const p2 = els.setupP2.value.trim();
    if (!p1 || !p2) return;
    if (p1.toLowerCase() === p2.toLowerCase()) {
      alert("두 전사의 이름이 같다. 서로 다른 이름을 주어라.");
      return;
    }
    if (state) { state.p1 = p1; state.p2 = p2; }
    else { state = { p1, p2, matches: [] }; }
    saveState();
    showApp();
  });

  els.renameBtn.addEventListener("click", () => showSetup(true));

  els.resultButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const result = btn.dataset.result;
      if (!state) return;
      const winner = result === "DRAW" ? null : result;
      state.matches.push({ id: uid(), t: Date.now(), w: winner });
      saveState();
      render();
      flashButton(btn, result);
      if (result === "A" || result === "B") triggerCelebration(result);
    });
  });

  function triggerCelebration(result) {
    const winSel = result === "A" ? ".hero-a" : ".hero-b";
    const losSel = result === "A" ? ".hero-b" : ".hero-a";
    const winner = document.querySelector(winSel);
    const loser = document.querySelector(losSel);
    if (!winner || !loser) return;

    winner.classList.remove("celebrating");
    loser.classList.remove("defeated");
    void winner.offsetWidth;
    winner.classList.add("celebrating");
    loser.classList.add("defeated");

    // Winner fanfare particles — fixed-positioned to viewport, no layout impact
    const wRect = winner.getBoundingClientRect();
    const wcx = wRect.left + wRect.width / 2;
    const wcy = wRect.top + wRect.height * 0.45;
    const emojis = ["🎉", "✨", "⚔", "🎊", "✨", "⭐", "🎉", "✨"];
    emojis.forEach((e, i) => {
      const p = document.createElement("span");
      p.className = "fanfare-particle";
      p.textContent = e;
      p.style.left = `${wcx}px`;
      p.style.top = `${wcy}px`;
      const angle = (i / emojis.length) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 40 + Math.random() * 30;
      p.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
      p.style.setProperty("--dy", `${Math.sin(angle) * dist - 30}px`);
      p.style.setProperty("--rotate", `${(Math.random() - 0.5) * 540}deg`);
      p.style.setProperty("--delay", `${i * 40}ms`);
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 2000);
    });

    // Loser skull — fixed-positioned
    const lRect = loser.getBoundingClientRect();
    const skull = document.createElement("span");
    skull.className = "skull-marker";
    skull.textContent = "💀";
    skull.style.left = `${lRect.left + lRect.width / 2}px`;
    skull.style.top = `${lRect.top + lRect.height * 0.45}px`;
    document.body.appendChild(skull);
    setTimeout(() => skull.remove(), 1900);

    setTimeout(() => {
      winner.classList.remove("celebrating");
      loser.classList.remove("defeated");
    }, 1900);
  }

  els.undoBtn.addEventListener("click", () => {
    if (!state || state.matches.length === 0) return;
    if (!confirm("방금의 결투를 비문에서 지울까요?")) return;
    state.matches.pop();
    saveState();
    render();
  });

  els.resetBtn.addEventListener("click", () => {
    if (!confirm("아레나의 모든 비문(전사와 결투 기록)을 소거할까요?\n되돌릴 수 없다.")) return;
    if (!confirm("진정 그러한가? 최후의 확인이다.")) return;
    state = null;
    localStorage.removeItem(STORAGE_KEY);
    showSetup(false);
  });

  function flashButton(btn, result) {
    const cls = result === "A" ? "flash-a" : result === "B" ? "flash-b" : "flash-draw";
    btn.classList.remove("flash-a", "flash-b", "flash-draw");
    void btn.offsetWidth;
    btn.classList.add(cls);
  }

  /* ---------- compute ---------- */
  function computeStats() {
    let wA = 0, wB = 0, draws = 0;
    for (const m of state.matches) {
      if (m.w === "A") wA++;
      else if (m.w === "B") wB++;
      else draws++;
    }
    return { wA, wB, draws, total: state.matches.length };
  }

  // The first fighter (in chronological order) to hit GOAL_WINS becomes ΒΑΣΙΛΕΥΣ
  function findChampionAt300() {
    let wA = 0, wB = 0;
    for (const m of state.matches) {
      if (m.w === "A") {
        wA++;
        if (wA === GOAL_WINS) return "A";
      } else if (m.w === "B") {
        wB++;
        if (wB === GOAL_WINS) return "B";
      }
    }
    return null;
  }

  /* ---------- render ---------- */
  function render() {
    if (!state) return;
    const { p1, p2, matches } = state;
    const { wA, wB, draws, total } = computeStats();

    // Combat buttons + names
    els.btnAName.textContent = p1;
    els.btnBName.textContent = p2;
    els.heroNameA.textContent = p1;
    els.heroNameB.textContent = p2;
    els.heroWinsA.textContent = wA;
    els.heroWinsB.textContent = wB;
    els.heroDraws.textContent = draws;
    els.heroTotal.textContent = total;

    const rateA = total ? ((wA / total) * 100).toFixed(1) + "%" : "—";
    const rateB = total ? ((wB / total) * 100).toFixed(1) + "%" : "—";
    els.heroRateA.textContent = "ΝΙΚΗ " + rateA;
    els.heroRateB.textContent = "ΝΙΚΗ " + rateB;

    // Round counter (Roman)
    const nextRoundRoman = toRoman(total + 1);
    els.roundNum.textContent = nextRoundRoman;
    els.nextRoundNum.textContent = nextRoundRoman;

    // RACE TO 300
    const pctA = Math.min(100, (wA / GOAL_WINS) * 100);
    const pctB = Math.min(100, (wB / GOAL_WINS) * 100);
    els.raceFillA.style.width = pctA + "%";
    els.raceFillB.style.width = pctB + "%";
    els.raceNumA.textContent = `${wA} / ${GOAL_WINS}`;
    els.raceNumB.textContent = `${wB} / ${GOAL_WINS}`;

    // Champion logic — 300 takes priority over current-leader banner
    const champion300 = findChampionAt300();
    if (champion300) {
      const name = champion300 === "A" ? p1 : p2;
      els.champion300Name.textContent = name;
      els.champion300.hidden = false;
      els.championBelt.hidden = true;
      // Both crowns hidden — full champion mode
      els.crownA.classList.toggle("show", champion300 === "A");
      els.crownB.classList.toggle("show", champion300 === "B");
    } else {
      els.champion300.hidden = true;
      const leaderA = wA > wB && total > 0;
      const leaderB = wB > wA && total > 0;
      els.crownA.classList.toggle("show", leaderA);
      els.crownB.classList.toggle("show", leaderB);
      if (leaderA) {
        els.championName.textContent = p1;
        els.championBelt.hidden = false;
      } else if (leaderB) {
        els.championName.textContent = p2;
        els.championBelt.hidden = false;
      } else {
        els.championBelt.hidden = true;
      }
    }

    // Chronicle
    els.historyCount.textContent = `(${matches.length})`;
    if (matches.length === 0) {
      els.historyList.innerHTML = `<li class="empty">아직 새겨진 결투가 없다. 첫 라운드를 시작하라.</li>`;
    } else {
      const withRound = matches.map((m, i) => ({ ...m, round: i + 1 }));
      const recent = withRound.slice().sort((x, y) => y.t - x.t).slice(0, 50);
      els.historyList.innerHTML = recent.map((m) => {
        const time = formatTime(m.t);
        let result;
        if (m.w === null) {
          result = `
            <span class="history-draw">${escapeHTML(p1)}</span>
            <span class="history-vs">— DRAW —</span>
            <span class="history-draw">${escapeHTML(p2)}</span>
          `;
        } else if (m.w === "A") {
          result = `
            <span class="history-winner-a">${escapeHTML(p1)} ▲</span>
            <span class="history-vs">vs</span>
            <span class="history-loser">${escapeHTML(p2)}</span>
          `;
        } else {
          result = `
            <span class="history-loser">${escapeHTML(p1)}</span>
            <span class="history-vs">vs</span>
            <span class="history-winner-b">${escapeHTML(p2)} ▲</span>
          `;
        }
        return `<li class="history-item">
          <span class="history-round">
            <span class="history-round-label">ROUND</span>
            <span class="history-round-num">${toRoman(m.round)}</span>
          </span>
          <span class="history-body">
            <span class="history-time">${time}</span>
            <span class="history-result">${result}</span>
          </span>
        </li>`;
      }).join("");
    }

    els.undoBtn.hidden = matches.length === 0;
  }

  /* ---------- boot ---------- */
  if (state) showApp();
  else showSetup(false);
})();
