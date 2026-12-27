"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Message = { role: "user" | "assistant"; content: string };
type Task = { id: string; title: string; status: "planned" | "running" | "completed" | "approval"; steps: string[] };
type Approval = { id: string; action: string; detail: string; risk: string };
type ResearchSource = { title: string; url: string; snippet: string };
type ResearchState = { query: string; mode: string; sources: ResearchSource[]; note: string } | null;
type Capability = { mode: string; label: string };
type StatusMap = Record<string, Capability>;

const FREE_MESSAGE_LIMIT = 25;

const starters = [
  { icon: "⌕", title: "Research a topic", detail: "Find reliable information and summarize it" },
  { icon: "✧", title: "Plan my work", detail: "Turn a goal into clear next steps" },
  { icon: "▧", title: "Create something", detail: "Draft content, code, or a project outline" }
];

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [view, setView] = useState("workspace");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [plan, setPlan] = useState<"free" | "pro">("free");
  const [usage, setUsage] = useState(0);
  const [status, setStatus] = useState<StatusMap>({});
  const [research, setResearch] = useState<ResearchState>(null);
  const [researchBusy, setResearchBusy] = useState(false);

  // Auth state
  const [session, setSession] = useState<{ email: string | null } | null>(null);
  const [authMode, setAuthMode] = useState<"sign-in" | "sign-up">("sign-in");
  const [authOpen, setAuthOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  const supabase = useMemo(() => {
    try { return createClient(); } catch { return null; }
  }, []);

  useEffect(() => {
    fetch("/api/status").then(r => r.json()).then(setStatus).catch(() => {});
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      setSession(user ? { email: user.email ?? null } : null);
      if (user) void loadHistory(user.id);
    }).catch(() => {});
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      const user = s?.user;
      setSession(user ? { email: user.email ?? null } : null);
      if (user) void loadHistory(user.id);
      else { setMessages([]); setTasks([]); setApprovals([]); setUsage(0); }
    });
    return () => sub.subscription.unsubscribe();
  }, [supabase]);

  // Signed-in persistence: load conversations, tasks, approvals, usage from Supabase.
  async function loadHistory(userId: string) {
    if (!supabase) return;
    const [{ data: convo }, { data: taskRows }, { data: approvalRows }, { data: usageRows }] = await Promise.all([
      supabase.from("conversations").select("id, title, created_at").order("created_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("agent_tasks").select("id, title, status, plan").order("created_at", { ascending: false }).limit(50),
      supabase.from("action_approvals").select("id, action_type, action_payload, risk_summary").eq("status", "pending"),
      supabase.from("usage_ledger").select("units").gte("created_at", new Date(Date.now() - 30 * 864e5).toISOString())
    ]);
    if (convo) {
      const { data: msgs } = await supabase.from("messages").select("role, content").eq("conversation_id", convo.id).order("created_at");
      if (msgs) setMessages(msgs.map(m => ({ role: m.role as "user" | "assistant", content: m.content })));
    }
    if (taskRows) setTasks(taskRows.map(t => ({ id: t.id, title: t.title, status: mapTaskStatus(t.status), steps: Array.isArray(t.plan) ? (t.plan as string[]) : [] })));
    if (approvalRows) setApprovals(approvalRows.map(a => ({ id: a.id, action: a.action_type, detail: typeof a.action_payload === "object" && a.action_payload !== null && "detail" in a.action_payload ? String((a.action_payload as { detail: unknown }).detail) : a.risk_summary, risk: a.risk_summary })));
    if (usageRows) setUsage(usageRows.reduce((sum, r) => sum + (r.units || 0), 0));
  }

  function mapTaskStatus(db: string): Task["status"] {
    if (db === "completed") return "completed";
    if (db === "running") return "running";
    if (db === "waiting_approval") return "approval";
    return "planned";
  }

  // Persistence helpers: write to Supabase when signed in, silently skip when not.
  async function ensureConversation(userId: string): Promise<string | null> {
    if (!supabase) return null;
    const { data } = await supabase.from("conversations").select("id").order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (data) return data.id as string;
    const { data: created, error } = await supabase.from("conversations").insert({ title: "New conversation" }).select("id").maybeSingle();
    if (error) { console.error("conversation insert failed:", error.message); return null; }
    return created?.id ?? null;
  }

  async function persistMessage(conversationId: string | null, userId: string, role: "user" | "assistant", content: string) {
    if (!supabase || !conversationId) return;
    await supabase.from("messages").insert({ conversation_id: conversationId, role, content });
  }

  async function persistTask(userId: string, title: string): Promise<string | null> {
    if (!supabase) return null;
    const { data } = await supabase.from("agent_tasks").insert({ title, status: "running", plan: ["Understand request", "Plan response", "Prepare result"] }).select("id").maybeSingle();
    return data?.id ?? null;
  }

  async function updateTaskStatus(taskId: string | null, status: "queued" | "completed" | "failed") {
    if (!supabase || !taskId) return;
    await supabase.from("agent_tasks").update({ status, updated_at: new Date().toISOString() }).eq("id", taskId);
  }

  async function persistUsage(userId: string | null | undefined) {
    if (!supabase || !userId) return;
    await supabase.from("usage_ledger").insert({ feature: "chat", units: 1 });
  }

  const remaining = useMemo(() => Math.max(0, FREE_MESSAGE_LIMIT - usage), [usage]);
  const aiStatus = status.ai?.mode === "live" ? "Live AI" : "Simulated responses";
  const aiLabel = status.ai?.label || "checking AI engine…";

  // The preview proxy can return an HTML error page on timeouts; never assume JSON.
  async function fetchJson(url: string, init?: RequestInit): Promise<{ response: Response; data: (Record<string, unknown> & { error?: string }) | null }> {
    const response = await fetch(url, init);
    const text = await response.text();
    try {
      return { response, data: text ? JSON.parse(text) : null };
    } catch {
      return { response, data: null };
    }
  }

  async function sendMessage(value = prompt) {
    const clean = value.trim();
    if (!clean || busy) return;
    if (plan === "free" && usage >= FREE_MESSAGE_LIMIT) {
      setNotice("You've reached the demo free-plan allowance. Connect billing and usage enforcement before launching paid plans.");
      setView("plans");
      return;
    }
    setPrompt("");
    setNotice("");
    const next = [...messages, { role: "user" as const, content: clean }];
    setMessages(next);
    setBusy(true);

    const userId = session ? (supabase ? (await supabase.auth.getUser()).data.user?.id : null) : null;
    const conversationId = userId ? await ensureConversation(userId) : null;
    const localTask: Task = {
      id: crypto.randomUUID(),
      title: clean.length > 52 ? clean.slice(0, 49) + "..." : clean,
      status: "running",
      steps: ["Understand request", "Plan response", "Prepare result"]
    };
    setTasks(current => [localTask, ...current]);
    const dbTaskId = userId ? await persistTask(userId, localTask.title) : null;
    await persistMessage(conversationId, userId || "", "user", clean);

    try {
      const { response, data } = await fetchJson("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean, history: messages.slice(-8) })
      });
      if (!response.ok || !data || typeof data.reply !== "string") {
        throw new Error(data?.error || "NYVIE's AI engine is busy right now. Please try again in a few moments.");
      }
      const reply: string = data.reply;
      setMessages(prev => [...prev, { role: "assistant", content: reply }]);
      setTasks(current => current.map(t => t.id === localTask.id ? { ...t, status: "completed" } : t));
      await updateTaskStatus(dbTaskId, "completed");
      await persistMessage(conversationId, userId || "", "assistant", reply);
      setUsage(n => n + 1);
      await persistUsage(userId);
      if (data.demo) setNotice("Demo mode: add a free-tier AI provider key in the server environment to enable live AI responses.");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Please try again.";
      setMessages([...next, { role: "assistant", content: message }]);
      setTasks(current => current.map(t => t.id === localTask.id ? { ...t, status: "planned" } : t));
      await updateTaskStatus(dbTaskId, "failed");
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendMessage();
  }

  async function runResearch() {
    const q = prompt.trim();
    if (!q || researchBusy) return;
    setResearchBusy(true);
    setResearch(null);
    try {
      const { response, data } = await fetchJson("/api/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: q })
      });
      if (!response.ok || !data) throw new Error(data?.error || "Research failed.");
      setResearch(data as unknown as NonNullable<ResearchState>);
    } catch (error) {
      setResearch({ query: q, mode: "unavailable", sources: [], note: error instanceof Error ? error.message : "Research failed." });
    } finally {
      setResearchBusy(false);
    }
  }

  function createSampleApproval() {
    setApprovals([{ id: crypto.randomUUID(), action: "Send an email", detail: "A sample approval request. No email will be sent by this demo.", risk: "External communication" }, ...approvals]);
    setView("approvals");
  }

  function resolveApproval(id: string, decision: "approved" | "rejected") {
    setApprovals(items => items.filter(item => item.id !== id));
    if (supabase && session) {
      void supabase.from("action_approvals").update({ status: decision === "approved" ? "approved" : "rejected", decided_at: new Date().toISOString() }).eq("id", id);
    }
    setNotice(decision === "approved"
      ? "Demo approval recorded. No external action was executed."
      : "Approval rejected. No external action was executed.");
  }

  async function handleAuth(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!supabase || authBusy) return;
    setAuthBusy(true);
    setAuthError("");
    try {
      const { response, data } = await fetchJson("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, action: authMode })
      });
      if (!response.ok || !data) throw new Error(data?.error || "Authentication failed.");
      setAuthOpen(false);
      setEmail("");
      setPassword("");
      setNotice(authMode === "sign-up" ? "Account created — you're signed in." : "Signed in.");
      const { data: s } = await supabase.auth.getSession();
      if (s.session?.user) {
        setSession({ email: s.session.user.email ?? null });
        void loadHistory(s.session.user.id);
      }
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    await fetch("/api/auth/signout", { method: "POST" });
    setSession(null);
    setNotice("Signed out. Conversation history stays saved to your account.");
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <a className="brand" href="#"><span className="brand-mark">N</span><span>NYVIE<span className="brand-ai"> AI</span></span></a>
        <button className={`nav-item ${view === "workspace" ? "active" : ""}`} onClick={() => setView("workspace")}><span>◫</span> Workspace</button>
        <button className={`nav-item ${view === "tasks" ? "active" : ""}`} onClick={() => setView("tasks")}><span>◷</span> Task history <span className="nav-count">{tasks.length}</span></button>
        <button className={`nav-item ${view === "approvals" ? "active" : ""}`} onClick={() => setView("approvals")}><span>✓</span> Approvals <span className="nav-count">{approvals.length}</span></button>
        <button className={`nav-item ${view === "plans" ? "active" : ""}`} onClick={() => setView("plans")}><span>✦</span> Plans & usage</button>
        <div className="side-bottom">
          <div className="upgrade-card"><div className="sparkle">✦</div><strong>Make more room to do</strong><p>Upgrade when you need more AI capacity and advanced agent tools.</p><button className="upgrade-link" onClick={() => setView("plans")}>Explore plans ↗</button></div>
          {session ? (
            <button className="profile" onClick={() => handleSignOut()}><span className="avatar">{(session.email || "U")[0].toUpperCase()}</span><span><b>{session.email}</b><small>Sign out</small></span><span className="dots">···</span></button>
          ) : (
            <button className="profile" onClick={() => setAuthOpen(true)}><span className="avatar">G</span><span><b>Guest workspace</b><small>Sign in to save history</small></span><span className="dots">···</span></button>
          )}
        </div>
      </aside>

      <section className="main">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark">N</span> NYVIE AI</div>
          <div className="breadcrumb">Workspace <span>/</span> <b>{view === "workspace" ? "New session" : view === "tasks" ? "Task history" : view === "approvals" ? "Approval center" : "Plans & usage"}</b></div>
          <div className="top-actions"><span className="status-dot"></span><span className="status-text">{aiStatus}</span><button className="share-button" onClick={() => setNotice("Supabase accounts are ready — use the profile button in the sidebar to sign in or create a free account.")}>Sign in</button></div>
        </header>

        {view === "workspace" && <div className="content">
          <div className="hero">
            <div className="eyebrow"><span className="eyebrow-line"></span> YOUR PERSONAL AI WORKSPACE</div>
            <h1>Make room for<br/><span>what matters.</span></h1>
            <p className="hero-copy">Meet NYVIE — an AI agent that helps you think, research, plan, and get things moving.</p>
            <div className="capability-row">
              <span className="cap-badge live">● {aiLabel}</span>
              <span className="cap-badge live">● Web research: Wikipedia (keyless)</span>
              <span className="cap-badge sim">○ Approvals: simulated</span>
            </div>
          </div>
          {messages.length === 0 ? (
            <div className="starter-grid">
              {starters.map(s => <button className="starter" key={s.title} onClick={() => void sendMessage(s.title)}><span className="starter-icon">{s.icon}</span><span><b>{s.title}</b><small>{s.detail}</small></span><span className="starter-arrow">↗</span></button>)}
            </div>
          ) : (
            <div className="conversation">
              {messages.map((m, i) => <div className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role === "user" ? (session?.email?.[0]?.toUpperCase() || "G") : "N"}</div><div><div className="message-label">{m.role === "user" ? "YOU" : "NYVIE"}</div><p>{m.content}</p></div></div>)}
              {busy && <div className="message assistant"><div className="message-avatar">N</div><div><div className="message-label">NYVIE</div><p className="typing"><i></i><i></i><i></i> Thinking</p></div></div>}
            </div>
          )}
          {researchBusy && <div className="notice">Running keyless Wikipedia research…</div>}
          {research && (
            <div className="research-panel">
              <div className="research-head"><b>Research: {research.query}</b><button onClick={() => setResearch(null)}>×</button></div>
              <p className="research-note">{research.note}</p>
              {research.sources.map(s => (
                <a key={s.url} className="research-source" href={s.url} target="_blank" rel="noreferrer">
                  <b>{s.title}</b><p>{s.snippet}</p><span>{s.url}</span>
                </a>
              ))}
              {research.sources.length === 0 && <p className="research-note">No sources returned.</p>}
            </div>
          )}
          {notice && <div className="notice"><span>ⓘ</span>{notice}<button onClick={() => setNotice("")}>×</button></div>}
          <div className="composer-wrap">
            <form className="composer" onSubmit={submit}>
              <textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(); } }} placeholder="Ask NYVIE to research, plan, or create something..." rows={2}/>
              <div className="composer-bottom"><div className="composer-tools"><button type="button" title="Look up on Wikipedia" onClick={() => void runResearch()}>⌕</button><span className="model-chip"><span className="model-dot"></span> {aiStatus}</span></div><button className="send-button" type="submit" disabled={!prompt.trim() || busy}>{busy ? "…" : "↑"}</button></div>
            </form>
            <div className="composer-foot"><span>{plan === "free" ? `${remaining} free demo messages remaining` : "Pro preview · billing not connected"}</span><span className="approval-note"><span>◈</span> Important actions require your approval</span></div>
          </div>
        </div>}

        {view === "tasks" && <div className="page-content"><div className="page-heading"><div className="eyebrow">YOUR ACTIVITY</div><h1>Task history</h1><p>{session ? "Saved to your Supabase account — reload safe." : "Session only. Sign in to keep history across reloads."}</p></div>{tasks.length === 0 ? <div className="empty-state"><span>◷</span><b>No tasks yet</b><p>Start a conversation and your task activity will appear here.</p><button onClick={() => setView("workspace")}>Start a task</button></div> : <div className="list-panel">{tasks.map(t => <div className="task-row" key={t.id}><span className="task-icon">✧</span><div className="task-main"><b>{t.title}</b><small>{t.steps.join(" · ")}</small></div><span className={`task-status ${t.status}`}>{t.status}</span></div>)}</div>}</div>}

        {view === "approvals" && <div className="page-content"><div className="page-heading"><div className="eyebrow">YOU'RE IN CONTROL</div><h1>Approval center</h1><p>Review consequential actions before an agent can carry them out.</p></div><div className="safety-banner"><span>◈</span><div><b>Simulated in this version</b><p>Sending, publishing, purchasing, deleting, and account changes must be approved. This preview records decisions only; it does not execute external actions.</p></div></div>{approvals.length === 0 ? <div className="empty-state"><span>✓</span><b>All clear</b><p>No actions are waiting for your approval.</p><button onClick={createSampleApproval}>Preview an approval request</button></div> : <div className="list-panel">{approvals.map(a => <div className="approval-row" key={a.id}><div className="approval-title"><b>{a.action}</b><span className="risk-pill">{a.risk}</span></div><p>{a.detail}</p><div className="approval-buttons"><button className="reject" onClick={() => resolveApproval(a.id, "rejected")}>Reject</button><button className="approve" onClick={() => resolveApproval(a.id, "approved")}>Approve preview</button></div></div>)}</div>}</div>}

        {view === "plans" && <div className="page-content"><div className="page-heading"><div className="eyebrow">SIMPLE, FLEXIBLE ACCESS</div><h1>Plans that grow with you.</h1><p>Start free. Upgrade when you need more capacity.</p></div><div className="plan-grid"><div className="plan-card"><span className="plan-label">GET STARTED</span><h2>Free</h2><div className="price">$0 <small>/ forever</small></div><p>Explore the NYVIE workspace and core assistant.</p><ul><li>25 demo messages per usage period</li><li>Basic assistant workspace</li><li>Session task history</li><li>Approval center preview</li></ul><button className="plan-button secondary" onClick={() => {setPlan("free");setNotice("Free preview selected.");}}>Current preview</button></div><div className="plan-card featured"><span className="plan-label">FOR POWER USERS</span><h2>Pro</h2><div className="price">Coming soon</div><p>More capacity and advanced agent capabilities.</p><ul><li>Higher AI usage limits</li><li>Advanced research and browser tools</li><li>Persistent memory and file workflows</li><li>More integrations and scheduled tasks</li></ul><button className="plan-button" onClick={() => setNotice("Pro billing is not connected yet. No payment can be taken in this preview.")}>Join the waitlist</button></div></div><p className="billing-note">Prices and limits are placeholders for product planning. Billing, subscription enforcement, and regional taxes are not connected.</p></div>}

        <footer className="footer"><span>NYVIE AI <span className="footer-muted">· v0.2 preview</span></span><span>Built for people, everywhere <span className="footer-star">✦</span></span></footer>
      </section>

      {authOpen && (
        <div className="auth-overlay" onClick={() => setAuthOpen(false)}>
          <div className="auth-modal" onClick={e => e.stopPropagation()}>
            <div className="auth-head">
              <b>{authMode === "sign-in" ? "Sign in" : "Create a free account"}</b>
              <button onClick={() => setAuthOpen(false)}>×</button>
            </div>
            <p className="auth-sub">Accounts are powered by the built-in Supabase backend. Free — no payment involved.</p>
            <form onSubmit={handleAuth} className="auth-form">
              <input type="email" required placeholder="Email" value={email} onChange={e => setEmail(e.target.value)} />
              <input type="password" required minLength={8} placeholder="Password (min 8 characters)" value={password} onChange={e => setPassword(e.target.value)} />
              {authError && <p className="auth-error">{authError}</p>}
              <button type="submit" disabled={authBusy || !email.trim() || password.length < 8}>{authBusy ? "Working…" : authMode === "sign-in" ? "Sign in" : "Create account"}</button>
            </form>
            <button className="auth-switch" onClick={() => { setAuthMode(m => m === "sign-in" ? "sign-up" : "sign-in"); setAuthError(""); }}>
              {authMode === "sign-in" ? "New here? Create a free account" : "Already have an account? Sign in"}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
