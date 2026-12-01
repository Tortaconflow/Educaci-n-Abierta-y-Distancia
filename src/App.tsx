import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "./lib/store";
import { Avatar, Icon, Modal, useResolvedTheme, useRoute } from "./components/ui";
import { InstallButton } from "./components/InstallApp";
import type { PageDoc, PersonId } from "./lib/types";
import { dueToday } from "./lib/srs";
import { inClaudeViewer, lsGet, lsSet } from "./lib/backends";
import { plain } from "./lib/util";
import Home from "./views/Home";
import NotesIndex from "./views/NotesIndex";
import Quiz from "./views/Quiz";
import Exam from "./views/Exam";
import Flashcards from "./views/Flashcards";
import Infographics from "./views/Infographics";
import Generate from "./views/Generate";
import ProgressView from "./views/ProgressView";
import Settings from "./views/Settings";
import About from "./views/About";
import Cidiks from "./views/Cidiks";

const NoteView = lazy(() => import("./views/NoteView"));

const NAV = [
  { id: "inicio", label: "Inicio", icon: "home" },
  { id: "apuntes", label: "Apuntes", icon: "book" },
  { id: "cuestionario", label: "Cuestionarios", icon: "quiz" },
  { id: "examen", label: "Simulacro y duelo", icon: "timer" },
  { id: "tarjetas", label: "Tarjetas", icon: "cards" },
  { id: "infografias", label: "Infografías", icon: "image" },
  { id: "generar", label: "Generar con IA", icon: "sparkles" },
  { id: "progreso", label: "Progreso compartido", icon: "chart" },
  { id: "cidiks", label: "Proyecto CÍDIKS", icon: "flag" },
] as const;

export default function App() {
  const store = useStore();
  const { me, names, pages, progress, cards } = store;
  const [route, go] = useRoute();
  const theme = useResolvedTheme();
  const [navOpen, setNavOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [askWho, setAskWho] = useState(false);
  const mainRef = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setNavOpen(false);
    mainRef.current?.scrollTo({ top: 0 });
  }, [route]);

  const dueCount = useMemo(() => (me ? dueToday(cards, progress[me].cards).total : 0), [cards, me, progress]);

  const view = (() => {
    if (route.startsWith("n-")) return <NoteView key={route} id={route.slice(2)} go={go} theme={theme} />;
    if (route.startsWith("i-")) return <Infographics go={go} openId={route.slice(2)} />;
    if (route.startsWith("duelo-")) return <Exam go={go} duelId={route.slice(6)} />;
    switch (route) {
      case "apuntes": return <NotesIndex go={go} />;
      case "cuestionario": return <Quiz go={go} />;
      case "examen": return <Exam go={go} />;
      case "tarjetas": return <Flashcards go={go} />;
      case "infografias": return <Infographics go={go} />;
      case "generar": return <Generate go={go} />;
      case "progreso": return <ProgressView go={go} />;
      case "ajustes": return <Settings go={go} />;
      case "acerca": return <About go={go} />;
      case "cidiks": return <Cidiks go={go} />;
      default: return <Home go={go} />;
    }
  })();

  const crumbs = breadcrumbs(route, store.pageById);
  const needsWho = !me || askWho;

  return (
    <div className={`app ${navOpen ? "nav-open" : ""}`}>
      <div className="scrim" onClick={() => setNavOpen(false)} />
      <aside className="sidebar" aria-label="Navegación">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">EAD</span>
          <div>
            <div className="brand-name">Cuaderno EAD</div>
            <div className="brand-sub">EDC-EAD-07 · 26-27</div>
          </div>
        </div>
        <nav className="nav">
          {NAV.map((n) => (
            <a key={n.id} href={`#${n.id}`} className="nav-item" aria-current={route === n.id || (n.id === "inicio" && route === "") ? "page" : undefined}>
              <Icon name={n.icon} />
              {n.label}
              {n.id === "tarjetas" && dueCount > 0 && <span className="count">{dueCount}</span>}
            </a>
          ))}
        </nav>

        <div className="side-section" style={{ flex: 1 }}>
          <div className="side-head">
            <span className="eyebrow">Páginas</span>
            <button className="btn icon sm ghost" title="Nueva página" aria-label="Nueva página" onClick={() => go(`n-${store.createPage(null)}`)}>
              <Icon name="plus" size={16} className="" />
            </button>
          </div>
          <label className="sr-only" htmlFor="side-search">Buscar en los apuntes</label>
          <input id="side-search" className="input side-search" type="search" placeholder="Buscar en los apuntes…" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="side-scroll">
            {search.trim() ? <SearchResults q={search} pages={pages} route={route} /> : <PageTree pages={pages} route={route} me={me} />}
          </div>
        </div>

        <div className="side-foot">
          <div className="sync" title={store.syncDetail ?? store.backendLabel}>
            <span className="sync-dot" data-s={store.sync} />
            <span>{syncText(store.sync, store.backend)}</span>
          </div>
          <InstallButton />
          <a href="#ajustes" className="nav-item" aria-current={route === "ajustes" ? "page" : undefined}>
            <Icon name="settings" /> Ajustes
          </a>
          <a href="#acerca" className="nav-item" aria-current={route === "acerca" ? "page" : undefined}>
            <Icon name="info" /> Investigación y ayuda
          </a>
        </div>
      </aside>

      <main className="main" ref={mainRef} onScroll={(e) => setScrolled((e.target as HTMLElement).scrollTop > 4)}>
        <div className={`topbar ${scrolled ? "scrolled" : ""}`}>
          <button className="btn icon ghost menu-btn" aria-label="Abrir menú" onClick={() => setNavOpen(true)}>
            <Icon name="menu" className="" />
          </button>
          <div className="crumbs">
            {crumbs.map((c, i) =>
              i < crumbs.length - 1 ? (
                <span key={i} className="row" style={{ gap: 6, flexWrap: "nowrap" }}>
                  <a href={`#${c.route}`}>{c.label}</a>
                  <span className="faint">/</span>
                </span>
              ) : (
                <span key={i} className="current">{c.label}</span>
              ),
            )}
          </div>
          <div className="topbar-right">
            {!inClaudeViewer() && <ThemeToggle theme={theme} />}
            {me && (
              <button className="person-btn" onClick={() => setAskWho(true)} title="Cambiar de persona">
                <Avatar person={me} name={names[me]} />
                <span>{names[me]}</span>
              </button>
            )}
          </div>
        </div>
        <Suspense fallback={<div className="content"><p className="muted">Cargando editor…</p></div>}>{view}</Suspense>
      </main>

      {needsWho && <WhoAreYou onDone={() => setAskWho(false)} canClose={!!me} />}
    </div>
  );
}

