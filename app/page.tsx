"use client";

import { FormEvent, useMemo, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };
type Task = { id: string; title: string; status: "planned" | "running" | "completed" | "approval"; steps: string[] };
type Approval = { id: string; action: string; detail: string; risk: string };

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

  const remaining = useMemo(() => Math.max(0, 25 - usage), [usage]);

  async function sendMessage(value = prompt) {
    const clean = value.trim();
    if (!clean || busy) return;
    if (plan === "free" && usage >= 25) {
      setNotice("You've reached the demo free-plan allowance. Connect billing and usage enforcement before launching paid plans.");
      setView("plans");
      return;
    }
    setPrompt("");
    setNotice("");
    const next = [...messages, { role: "user" as const, content: clean }];
    setMessages(next);
    setBusy(true);
    const task: Task = {
      id: crypto.randomUUID(),
      title: clean.length > 52 ? clean.slice(0, 49) + "..." : clean,
      status: "running",
      steps: ["Understand request", "Plan response", "Prepare result"]
    };
    setTasks(current => [task, ...current]);
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: clean, history: messages.slice(-8) })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Something went wrong.");
      setMessages([...next, { role: "assistant", content: data.reply }]);
      setTasks(current => current.map(t => t.id === task.id ? { ...t, status: "completed" } : t));
      setUsage(n => n + 1);
      if (data.demo) setNotice("Demo mode: add server-side AI credentials to enable live AI responses.");
    } catch (error) {
      setMessages([...next, { role: "assistant", content: error instanceof Error ? error.message : "Please try again." }]);
      setTasks(current => current.map(t => t.id === task.id ? { ...t, status: "planned" } : t));
    } finally {
      setBusy(false);
    }
  }

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void sendMessage();
  }

  function createSampleApproval() {
    setApprovals([{ id: crypto.randomUUID(), action: "Send an email", detail: "A sample approval request. No email will be sent by this demo.", risk: "External communication" }, ...approvals]);
    setView("approvals");
  }

  function resolveApproval(id: string, decision: "approved" | "rejected") {
    setApprovals(items => items.filter(item => item.id !== id));
    setNotice(decision === "approved"
      ? "Demo approval recorded. No external action was executed."
      : "Approval rejected. No external action was executed.");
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
          <button className="profile"><span className="avatar">G</span><span><b>Guest workspace</b><small>Authentication not connected</small></span><span className="dots">···</span></button>
        </div>
      </aside>

      <section className="main">
        <header className="topbar">
          <div className="mobile-brand"><span className="brand-mark">N</span> NYVIE AI</div>
          <div className="breadcrumb">Workspace <span>/</span> <b>{view === "workspace" ? "New session" : view === "tasks" ? "Task history" : view === "approvals" ? "Approval center" : "Plans & usage"}</b></div>
          <div className="top-actions"><span className="status-dot"></span><span className="status-text">System ready</span><button className="share-button" onClick={() => setNotice("Sign-in is the next integration step. Configure Supabase to enable accounts.")}>Sign in</button></div>
        </header>

        {view === "workspace" && <div className="content">
          <div className="hero">
            <div className="eyebrow"><span className="eyebrow-line"></span> YOUR PERSONAL AI WORKSPACE</div>
            <h1>Make room for<br/><span>what matters.</span></h1>
            <p className="hero-copy">Meet NYVIE — an AI agent that helps you think, research, plan, and get things moving.</p>
          </div>
          {messages.length === 0 ? (
            <div className="starter-grid">
              {starters.map(s => <button className="starter" key={s.title} onClick={() => void sendMessage(s.title)}><span className="starter-icon">{s.icon}</span><span><b>{s.title}</b><small>{s.detail}</small></span><span className="starter-arrow">↗</span></button>)}
            </div>
          ) : (
            <div className="conversation">
              {messages.map((m, i) => <div className={`message ${m.role}`} key={i}><div className="message-avatar">{m.role === "user" ? "G" : "N"}</div><div><div className="message-label">{m.role === "user" ? "YOU" : "NYVIE"}</div><p>{m.content}</p></div></div>)}
              {busy && <div className="message assistant"><div className="message-avatar">N</div><div><div className="message-label">NYVIE</div><p className="typing"><i></i><i></i><i></i> Thinking</p></div></div>}
            </div>
          )}
          {notice && <div className="notice"><span>ⓘ</span>{notice}<button onClick={() => setNotice("")}>×</button></div>}
          <div className="composer-wrap">
            <form className="composer" onSubmit={submit}>
              <textarea value={prompt} onChange={e => setPrompt(e.target.value)} onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void sendMessage(); } }} placeholder="Ask NYVIE to research, plan, or create something..." rows={2}/>
              <div className="composer-bottom"><div className="composer-tools"><button type="button" title="Attachments coming soon" onClick={() => setNotice("File uploads are planned for the next milestone.")}>＋</button><span className="model-chip"><span className="model-dot"></span> NYVIE assistant</span></div><button className="send-button" type="submit" disabled={!prompt.trim() || busy}>{busy ? "…" : "↑"}</button></div>
            </form>
            <div className="composer-foot"><span>{plan === "free" ? `${remaining} free demo messages remaining` : "Pro preview · billing not connected"}</span><span className="approval-note"><span>◈</span> Important actions require your approval</span></div>
          </div>
        </div>}

        {view === "tasks" && <div className="page-content"><div className="page-heading"><div className="eyebrow">YOUR ACTIVITY</div><h1>Task history</h1><p>See what NYVIE has worked on in this session.</p></div>{tasks.length === 0 ? <div className="empty-state"><span>◷</span><b>No tasks yet</b><p>Start a conversation and your task activity will appear here.</p><button onClick={() => setView("workspace")}>Start a task</button></div> : <div className="list-panel">{tasks.map(t => <div className="task-row" key={t.id}><span className="task-icon">✧</span><div className="task-main"><b>{t.title}</b><small>{t.steps.join(" · ")}</small></div><span className={`task-status ${t.status}`}>{t.status}</span></div>)}</div>}</div>}

        {view === "approvals" && <div className="page-content"><div className="page-heading"><div className="eyebrow">YOU'RE IN CONTROL</div><h1>Approval center</h1><p>Review consequential actions before an agent can carry them out.</p></div><div className="safety-banner"><span>◈</span><div><b>Approval-first autonomy</b><p>Sending, publishing, purchasing, deleting, and account changes must be approved. This preview records decisions only; it does not execute external actions.</p></div></div>{approvals.length === 0 ? <div className="empty-state"><span>✓</span><b>All clear</b><p>No actions are waiting for your approval.</p><button onClick={createSampleApproval}>Preview an approval request</button></div> : <div className="list-panel">{approvals.map(a => <div className="approval-row" key={a.id}><div className="approval-title"><b>{a.action}</b><span className="risk-pill">{a.risk}</span></div><p>{a.detail}</p><div className="approval-buttons"><button className="reject" onClick={() => resolveApproval(a.id, "rejected")}>Reject</button><button className="approve" onClick={() => resolveApproval(a.id, "approved")}>Approve preview</button></div></div>)}</div>}</div>}

        {view === "plans" && <div className="page-content"><div className="page-heading"><div className="eyebrow">SIMPLE, FLEXIBLE ACCESS</div><h1>Plans that grow with you.</h1><p>Start free. Upgrade when you need more capacity.</p></div><div className="plan-grid"><div className="plan-card"><span className="plan-label">GET STARTED</span><h2>Free</h2><div className="price">$0 <small>/ forever</small></div><p>Explore the NYVIE workspace and core assistant.</p><ul><li>25 demo messages per usage period</li><li>Basic assistant workspace</li><li>Session task history</li><li>Approval center preview</li></ul><button className="plan-button secondary" onClick={() => {setPlan("free");setNotice("Free preview selected.");}}>Current preview</button></div><div className="plan-card featured"><span className="plan-label">FOR POWER USERS</span><h2>Pro</h2><div className="price">Coming soon</div><p>More capacity and advanced agent capabilities.</p><ul><li>Higher AI usage limits</li><li>Advanced research and browser tools</li><li>Persistent memory and file workflows</li><li>More integrations and scheduled tasks</li></ul><button className="plan-button" onClick={() => setNotice("Pro billing is not connected yet. No payment can be taken in this preview.")}>Join the waitlist</button></div></div><p className="billing-note">Prices and limits are placeholders for product planning. Billing, subscription enforcement, and regional taxes are not connected.</p></div>}

        <footer className="footer"><span>NYVIE AI <span className="footer-muted">· v0.2 preview</span></span><span>Built for people, everywhere <span className="footer-star">✦</span></span></footer>
      </section>
    </main>
  );
}