function syncText(s: string, kind: string) {
  if (kind === "local") return "Guardado en este navegador";
  if (s === "sincronizado") return kind === "artifact" ? "Compartido · en vivo" : "Compartido · Supabase";
  if (s === "conectando") return "Conectando…";
  if (s === "sin-conexion") return "Sin conexión con la base";
  if (s === "error") return "Error al sincronizar";
  return "Guardado";
}

function ThemeToggle({ theme }: { theme: "light" | "dark" }) {
  useEffect(() => {
    const saved = lsGet<string | null>("ead:theme", null);
    if (saved) document.documentElement.setAttribute("data-theme", saved);
  }, []);
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      className="btn icon ghost"
      aria-label={theme === "dark" ? "Usar tema claro" : "Usar tema oscuro"}
      onClick={() => {
        document.documentElement.setAttribute("data-theme", next);
        lsSet("ead:theme", next);
      }}
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} className="" />
    </button>
  );
}

function breadcrumbs(route: string, byId: Map<string, PageDoc>): { label: string; route: string }[] {
  const base = [{ label: "Cuaderno", route: "inicio" }];
  if (route.startsWith("n-")) {
    const chain: PageDoc[] = [];
    let p = byId.get(route.slice(2));
    while (p && chain.length < 6) {
      chain.unshift(p);
      p = p.parent ? byId.get(p.parent) : undefined;
    }
    return [...base, { label: "Apuntes", route: "apuntes" }, ...chain.map((c) => ({ label: c.code && c.unit && c.parent ? `${c.code} ${c.title}` : c.title, route: `n-${c.id}` }))];
  }
  if (route.startsWith("i-")) return [...base, { label: "Infografías", route: "infografias" }, { label: "Editor", route }];
  if (route.startsWith("duelo-")) return [...base, { label: "Simulacro y duelo", route: "examen" }, { label: "Duelo", route }];
  const labels: Record<string, string> = Object.fromEntries([...NAV.map((n) => [n.id, n.label]), ["ajustes", "Ajustes"], ["acerca", "Investigación y ayuda"]]);
  if (route === "inicio" || !labels[route]) return [{ label: "Cuaderno", route: "inicio" }, { label: "Inicio", route: "inicio" }];
  return [...base, { label: labels[route], route }];
}

function PageTree({ pages, route, me }: { pages: PageDoc[]; route: string; me: PersonId | null }) {
  const store = useStore();
  const [open, setOpen] = useState<Record<string, boolean>>(() => lsGet("ead:tree", { "unidad-1": true }));
  const toggle = (id: string) => {
    const next = { ...open, [id]: !open[id] };
    setOpen(next);
    lsSet("ead:tree", next);
  };
  const children = (parent: string | null) =>
    pages
      .filter((p) => p.parent === parent)
      .sort((a, b) => (a.custom === b.custom ? (a.order ?? 0) - (b.order ?? 0) : a.custom ? 1 : -1));
  const activeId = route.startsWith("n-") ? route.slice(2) : "";
  const render = (p: PageDoc, depth: number) => {
    const kids = children(p.id);
    const isOpen = open[p.id] ?? false;
    const read = me ? !!store.progress[me].read[p.id] : false;
    return (
      <div key={p.id}>
        <div className="row" style={{ gap: 0, flexWrap: "nowrap", paddingLeft: depth * 12 }}>
          {kids.length ? (
            <button className="tree-toggle" aria-label={isOpen ? "Contraer" : "Expandir"} aria-expanded={isOpen} onClick={() => toggle(p.id)}>
              <Icon name={isOpen ? "down" : "right"} size={14} className="" />
            </button>
          ) : (
            <span style={{ width: 18, flex: "none" }} />
          )}
          <a href={`#n-${p.id}`} className="tree-row" aria-current={activeId === p.id ? "page" : undefined}>
            {p.code ? <span className="code">{p.code}</span> : null}
            <span className="title">{p.parent === null && p.unit ? p.title.replace(/^Unidad [IV]+\.\s*/, "") : p.title}</span>
            {read && <span className="read-dot" style={{ background: me === "b" ? "var(--rosa)" : "var(--accent)" }} title="Leído" />}
          </a>
        </div>
        {isOpen && kids.map((k) => render(k, depth + 1))}
      </div>
    );
  };
  return <div>{children(null).map((p) => render(p, 0))}</div>;
}

function SearchResults({ q, pages, route }: { q: string; pages: PageDoc[]; route: string }) {
  const needle = q.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const hits = pages
    .map((p) => {
      const text = plain(p.markdown);
      const i = norm(text).indexOf(needle);
      const inTitle = norm(p.title).includes(needle);
      return { p, i, inTitle, text };
    })
    .filter((h) => h.inTitle || h.i >= 0)
    .slice(0, 30);
  if (!hits.length) return <p className="muted" style={{ fontSize: "0.85rem", padding: "4px 8px" }}>Sin resultados para «{q}».</p>;
  return (
    <div className="stack" style={{ gap: 2 }}>
      {hits.map(({ p, i, text }) => (
        <a key={p.id} href={`#n-${p.id}`} className="tree-row" aria-current={route === `n-${p.id}` ? "page" : undefined} style={{ flexDirection: "column", alignItems: "flex-start", gap: 0 }}>
          <span style={{ fontWeight: 600 }}>{p.code ? `${p.code} · ` : ""}{p.title}</span>
          {i >= 0 && <span className="faint" style={{ fontSize: "0.75rem", lineHeight: 1.35 }}>…{text.slice(Math.max(0, i - 30), i + 60)}…</span>}
        </a>
      ))}
    </div>
  );
}

function WhoAreYou({ onDone, canClose }: { onDone: () => void; canClose: boolean }) {
  const { names, setMeta, setMe, me } = useStore();
  const [a, setA] = useState(names.a);
  const [b, setB] = useState(names.b);
  const pick = (p: PersonId) => {
    if (a !== names.a || b !== names.b) setMeta({ people: { a: a.trim() || "Estudiante A", b: b.trim() || "Estudiante B" } });
    setMe(p);
    onDone();
  };
  return (
    <Modal label="¿Quién está estudiando?" onClose={canClose ? onDone : undefined}>
      <div className="stack" style={{ gap: 6 }}>
        <span className="eyebrow">Cuaderno compartido para dos</span>
        <h2>¿Quién está estudiando?</h2>
        <p className="muted">Los apuntes, preguntas e infografías son compartidos. El avance (cuestionarios, tarjetas, páginas leídas) se guarda por persona.</p>
      </div>
      <div className="duo">
        {(["a", "b"] as PersonId[]).map((p) => (
          <div key={p} className="panel stack" style={{ borderColor: me === p ? (p === "a" ? "var(--accent)" : "var(--rosa)") : undefined }}>
            <div className="row">
              <Avatar person={p} name={p === "a" ? a : b} lg />
              <label className="field" style={{ flex: 1, minWidth: 0 }}>
                <span>Nombre</span>
                <input id={`name-${p}`} className="input" value={p === "a" ? a : b} onChange={(e) => (p === "a" ? setA : setB)(e.target.value)} />
              </label>
            </div>
            <button className="btn primary" style={p === "b" ? { background: "var(--rosa)", borderColor: "var(--rosa)", color: "#fff" } : undefined} onClick={() => pick(p)}>
              Soy {(p === "a" ? a : b) || (p === "a" ? "Estudiante A" : "Estudiante B")}
            </button>
          </div>
        ))}
      </div>
      <p className="faint" style={{ fontSize: "0.8rem" }}>Este dispositivo recordará tu elección. Puedes cambiarla desde tu nombre, arriba a la derecha.</p>
    </Modal>
  );
}
