import { createContext, useContext, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { usePortal } from "../../auth/store";
import { ROLES, TY, typesFor, metaTxt, roleInfo, rolesOf, hasRole, initials } from "../../roles";
import { api, fileUrl } from "../../api";
import { FilePick } from "../../FilePick";
import { toast } from "../../toast";
import { confirmBox } from "../../confirm";
import Modal from "../../Modal";
import PwInput from "../../PwInput";
import DevDay from "./DevDay";
import TodayPlan from "./TodayPlan";
import { ArrowLeft, Plus, X, AlertTriangle, Send, Clock, ListChecks, CalendarClock, Briefcase, Mail, Phone, CalendarDays, LogIn, KeyRound, UserRound, ShieldCheck, Building2, CalendarCheck, Gauge, Pencil, StickyNote } from "lucide-react";
import { DayPanel, TypeTiles, TodaySheet, Tips } from "./LogParts";
import { TY_IC } from "./workIcons";
import { today, T, fd, fdw, h1, pct, weekStart, monthStart, greet, parse, iso, DOW, ampm } from "../../util";

/* ───────── shared bits ───────── */

export function EntryLi({ e, onDelete, onEdit }) {
  return (
    <div className="li">
      <div className="x">
        <span className="tag">{TY[e.type]?.l || (e.type === "adsreport" ? "Daily ads report" : e.type)}</span><b>{e.title}</b>
        <span className="sub">{[e.refName, metaTxt(e)].filter(Boolean).join(" · ")}</span>
        {e.url && <a className="url" href={e.url} target="_blank" rel="noopener noreferrer">{e.url.replace(/^https?:\/\//, "")}</a>}
        {e.meta?.links?.length > 1 && <span className="lw-files">{e.meta.links.map(x => <a key={x.url} className="lw-file" href={x.url} target="_blank" rel="noopener noreferrer">{x.l} link</a>)}</span>}
        {e.meta?.files?.length > 0 && <span className="lw-files">{e.meta.files.map(f => <a key={f.url} className="lw-file" href={fileUrl(f.url)} target="_blank" rel="noopener noreferrer">{f.name}</a>)}</span>}
      </div>
      <span className="sub" style={{ whiteSpace: "nowrap" }}>{h1(e.hrs)} h</span>
      {onEdit && <button type="button" className="btn sm" onClick={() => onEdit(e)}>Edit</button>}
      {onDelete && <button type="button" className="btn sm" onClick={() => onDelete(e._id)}>Delete</button>}
    </div>
  );
}

// Fix a logged entry: what was done, the link, the keyword, the hours and the day
function EditEntry({ e, onClose }) {
  const P = usePortal();
  const [f, setF] = useState({ count: String(e.meta?.count || 1), type: e.type, title: e.title || "", url: e.url || "", kw: e.meta?.kw || "", hrs: String(e.hrs ?? ""), date: e.date });
  // the kinds of work this person can log (bugs, meetings and ads reports have their own screens)
  const kinds = typesFor(rolesOf(P.session.user)).filter(([k]) => !["bug", "meeting", "adsreport"].includes(k));
  if (!kinds.some(([k]) => k === e.type)) kinds.unshift([e.type, TY[e.type] || { l: e.type }]);
  const [busy, setBusy] = useState(false);
  const hasKw = e.meta?.kw !== undefined || ["blog", "blogcontent", "blogpub", "landing", "backlink", "gmb"].includes(f.type);
  const set = (k) => (ev) => setF(s => ({ ...s, [k]: ev.target.value }));
  const save = async (ev) => {
    ev.preventDefault();
    if (!f.title.trim() && !f.url.trim()) { toast("Add a title or link"); return; }
    setBusy(true);
    const body = { ...(f.type === "backlink" ? { count: Math.max(1, parseInt(f.count, 10) || 1) } : {}), type: f.type, title: f.title, url: f.url, hrs: Number(f.hrs) || 0, date: f.date, ...(hasKw ? { kw: f.kw } : {}) };
    const r = await P.editEntry(e._id, body);
    setBusy(false);
    if (r) onClose();
  };
  return (
    <Modal title="Edit work entry" onClose={onClose}>
      <form onSubmit={save}>
        <div className="f"><label htmlFor="ee0">Kind of work</label>
          <select id="ee0" value={f.type} onChange={set("type")}>
            {kinds.map(([k, t]) => <option key={k} value={k}>{t.l || k}</option>)}
          </select>
        </div>
        <div className="f"><label htmlFor="ee1">What you did</label><textarea id="ee1" rows={2} value={f.title} onChange={set("title")} autoFocus /></div>
        <div className="f"><label htmlFor="ee2">Link</label><input id="ee2" type="url" value={f.url} onChange={set("url")} placeholder="https://" /></div>
        {hasKw && <div className="f"><label htmlFor="ee3">Keyword</label><input id="ee3" type="text" value={f.kw} onChange={set("kw")} /></div>}
        {f.type === "backlink" && <div className="f"><label htmlFor="ee6">How many backlinks in this link (a Google Sheet with 5 backlinks = 5)</label><input id="ee6" type="number" min="1" max="200" value={f.count} onChange={set("count")} /></div>}
        <div className="g2">
          <div className="f"><label htmlFor="ee4">Hours</label><input id="ee4" type="number" min="0" max="24" step="0.1" value={f.hrs} onChange={set("hrs")} /></div>
          <div className="f"><label htmlFor="ee5">Day</label><input id="ee5" type="date" max={today()} value={f.date} onChange={set("date")} required /></div>
        </div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 6 }}>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="submit" className="btn p" disabled={busy}>{busy ? "Saving…" : "Save changes"}</button>
        </div>
      </form>
    </Modal>
  );
}

// The task's project, as a link to its project page when it is one of mine
export function TaskRef({ t, empty }) {
  const P = usePortal();
  if (!t.refName) return empty;
  const mine = t.refId && P.assigned.projects.some(p => p.id === String(t.refId)) && roleInfo(P.session.user).picks.has("projects");
  return mine ? <Link to={`/projects/${t.refId}`}>{t.refName}</Link> : t.refName;
}

// how urgent a task is (set by the admin)
export function PriPill({ t }) {
  const p = t.priority || "Medium";
  if (t.status === "done") return null;
  return <span className={`pill ${p === "High" ? "p-red" : p === "Low" ? "p-gr" : "p-amb"}`} title="Priority">{p}</span>;
}

function TaskLi({ t, onStatus }) {
  const late = t.status !== "done" && t.due < today();
  return (
    <div className="li">
      <div className="x"><b style={t.status === "done" ? { color: "var(--mut)" } : undefined}>{t.title}</b>
        <span className="sub"><TaskRef t={t} empty="No client or project" /> · {t.from === "me" ? "my task" : `from ${t.from}`} · due {t.due === today() ? "today" : fd(t.due)}</span></div>
      {t.status === "done" ? <span className="pill p-ok">Done</span> : (
        <>
          <PriPill t={t} />
          {late && <span className="pill p-red">Overdue</span>}
          {t.status === "doing" && <span className="pill p-blue">Doing</span>}
          {t.status === "todo" && <button type="button" className="btn sm" onClick={() => onStatus(t._id, "doing")}>Start</button>}
          <button type="button" className="btn sm p" onClick={() => onStatus(t._id, "done")}>Done</button>
        </>
      )}
    </div>
  );
}

const hoursOn = (entries, d) => entries.filter(e => e.date === d).reduce((a, e) => a + (e.hrs || 0), 0);

// Submitted, open (today), leave or holiday from the CRM, worked but not submitted, or nothing at all
const OFF_L = { leave: "On leave", holiday: "Holiday", absent: "Absent", "half-day": "Half day" };
function WeekStrip({ entries, days, off = [] }) {
  const ws = weekStart();
  return (
    <div className="week">
      {Array.from({ length: 6 }, (_, i) => {
        const x = parse(ws); x.setDate(x.getDate() + i);
        const d = iso(x), h = hoursOn(entries, d), sub = days.some(s => s.date === d), fut = d > today();
        const o = off.find(z => z.date === d)?.status;
        const [txt, col, tip] = sub ? ["Submitted", "var(--ok)"] : fut ? ["", "var(--mut)"] : d === today() ? ["Open", "var(--amb)"]
          : o && (o !== "half-day" || !h) ? [OFF_L[o] || o, "var(--mut)", "Marked in the attendance"]
          : h ? ["Not submitted", "var(--amb)", "Work was logged but the day was not submitted"]
          : ["No work logged", "var(--red)", "Nothing logged and the day was not submitted"];
        return (
          <div key={d} className={d === today() ? "td" : ""} title={tip || ""}>
            <div className="sub">{DOW[x.getDay()]}</div>
            <div className="pos">{fut ? "-" : `${h1(h)}h`}</div>
            <div style={{ fontSize: 10.5, color: col }}>{txt}</div>
          </div>
        );
      })}
    </div>
  );
}

/* ───────── My day ───────── */
// Developers get their own dashboard (projects, fixes, meetings, calendar)
const DEV_ROLES = ["full", "web", "back", "app", "other"];
export function MyDay() {
  const { session } = usePortal();
  return hasRole(session.user, DEV_ROLES) ? <DevDay /> : <StdDay />;
}

function StdDay() {
  const P = usePortal();
  const u = P.session.user, R = roleInfo(u);
  const L = P.entries.filter(e => e.date === today());
  const h = hoursOn(P.entries, today());
  const rec = P.days.find(d => d.date === today());
  const last = [...P.days].sort((a, b) => b.date.localeCompare(a.date))[0];
  const due = P.tasks.filter(t => t.status !== "done" && t.due <= today());
  const bl = P.blockers.filter(b => !b.resolved);
  const mine = [...(R.picks.has("clients") ? P.assigned.clients : []), ...(R.picks.has("projects") || !R.picks.size ? P.assigned.projects : [])];
  const [modal, setModal] = useState(null);
  const nav = useNavigate();
  return (
    <>
      <div className="hero">
        <div className="hero-t">
          <h2 className="t">{greet()}, {u.name.split(" ")[0]}<span>.</span></h2>
          <p className="lead">{fdw(today())} · {R.l}{P.loading ? " · loading…" : ""}</p>
        </div>
        <div className="hero-a">
          <button type="button" className="btn w" onClick={() => setModal("block")}><AlertTriangle size={15} /> I'm blocked</button>
          {!rec && <button type="button" className="btn" onClick={() => setModal("submit")}><Send size={15} /> Submit my day</button>}
          <button type="button" className="btn p" onClick={() => nav("/log")}><Plus size={16} /> Log work</button>
        </div>
      </div>
      {rec && <div className="alert ok"><b>Day submitted at {ampm(rec.at)}.</b> {h1(h)} hours and {L.length} items sent to Harish. Today's entries are now locked.</div>}
      {bl.map(b => (
        <div key={b._id} className="alert am"><b>You flagged a blocker:</b> {b.text}{b.refName ? ` (${b.refName})` : ""}
          <button type="button" className="btn sm" style={{ marginLeft: "auto" }} onClick={() => P.resolveBlocker(b._id)}>It's sorted now</button></div>
      ))}
      <div className="kpis">
        <div className="kpi"><span className="ki k-blue"><Clock size={17} /></span><span className="l">Hours logged today</span><span className="v">{h1(h)} <small style={{ fontSize: 14, color: "var(--mut)", fontWeight: 400 }}>of 8</small></span>
          <div className={`bar7 ${h >= 7 ? "ok" : ""}`} style={{ marginTop: 8 }}><i style={{ width: `${pct(h, 8)}%` }} /></div></div>
        <div className="kpi"><span className="ki k-violet"><ListChecks size={17} /></span><span className="l">Items logged today</span><span className="v">{L.length}</span><span className="s">{L.length ? `Last: ${L[0].title.slice(0, 34)}` : "Nothing yet"}</span></div>
        <div className="kpi"><span className="ki k-amber"><CalendarClock size={17} /></span><span className="l">Tasks due today</span><span className="v" style={{ color: due.some(t => t.due < today()) ? "var(--red)" : "var(--navy)" }}>{due.length}</span>
          <span className="s">{due.filter(t => t.due < today()).length ? `${due.filter(t => t.due < today()).length} overdue` : "None overdue"}</span></div>
        <div className="kpi"><span className="ki k-green"><Briefcase size={17} /></span><span className="l">{R.pick === "clients" ? "My projects" : R.pick === "projects" ? "My projects" : "Projects"}</span><span className="v">{mine.length}</span><span className="s">Assigned in the CRM</span></div>
      </div>
      <div className="grid2">
        <div>
          <section className="card"><h3>{R.pick === "clients" ? "My projects" : R.pick === "projects" ? "My projects" : "Projects"} <Link className="btn sm r" to={`/${R.page[0]}`}>{R.page[1]}</Link></h3>
            {mine.length ? mine.slice(0, 8).map(x => (
              <div key={x.id} className="li"><span className="li-ic">{(x.name || "?")[0].toUpperCase()}</span><div className="x"><b>{x.name}</b><span className="sub">{x.site || x.stage || ""}</span></div></div>
            )) : <div className="empty">Nothing assigned to you yet. Your manager assigns {R.pick || "work"} in the CRM.</div>}
          </section>
          <section className="card"><h3>Logged today <small>{h1(h)} hours</small></h3>
            {L.length ? L.map(e => <EntryLi key={e._id} e={e} onDelete={rec ? null : P.removeEntry} />)
              : <div className="empty">Nothing logged yet today. Tap <b>+ Log work</b> after each piece of work.</div>}
          </section>
        </div>
        <div>
          <TodayPlan refs={mine} yesterday={last && last.date < today() ? last.plan : ""} />
          <section className="card"><h3>Tasks for today <Link className="btn sm r" to="/tasks">All tasks</Link></h3>
            {due.length ? due.map(t => <TaskLi key={t._id} t={t} onStatus={P.setTaskStatus} />) : <div className="empty">No tasks due today.</div>}</section>
          <section className="card"><h3>This week</h3><div className="pad"><WeekStrip entries={P.entries} days={P.days} off={P.off} /></div></section>
        </div>
      </div>
      {modal === "submit" && <SubmitDay h={h} n={L.length} due={due} onClose={() => setModal(null)} onSubmit={async (d) => { await P.submitDay(d); setModal(null); }} />}
      {modal === "block" && <Blocked refs={mine} onClose={() => setModal(null)} onSubmit={async (b) => { await P.addBlocker(b); setModal(null); }} />}
    </>
  );
}

export function SubmitDay({ h, n, due, onClose, onSubmit }) {
  const submit = (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); onSubmit({ note: [f.reason, f.note].filter(Boolean).join(". "), plan: f.plan || "" }); };
  return (
    <Modal title="Submit my day" onClose={onClose}>
      <p style={{ marginTop: 0 }}>{fdw(today())} · <b>{h1(h)} hours</b> · {n} items</p>
      {!n && <div className="alert am">You have not logged anything today.</div>}
      <form onSubmit={submit}>
        {h < 7 && (
          <div className="f"><label htmlFor="sr">Less than 7 hours. Reason</label>
            <select id="sr" name="reason" required><option value="">Choose</option><option>Half day leave</option><option>Client visit or meeting outside</option><option>Waiting on client or blocked</option><option>Will log more hours tomorrow</option><option>Other</option></select></div>
        )}
        {due.length > 0 && <p className="sub">{due.length} task{due.length > 1 ? "s" : ""} due today still open: {due.map(t => t.title).join("; ")}</p>}
        <div className="f"><label htmlFor="sn">Note for Harish (optional)</label><textarea id="sn" name="note" rows={2} /></div>
        <div className="f"><label htmlFor="sp">Plan for tomorrow (optional)</label><textarea id="sp" name="plan" rows={2} /></div>
        <button className="btn p lg">Submit</button> <span className="sub" style={{ display: "inline" }}>After submitting, today's entries are locked.</span>
      </form>
    </Modal>
  );
}

export function Blocked({ refs, onClose, onSubmit }) {
  const submit = (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); onSubmit({ refName: f.ref, text: f.text.trim() }); };
  return (
    <Modal title="I'm blocked" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="sub" style={{ marginTop: 0 }}>Harish sees this straight away on his dashboard.</p>
        <div className="f"><label htmlFor="br">Client or project</label>
          <select id="br" name="ref"><option value="">Internal / none</option>{refs.map(r => <option key={r.id} value={r.name}>{r.name}</option>)}</select></div>
        <div className="f"><label htmlFor="bt">What are you waiting for?</label><textarea id="bt" name="text" rows={3} required placeholder="Client has not shared the hosting login" /></div>
        <button className="btn w lg">Send to Harish</button>
      </form>
    </Modal>
  );
}

/* ───────── Log work ───────── */
const Pfx = createContext("");
function TitleInp({ n, label, required, placeholder, title: isTitle, type = "text", ...rest }) {
  const [rows, setRows] = useState([0]);
  const add = () => setRows(L => [...L, Math.max(...L) + 1]);
  return (
    <div className="f"><label htmlFor={`i-${n}`}>{label}{rows.length > 1 && <small className="sub" style={{ display: "inline", marginLeft: 6 }}>{rows.length} items</small>}</label>
      <div className="lw-titles">
        {rows.map((k, i) => (
          <div key={k} className="lw-trow">
            <input id={i ? undefined : `i-${n}`} name={n} type={type} required={required && i === 0} placeholder={i ? "Another one" : placeholder} aria-label={i ? `${label} ${i + 1}` : undefined} autoFocus={i > 0}
              onKeyDown={e => { if (e.key === "Enter" && e.currentTarget.value.trim()) { e.preventDefault(); add(); } }} {...rest} />
            {i === rows.length - 1
              ? <button type="button" className="lw-tadd" onClick={add} title="Add another" aria-label="Add another"><Plus size={17} /></button>
              : <button type="button" className="lw-tdel" onClick={() => setRows(L => L.filter(x => x !== k))} title="Remove" aria-label="Remove"><X size={15} /></button>}
          </div>
        ))}
      </div>
      {rows.length > 1 && isTitle && <span className="sub">Each line is saved as its own entry. The time below is shared between them.</span>}
    </div>
  );
}
function Inp({ name, label, type = "text", ...rest }) {
  const px = useContext(Pfx), n = px + name;   // px is set only inside "What you did"
  if (px && name === "title") return <TitleInp n={n} label={label} title {...rest} />;
  // other text and link boxes: a + adds another value (several campaigns, keywords, links…)
  if (px && (type === "text" || type === "url") && !name.startsWith("link_")) return <TitleInp n={n} label={label} type={type} {...rest} />;
  return (
    <div className="f"><label htmlFor={`i-${n}`}>{label}</label>
      {type === "password" ? <PwInput id={`i-${n}`} name={n} {...rest} /> : <input id={`i-${n}`} name={n} type={type} {...rest} />}</div>
  );
}
function MultiSel({ n, label, opts, defaultValue }) {
  const L = opts.map(o => (Array.isArray(o) ? o : [o, o]));
  const [on, setOn] = useState([defaultValue ?? L[0]?.[0]]);
  const flip = (v) => setOn(s => (s.includes(v) ? (s.length > 1 ? s.filter(x => x !== v) : s) : [...s, v]));
  return (
    <div className="f"><label>{label} <small className="sub" style={{ display: "inline" }}>pick one or more</small></label>
      <div className="lw-multi" role="group" aria-label={label}>
        {L.map(([v, l]) => (
          <button type="button" key={v} className={on.includes(v) ? "on" : ""} aria-pressed={on.includes(v)} onClick={() => flip(v)}>{l}</button>
        ))}
      </div>
      {on.map(v => <input key={v} type="hidden" name={n} value={v} />)}
    </div>
  );
}
function Sel({ name, label, opts, ...rest }) {
  const px = useContext(Pfx), n = px + name;
  if (px && !["assign", "sev"].includes(name)) return <MultiSel n={n} label={label} opts={opts} defaultValue={rest.defaultValue} />;
  return (
    <div className="f"><label htmlFor={`i-${n}`}>{label}</label>
      <select id={`i-${n}`} name={n} {...rest}>{opts.map(o => (Array.isArray(o) ? <option key={o[0]} value={o[0]}>{o[1]}</option> : <option key={o}>{o}</option>))}</select></div>
  );
}
function Area({ name, label, ...rest }) {
  const n = useContext(Pfx) + name;
  return <div className="f"><label htmlFor={`i-${n}`}>{label}</label><textarea id={`i-${n}`} name={n} {...rest} /></div>;
}

// GSC / GA4 / GTM setup: pick what was set up, with a link for each
const TRACK = [["gsc", "Google Search Console", "https://search.google.com/search-console?resource_id=…"], ["ga4", "Google Analytics 4", "https://analytics.google.com/analytics/web/#/p…"], ["gtm", "Google Tag Manager", "https://tagmanager.google.com/#/container/…"]];
function TrackingFields() {
  const px = useContext(Pfx);
  const [on, setOn] = useState(["gsc"]);
  const flip = (k) => setOn(L => (L.includes(k) ? L.filter(x => x !== k) : [...L, k]));
  return (
    <>
      <div className="f"><label>What did you set up?</label>
        <div className="lw-pick">
          {TRACK.map(([k, l]) => (
            <label key={k} className={`lw-chk${on.includes(k) ? " on" : ""}`}>
              <input type="checkbox" name={`${px}tools`} value={k} checked={on.includes(k)} onChange={() => flip(k)} />
              <b>{k.toUpperCase()}</b><small>{l}</small>
            </label>
          ))}
        </div></div>
      {TRACK.filter(([k]) => on.includes(k)).map(([k, l, ph]) => (
        <Inp key={k} name={`link_${k}`} label={`${l} link`} placeholder={ph} />
      ))}
      <Inp name="title" label="Details" required placeholder="GA4 property created, GTM installed on all pages, site verified in GSC" />
    </>
  );
}

// Social media posts: pick the platforms, then a link box for each one picked
const SOCIAL = ["Instagram", "Facebook", "LinkedIn", "YouTube", "X (Twitter)", "GMB"];
const sKey = (p) => p.replace(/[^a-z]/gi, "").toLowerCase();
function SocialFields() {
  const px = useContext(Pfx);
  const [on, setOn] = useState(["Instagram"]);
  const flip = (p) => setOn(L => (L.includes(p) ? (L.length > 1 ? L.filter(x => x !== p) : L) : [...L, p]));
  return (
    <>
      <Inp name="title" label="Posts scheduled" required placeholder="November festive posts" />
      <div className="g2"><Inp name="posts" label="Number of posts" type="number" min="1" defaultValue="1" /><div /></div>
      <div className="f"><label>Platform <small className="sub" style={{ display: "inline" }}>pick one or more, then add the link for each</small></label>
        <div className="lw-multi" role="group" aria-label="Platform">
          {SOCIAL.map(p => <button type="button" key={p} className={on.includes(p) ? "on" : ""} aria-pressed={on.includes(p)} onClick={() => flip(p)}>{p}</button>)}
        </div>
        {on.map(p => <input key={p} type="hidden" name={`${px}platform`} value={p} />)}
      </div>
      {SOCIAL.filter(p => on.includes(p)).map(p => (
        <Inp key={p} name={`slink_${sKey(p)}`} label={`${p} post link`} placeholder={p === "GMB" ? "g.page/..." : `${p} post link`} />
      ))}
      <Inp name="url" label="Planner or Drive link (optional)" />
    </>
  );
}

function Fields({ type, devs }) {
  const mod = <Inp name="mod" label="Module or screen" placeholder="Eg. Checkout, Home page" />;
  switch (type) {
    case "backlink": return (<>
      <Area name="urls" label="Backlink URLs, one per line" rows={5} required placeholder="https://medium.com/@nnc/destination-wedding-guide" />
      <div className="g3"><Inp name="kw" label="Keyword targeted" /><Sel name="btype" label="Type" opts={["Guest post", "Directory listing", "Business profile", "Article submission", "Social bookmark", "Image submission", "Press release"]} /><Inp name="da" label="Domain authority (DA)" type="number" min="0" max="100" placeholder="45" /></div>
      <div style={{ maxWidth: 460 }}>
        <Inp name="cnt" label="Pasted a Google Sheet or Excel link? How many backlinks are in it" type="number" min="1" max="200" placeholder="1" />
        <span className="sub">Eg. a sheet with 5 backlinks counts as 5. Leave empty for normal links.</span>
      </div>
    </>);
    case "blog": return (<><Inp name="title" label="Blog title" /><Inp name="url" label="Live blog link" type="url" placeholder="https://" /><span className="sub lw-one">Fill the title or the link. One is enough.</span><Inp name="kw" label="Keyword targeted" /></>);
    case "gmb": return (<><Inp name="title" label="Post headline" /><Inp name="url" label="Post link" placeholder="g.page/..." /><span className="sub lw-one">Fill the headline or the link. One is enough.</span><div className="g2"><Sel name="gtype" label="Post type" opts={["Update", "Offer", "Event", "Photo"]} /><Inp name="kw" label="Keyword" /></div></>);
    case "onpage": return (<><Inp name="title" label="What was changed" placeholder="Meta titles updated on 6 service pages" /><Inp name="url" label="Page link" /><span className="sub lw-one">Fill the change or the link. One is enough.</span></>);
    case "optimise": case "newad": return (<><Inp name="camp" label="Campaign" required /><Inp name="title" label={type === "newad" ? "What was added" : "What did you change"} required placeholder={type === "newad" ? "2 new responsive search ads in Implants ad group" : "Raised budget to ₹1,500, paused 3 low-CTR ads"} /></>);
    case "negative": return (<><Inp name="camp" label="Campaign" required /><Area name="terms" label="Negative keywords added" required placeholder="free, jobs, salary" /></>);
    case "feature": case "page": case "deploy": case "build": case "bugfix": return (<>
      {mod}<Inp name="title" label="What was done" required />
      <Inp name="url" label={{ feature: "Commit or pull request link", page: "Staging page link", deploy: "Staging or live link", build: "APK or TestFlight link", bugfix: "Commit link for the fix" }[type]} />
      {type === "build" && <Inp name="ver" label="Version" placeholder="1.2.0" />}
    </>);
    case "screen": case "revision": return (<>
      {mod}<Inp name="title" label={type === "screen" ? "Screens designed" : "What was revised"} required />
      <div className="g2"><Inp name="url" label="Figma link" /><Inp name="screens" label="Number of screens" type="number" min="1" defaultValue="1" /></div>
      <SendBox />
    </>);
    case "logo": return (<><Inp name="title" label="Logo for" required placeholder="Brand or business name" />
      <div className="g2"><Sel name="kind" label="Stage" opts={["First concepts", "Revision", "Final files"]} /><Inp name="qty" label="Concepts or versions" type="number" min="1" defaultValue="1" /></div>
      <Inp name="url" label="Drive or image link" /></>);
    case "vcard": return (<><Inp name="title" label="Visiting card for" required placeholder="Name and designation" />
      <div className="g2"><Sel name="kind" label="Sides" opts={["Front and back", "Front only"]} /><Inp name="qty" label="Designs or versions" type="number" min="1" defaultValue="1" /></div>
      <Inp name="url" label="Drive or image link" /></>);
    case "brochure": return (<><Inp name="title" label="Brochure" required placeholder="Company profile brochure" />
      <div className="g2"><Sel name="kind" label="Type" opts={["Print", "Digital (PDF)", "Tri-fold", "Bi-fold"]} /><Inp name="pages" label="Pages" type="number" min="1" defaultValue="1" /></div>
      <Inp name="url" label="Drive or PDF link" /></>);
    case "corpvideo": case "instavideo": case "motion": return (<><Inp name="title" label="Video" required placeholder={type === "corpvideo" ? "Company profile video" : type === "instavideo" ? "Diwali offer reel" : "Explainer video for the app"} />
      <div className="g2"><Sel name="kind" label={type === "motion" ? "Kind" : type === "instavideo" ? "Format" : "Kind"} opts={type === "corpvideo" ? ["Company profile", "Event", "Testimonial", "Product or service", "Office or team"] : type === "instavideo" ? ["Reel", "Story", "Feed ad", "Carousel video"] : ["Motion graphics", "Explainer video", "Logo animation", "Text animation"]} />
        <Inp name="len" label="Length (seconds)" type="number" min="1" placeholder="30" /></div>
      <Inp name="url" label="Drive or video link" /></>);
    case "poster": return (<><Inp name="title" label="What was designed" required placeholder="Diwali offer post" /><div className="g2"><Inp name="url" label="Image or Drive link" /><Sel name="platform" label="For" opts={["Instagram", "Facebook", "GMB", "LinkedIn", "Print"]} /></div></>);
    case "test": return (<>{mod}<Inp name="title" label="What was tested" required /><div className="g3"><Inp name="pass" label="Cases passed" type="number" min="0" required /><Inp name="fail" label="Cases failed" type="number" min="0" defaultValue="0" required /><Inp name="url" label="Test sheet link" /></div></>);
    case "bug": return (<>
      {mod}<Inp name="title" label="What is wrong" required placeholder="Checkout total wrong when coupon applied" />
      <div className="g2"><Sel name="sev" label="Severity" opts={["High", "Medium", "Low"]} defaultValue="Medium" />
        <Sel name="assign" label="Assign to" required opts={[["", devs.length ? "Choose a developer" : "No developers have an account yet"], ...devs.map(d => [d.id, `${d.name} · ${ROLES[d.role]?.l || ""}`])]} /></div>
      <Area name="steps" label="Steps to reproduce" rows={3} /><Inp name="url" label="Video or screenshot link (optional)" />
    </>);
    case "webcontent": return (<><Inp name="title" label="Pages or sections written" placeholder="Home, About and Services pages" />
      <Inp name="url" label="Document or page link" placeholder="Google Doc or website link" /><span className="sub lw-one">Fill the pages or the link. One is enough.</span>
      <div className="g2"><Inp name="pages" label="Pages" type="number" min="1" defaultValue="1" /><Inp name="kw" label="Main keyword" /></div></>);
    case "blogcontent": return (<><Inp name="title" label="Blog title" />
      <Inp name="url" label="Document link" placeholder="Google Doc link" /><span className="sub lw-one">Fill the title or the link. One is enough.</span>
      <Inp name="kw" label="Keyword targeted" /></>);
    case "landing": return (<><Inp name="title" label="Landing page" placeholder="Diwali offer page, Ads campaign" />
      <Inp name="url" label="Document or page link" /><span className="sub lw-one">Fill the page name or the link. One is enough.</span>
      <Inp name="kw" label="Main keyword or offer" /></>);
    case "campaign": return (<><div className="g2"><Inp name="camp" label="Campaign name" required /><Sel name="platform" label="Campaign type" opts={["Google Ads · Search", "Google Ads · Performance Max", "Google Ads · Display", "Google Ads · YouTube", "Google Ads · Demand Gen", "Google Ads · Shopping", "Google Ads · Call"]} /></div>
      <Inp name="title" label="What was set up" required placeholder="3 ad groups, 12 ads, call and sitelink extensions" />
      <div className="g2"><Inp name="amt" label="Daily budget (₹)" type="number" min="0" /><Inp name="kw" label="Main keywords or audience" /></div>
      <Inp name="url" label="Link (optional)" /></>);
    case "tracking": return <TrackingFields />;
    case "indexing": return (<><Inp name="title" label="Pages" required placeholder="Home, Services and 3 blog pages" />
      <div className="g2"><Sel name="kind" label="Status" opts={["Indexing requested", "Indexed", "Not indexed yet", "Removed from index"]} /><Inp name="pages" label="Number of pages" type="number" min="1" defaultValue="1" /></div>
      <Inp name="url" label="Page link" placeholder="https://example.com/services" /></>);
    case "kwresearch": return (<><Inp name="title" label="Research for" required placeholder="Dental implant pages / Diwali Google Ads campaign" />
      <div className="g2"><Inp name="kws" label="Keywords found" type="number" min="1" /><Inp name="kw" label="Main keyword" /></div>
      <Inp name="url" label="Keyword sheet link" placeholder="Google Sheet link" /></>);
    case "metaads": return (<><div className="g2"><Inp name="camp" label="Campaign name" required /><Sel name="platform" label="What was done" opts={["Meta · New campaign", "Meta · Ad or creative change", "Meta · Audience change", "Meta · Budget change", "Meta · Lead form", "Meta · Boosted post"]} /></div>
      <Inp name="title" label="Details" required placeholder="Lead campaign for Bangalore, 2 ad sets, 4 creatives" />
      <div className="g2"><Inp name="amt" label="Daily budget (₹)" type="number" min="0" /><Inp name="url" label="Ads Manager link (optional)" /></div></>);
    case "social": return <SocialFields />;
    case "position": return (<><Inp name="title" label="What was tracked" required placeholder="Weekly rank check, top 20 keywords" />
      <div className="g2"><Inp name="kws" label="Keywords checked" type="number" min="1" /><Inp name="url" label="Sheet or tool link" /></div></>);
    case "monthly": return (<><div className="g2"><Inp name="month" label="Report for" type="month" required /><Inp name="url" label="Report link" placeholder="PDF, Doc or Looker Studio link" /></div>
      <Inp name="title" label="What the report covers" required placeholder="SEO and Ads results, leads, rankings" /></>);
    case "docs": return (<><Inp name="title" label="Document or report" required placeholder="Keyword research sheet / Weekly status report" /><Inp name="url" label="Link (optional)" /></>);
    case "invoice": return (<><Inp name="title" label="Invoice or payment" required placeholder="Invoice NNC-104 sent / ₹50,000 received" /><div className="g2"><Inp name="amt" label="Amount (₹)" type="number" min="0" /><Inp name="url" label="Invoice link (optional)" /></div></>);
    default: return (<><Inp name="title" label="What did you work on" required /><Inp name="url" label="Link (optional)" /></>);
  }
}

function SendBox() {
  const px = useContext(Pfx);
  return <label className="row sub" style={{ marginBottom: 14 }}><input type="checkbox" name={`${px}send`} defaultChecked /> Sent to the client for approval</label>;
}

// blog written and blog published: one entry (and one count) per keyword
const PER_KW = ["blog", "blogcontent"];
// GMB posts and posters: one entry (and one count) per link
const PER_LINK = ["gmb", "poster"];

// design and video work: a link or an attached file is needed
const DESIGN_T = ["logo", "vcard", "brochure", "corpvideo", "instavideo", "motion"];

const META_KEYS = ["kw", "da", "words", "camp", "platform", "screens", "ver", "pass", "fail", "sev", "assign", "steps", "amt", "mod", "terms", "gtype", "pages", "posts", "kws", "month", "kind", "len", "qty", "sched"];

export function LogWork() {
  const P = usePortal();
  const roles = rolesOf(P.session.user), picks = roleInfo(P.session.user).picks;
  const [type, setType] = useState("");
  const [devs, setDevs] = useState([]);
  const [busy, setBusy] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [blocks, setBlocks] = useState([{ id: 1, proof: [] }]);   // each piece of work, with its own screenshots or files
  // FilePick passes either the new list or a function of the old one
  const addBlock = () => setBlocks(L => [...L, { id: Math.max(...L.map(b => b.id)) + 1, proof: [] }]);
  const setProof = (id, files) => setBlocks(L => L.map(b => (b.id === id ? { ...b, proof: typeof files === "function" ? files(b.proof) : files } : b)));
  const nav = useNavigate();
  const locked = P.days.some(d => d.date === today());
  const todayL = P.entries.filter(e => e.date === today());
  const pickType = (k) => {
    if (TY[k].go) { nav(TY[k].go); return; }
    if (k === "bug") api("/developers").then(j => setDevs(j.data)).catch(() => setDevs([]));
    setBlocks([{ id: 1, proof: [] }]);
    setType(k);
  };
  const onClients = !!TY[type]?.c && picks.has("clients");
  const refs = onClients ? P.assigned.clients.map(c => ["client", c]) : P.assigned.projects.map(p => ["project", p]);
  const both = ["meeting", "other"].includes(type) ? [...P.assigned.clients.map(c => ["client", c]), ...P.assigned.projects.map(p => ["project", p])] : refs;

  // one piece of work (fields named with the block's prefix) → { items, hrs } or an error message
  const build = (fd, px, proof) => {
    const d = {};
    for (const [k, v] of fd.entries()) {
      if (!k.startsWith(px)) continue;
      const key = k.slice(px.length), val = String(v).trim();
      if (key === "url" || !val) { if (!(key in d)) d[key] = val; continue; }
      d[key] = d[key] ? `${d[key]}, ${val}` : val;   // several values of one box: "Campaign A, Campaign B"
    }
    const urls = fd.getAll(`${px}url`).map(u => String(u).trim()).filter(Boolean);
    d.url = urls[0] || "";
    const titles = fd.getAll(`${px}title`).map(t => String(t).trim()).filter(Boolean);
    d.title = titles[0] || "";
    const meta = {};
    META_KEYS.forEach(k => { if (d[k] !== undefined && d[k] !== "") meta[k] = ["da", "words", "screens", "pass", "fail", "amt", "pages", "posts", "kws", "len", "qty"].includes(k) ? +d[k] : d[k]; });
    if (meta.month) meta.month = new Date(`${meta.month}-01T00:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
    if (type === "bug" && d.assign) meta.assignName = devs.find(x => x.id === d.assign)?.name || "";
    if (type === "screen" || type === "revision") meta.send = !!d.send;
    if (proof.length) meta.files = proof;
    // a blog is split into one entry per keyword, title or link below, so it needs no extra links
    if (urls.length > 1 && !PER_KW.includes(type) && !PER_LINK.includes(type)) meta.links = urls.map((u, i) => ({ l: `Link ${i + 1}`, url: /^https?:/.test(u) ? u : `https://${u}` }));
    if (type === "tracking") {
      const tools = fd.getAll(`${px}tools`);
      if (!tools.length) return { err: "Tick at least one: GSC, GA4 or GTM" };
      meta.tools = tools.map(t => t.toUpperCase()).join(", ");
      const links = tools.map(t => ({ l: t.toUpperCase(), url: String(d[`link_${t}`] || "").trim() })).filter(x => x.url).map(x => ({ ...x, url: /^https?:/.test(x.url) ? x.url : `https://${x.url}` }));
      if (links.length) meta.links = links;
      d.url = links[0]?.url || "";
    }
    if (type === "social") {
      // one link box per platform picked (each can have several with +)
      const fix = (u) => (/^https?:/.test(u) ? u : `https://${u}`);
      const links = fd.getAll(`${px}platform`).flatMap(p => {
        const U = fd.getAll(`${px}slink_${sKey(String(p))}`).map(u => String(u).trim()).filter(Boolean);
        return U.map((u, i) => ({ l: U.length > 1 ? `${p} ${i + 1}` : String(p), url: fix(u) }));
      });
      const all = [...links, ...urls.map((u, i) => ({ l: urls.length > 1 ? `Planner ${i + 1}` : "Planner", url: fix(u) }))];
      if (all.length) meta.links = all;
      if (!d.url && links.length) d.url = links[0].url;
    }
    // title or link: one of the two is enough
    if (["blog", "gmb", "onpage", "webcontent", "blogcontent", "landing"].includes(type) && !titles.length && !urls.length) return { err: type === "gmb" ? "Fill the post headline or the post link" : "Fill the title or the link" };
    // work that needs proof: a link, or a screenshot or video
    if (["blog", "poster", ...DESIGN_T].includes(type) && !String(d.url || "").trim() && !proof.length) return { err: "Add the link, or attach a screenshot or video" };
    const url = (u) => (u ? (/^https?:/.test(u) ? u : `https://${u}`) : "");
    let items;
    if (PER_KW.includes(type)) {
      // each keyword added with + is its own blog and counts as one (same for several titles or links)
      const kws = fd.getAll(`${px}kw`).map(k => String(k).trim()).filter(Boolean);
      const n = Math.min(50, Math.max(1, kws.length, titles.length, urls.length));
      items = Array.from({ length: n }, (_, i) => {
        const m = { ...meta };
        if (kws.length) m.kw = kws[i] ?? kws[kws.length - 1]; else delete m.kw;
        return { title: titles[i] ?? titles[0] ?? "", url: url(urls[i] ?? urls[0] ?? ""), meta: m };
      });
    } else if (PER_LINK.includes(type)) {
      // a GMB post or poster counts once per link box; more headlines or keywords in the same post do not add to the count
      const head = titles.join(", ");
      const n = Math.min(50, Math.max(1, urls.length));
      items = Array.from({ length: n }, (_, i) => ({ title: type === "gmb" ? (head ? `${d.gtype} post: ${head}` : `${d.gtype} post`) : head, url: url(urls[i] ?? ""), meta }));
    } else if (type === "backlink") {
      const U = d.urls.split(/\s*\n\s*/).map(x => x.trim()).filter(Boolean);
      // a sheet / doc / Excel link that lists many backlinks counts as that many
      const n = Math.min(200, Math.max(1, parseInt(d.cnt, 10) || 1));
      const isSheet = (u) => /docs\.google\.com|drive\.google\.com|\.xlsx?(\?|$)|\.csv(\?|$)|sharepoint\.com|1drv\.ms/i.test(u);
      const sheetN = U.filter(isSheet).length;
      items = U.map(u => ({ title: `${d.btype} on ${u.replace(/^https?:\/\//, "").split("/")[0]}`, url: url(u),
        meta: n > 1 && (isSheet(u) || (!sheetN && U.length === 1)) ? { ...meta, count: n } : meta }));
    } else {
      const name = (t) => (type === "gmb" ? (t ? `${d.gtype} post: ${t}` : `${d.gtype} post`) : ["campaign", "metaads"].includes(type) ? `${d.camp}: ${t}` : type === "tracking" ? `${meta.tools} setup: ${t}` : t);
      items = type === "negative" ? [{ title: "Added negative keywords", url: url(d.url), meta }] : (titles.length ? titles : [""]).map(t => ({ title: name(t), url: url(d.url), meta }));
    }
    const hrs = Math.max(0, +d.hh || 0) + (+d.mm || 0) / 60;
    if (hrs <= 0) return { err: "Enter the time spent, in hours and minutes" };
    return { items, hrs: Math.round(hrs * 100) / 100 };
  };

  const submit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const [refType, refId] = String(fd.get("ref") || "").split(":");
    const date = fd.get("date") || today();
    const W = blocks.map((b, i) => ({ i, ...build(fd, `w${b.id}_`, b.proof) }));
    const bad = W.find(w => w.err);
    if (bad) { toast(W.length > 1 ? `Work ${bad.i + 1}: ${bad.err}` : bad.err); return; }
    setBusy(true);
    let saved = 0;
    try {
      for (const w of W) { await api("/work", { method: "POST", body: { type, date, refType: refType || "", refId: refId || "", hrs: w.hrs, items: w.items } }); saved++; }
      const n = W.reduce((a, w) => a + w.items.reduce((s, it) => s + (it.meta?.count || 1), 0), 0);
      toast(type === "backlink" ? `${n} backlink${n > 1 ? "s" : ""} saved` : type === "blog" ? `${n} blog${n > 1 ? "s" : ""} saved` : type === "blogcontent" ? `${n} blog content${n > 1 ? "s" : ""} saved` : type === "gmb" ? `${n} GMB post${n > 1 ? "s" : ""} saved` : type === "poster" ? `${n} poster${n > 1 ? "s" : ""} saved` : type === "bug" ? (saved > 1 ? `${saved} bugs sent to the developers` : "Bug sent to the developer") : saved > 1 ? `${saved} pieces of work saved` : `${TY[type].l} saved`);
      setType(""); setBlocks([{ id: 1, proof: [] }]);
    } catch (ex) {
      toast(saved ? `${saved} saved. Work ${saved + 1}: ${ex.message}` : ex.message);
      if (saved) setBlocks(L => L.slice(saved));   // keep only the ones not saved yet
    } finally { setBusy(false); P.refresh(); }
  };

  const hToday = hoursOn(P.entries, today());
  const rec = P.days.find(d => d.date === today());
  const dueToday = P.tasks.filter(t => t.status !== "done" && t.due <= today());
  const submitModal = submitting && (
    <SubmitDay h={hToday} n={todayL.length} due={dueToday} onClose={() => setSubmitting(false)}
      onSubmit={async (d) => { await P.submitDay(d); setSubmitting(false); }} />
  );

  if (!type) return (
    <>
      <div className="lw-head">
        <div><h2 className="t">Log work<span>.</span></h2>
          <p className="lead" style={{ margin: 0 }}>Your timesheet for {fdw(today())}. Log each piece of work when you finish it, then submit the day before you leave.</p></div>
      </div>
      <DayPanel hrs={hToday} extra={todayL.filter(e => e.meta?.extra).reduce((a, e) => a + (e.hrs || 0), 0)} items={todayL.length} submitted={rec} onSubmit={() => setSubmitting(true)} onLog={() => document.getElementById("lw-types")?.scrollIntoView({ behavior: "smooth" })} />
      {locked && <div className="alert ok">Today is submitted. Anything you log for today now is saved as <b>extra work</b>, on top of your day.</div>}
      <section className="card" id="lw-types"><h3>What did you work on? <small>pick one to log it</small></h3>
        <div className="pad"><TypeTiles types={typesFor(roles)} onPick={pickType} /></div>
      </section>
      <section className="card"><h3>Today's entries <small>{todayL.length} items · {h1(hToday)} hours</small>
        {!locked && todayL.length > 0 && <button type="button" className="btn sm p r" onClick={() => setSubmitting(true)}>Submit my day</button>}</h3>
        <TodaySheet list={todayL} locked={locked} onDelete={async (id) => { if (await confirmBox({ title: "Delete this entry?", text: "It is removed from your timesheet.", ok: "Delete", danger: true })) P.removeEntry(id); }} />
      </section>
      {submitModal}
    </>
  );

  const hrsDef = { backlink: 0.5, gmb: 0.5, blog: 3, build: 1, deploy: 1, bug: 0.5 }[type] || 2;
  const optional = ["meeting", "other", "invoice"].includes(type);
  const Ic = TY_IC[type];
  return (
    <>
      <div className="lw-formhead">
        <button type="button" className="btn sm" onClick={() => setType("")}><ArrowLeft size={14} /> Back</button>
        <span className={`lw-ti t-${type}`}>{Ic && <Ic size={18} />}</span>
        <div><h2 className="t" style={{ margin: 0 }}>{TY[type].l}<span>.</span></h2><span className="sub">{TY[type].h}</span></div>
        <span className="lw-today-chip">Today so far: <b>{h1(hToday)} h</b></span>
      </div>
      <div className="lw-formgrid">
        <section className="card">
          {!both.length && !optional ? (
            <div className="empty">No {onClients ? "clients" : "projects"} are assigned to you yet. Ask your manager to assign you in the CRM.</div>
          ) : (
            <form className="lw-form" onSubmit={submit} key={type}>
              <div className="lw-sec"><span className="lw-n">1</span><b>Where</b></div>
              <Sel name="ref" label={onClients ? "Client" : ["meeting", "other"].includes(type) ? "Client or project" : "Project"} required={!optional}
                opts={[...(optional ? [["", "Internal / none"]] : []), ...both.map(([k, x]) => [`${k}:${x.id}`, x.name])]} />
              <div className="lw-sec"><span className="lw-n">2</span><b>What you did</b>{blocks.length > 1 && <small className="sub" style={{ display: "inline", marginLeft: 6 }}>{blocks.length} pieces of work</small>}</div>
              {blocks.map((b, i) => (
                <Pfx.Provider key={b.id} value={`w${b.id}_`}>
                  <div className="lw-block">
                    {blocks.length > 1 && (
                      <div className="lw-block-h"><b>{TY[type].l} {i + 1}</b>
                        <button type="button" className="lw-bx" onClick={() => setBlocks(L => L.filter(x => x.id !== b.id))} aria-label={`Remove ${TY[type].l} ${i + 1}`} title="Remove"><X size={16} /></button></div>
                    )}
                    <Fields type={type} devs={devs} />
                    {["seo", "gads", "meta", "rep"].includes(TY[type].g) && (
                      <div className="f" style={{ maxWidth: 320 }}><label htmlFor={`i-w${b.id}_sched`}>Scheduled date <small className="sub" style={{ display: "inline" }}>(optional)</small></label>
                        <input id={`i-w${b.id}_sched`} name={`w${b.id}_sched`} type="date" /></div>
                    )}
                    {type !== "bug" && (
                      <div className="f"><label>Screenshots, video or files {["blog", "poster", ...DESIGN_T].includes(type) ? "(or add the link above)" : "(optional)"}</label>
                        <FilePick id={`lw-proof-${b.id}`} files={b.proof} onChange={(f) => setProof(b.id, f)} hint="No link? Paste a screenshot (Ctrl+V), drop a screen recording, or attach the file." /></div>
                    )}
                    <div className="f" style={{ maxWidth: 320 }}><label htmlFor={`i-w${b.id}_hh`}>Time spent{type === "backlink" ? " (for all these links)" : ""}</label>
                      <div className="lw-time">
                        <input id={`i-w${b.id}_hh`} name={`w${b.id}_hh`} type="number" min="0" max="16" step="1" defaultValue={Math.floor(hrsDef)} aria-label="Hours" /><span>h</span>
                        <select name={`w${b.id}_mm`} defaultValue={Math.round((hrsDef % 1) * 60)} aria-label="Minutes">{Array.from({ length: 12 }, (_, k) => k * 5).map(m => <option key={m} value={m}>{m}</option>)}</select><span>min</span>
                      </div></div>
                  </div>
                </Pfx.Provider>
              ))}
              <button type="button" className="lw-addmore" onClick={addBlock} disabled={blocks.length >= 20}><Plus size={16} /> Add another {String(TY[type].l).toLowerCase()}</button>
              {blocks.length > 1 && <div className="lw-btot">{blocks.length} × {TY[type].l}. Each one is saved as its own entry and counts on its own.</div>}
              <div className="lw-sec"><span className="lw-n">3</span><b>Date</b></div>
              <div className="g2"><Inp name="date" label="Date" type="date" defaultValue={today()} max={today()} /></div>
              <div className="lw-actions"><button type="button" className="btn lg" onClick={() => setType("")}>Cancel</button><button className="btn p lg" disabled={busy}>{busy ? "Saving…" : `${locked ? "Save as extra work" : "Save to timesheet"}${blocks.length > 1 ? ` (${blocks.length})` : ""}`}</button></div>
            </form>
          )}
        </section>
        <div>
          <Tips type={type} />
          <section className="card"><h3>Today's entries <small>{h1(hToday)} h</small></h3>
            {todayL.length ? todayL.slice(0, 6).map(e => <EntryLi key={e._id} e={e} />) : <div className="empty">Nothing logged yet today.</div>}
          </section>
        </div>
      </div>
      {submitModal}
    </>
  );
}

/* ───────── My tasks ───────── */
// Testers and team leads: give a task to a developer and follow it
const TST = { todo: ["To do", "p-amb"], doing: ["Doing", "p-blue"], done: ["Done", "p-ok"] };
function GiveTasks() {
  const P = usePortal();
  const [devs, setDevs] = useState([]), [L, setL] = useState(null), [busy, setBusy] = useState(false), [n, setN] = useState(0);
  useEffect(() => { api("/developers").then(j => setDevs(j.data), () => setDevs([])); }, []);
  useEffect(() => { api("/tasks/given").then(j => setL(j.data), e => { toast(e.message); setL([]); }); }, [n]);
  const give = async (e) => {
    e.preventDefault();
    const form = e.target, d = Object.fromEntries(new FormData(form));
    setBusy(true);
    try {
      await api("/tasks/give", { method: "POST", body: { account: d.dev, title: d.gtitle.trim(), due: d.gdue, refId: d.gref || "" } });
      toast(`Task sent to ${devs.find(x => x.id === d.dev)?.name || "the developer"}`);
      form.reset(); setN(x => x + 1);
    } catch (ex) { toast(ex.message); } finally { setBusy(false); }
  };
  const takeBack = async (t) => {
    if (!(await confirmBox({ title: "Take back this task?", text: `${t.title} · ${t.to}`, ok: "Take back" }))) return;
    try { await api(`/tasks/given/${t._id}`, { method: "DELETE" }); toast("Task taken back"); setN(x => x + 1); } catch (ex) { toast(ex.message); }
  };
  const open = (L || []).filter(t => t.status !== "done");
  return (
    <div className="grid2" style={{ marginTop: 16 }}>
      <section className="card"><h3>Give a task to a developer</h3>
        <form className="pad" onSubmit={give}>
          <div className="f"><label htmlFor="g-dev">Developer</label>
            <select id="g-dev" name="dev" required defaultValue=""><option value="" disabled>{devs.length ? "Choose a developer" : "No developers yet"}</option>{devs.map(d => <option key={d.id} value={d.id}>{d.name} · {ROLES[d.role]?.l || ""}</option>)}</select></div>
          <div className="f"><label htmlFor="g-ref">Project</label>
            <select id="g-ref" name="gref" defaultValue=""><option value="">Internal / none</option>{P.assigned.projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
          <div className="f"><label htmlFor="g-t">Task</label><textarea id="g-t" name="gtitle" rows={3} required placeholder="Fix the checkout total when a coupon is applied, then send it for testing" /></div>
          <div className="f" style={{ maxWidth: 240 }}><label htmlFor="g-due">Due</label><input id="g-due" name="gdue" type="date" required defaultValue={today()} min={today()} /></div>
          <button className="btn p" disabled={busy}>{busy ? "Sending…" : "Give task"}</button>
        </form></section>
      <section className="card"><h3>Tasks I gave <small className="sub">{open.length} open</small></h3>
        {L == null ? <div className="empty">Loading…</div> : L.length ? L.map(t => {
          const late = t.status !== "done" && t.due < today();
          return (
            <div key={t._id} className="li gv-li">
              <div className="x"><b>{t.title}</b><span className="sub">{[`to ${t.to}`, t.refName, `due ${fd(t.due)}`, t.doneOn ? `done ${fd(t.doneOn)}` : ""].filter(Boolean).join(" · ")}</span></div>
              <span className={`pill ${late ? "p-red" : TST[t.status]?.[1]}`}>{late ? "Overdue" : TST[t.status]?.[0]}</span>
              {t.status !== "done" && <button type="button" className="btn sm" onClick={() => takeBack(t)} title="Take back this task">Take back</button>}
            </div>
          );
        }) : <div className="empty">You have not given any tasks yet.</div>}
      </section>
    </div>
  );
}

export function MyTasks() {
  const P = usePortal();
  const [tf, setTf] = useState("open");
  const canGive = hasRole(P.session.user, ["test"]) || !!P.session.user?.planLead;
  const open = P.tasks.filter(t => t.status !== "done");
  const L = P.tasks.filter(t => (tf === "open" ? t.status !== "done" : t.status === "done"));
  const refs = [...P.assigned.clients, ...P.assigned.projects];
  const add = async (e) => {
    e.preventDefault();
    const form = e.target, d = Object.fromEntries(new FormData(form));
    await P.addTask({ title: d.title.trim(), refName: d.ref, due: d.due || today() });
    form.reset();
  };
  return (
    <>
      <h2 className="t">My tasks<span>.</span></h2>
      <p className="lead">Tasks given to you, and your own to-dos.{canGive ? " As a tester you can also give tasks to developers below." : ""}</p>
      <div className="chips">
        <button type="button" className={`chip ${tf === "open" ? "on" : ""}`} onClick={() => setTf("open")}>Open ({open.length})</button>
        <button type="button" className={`chip ${tf === "done" ? "on" : ""}`} onClick={() => setTf("done")}>Done</button>
      </div>
      <div className="grid2">
        <section className="card"><h3>{tf === "open" ? "Open tasks" : "Completed"}</h3>
          {L.length ? L.map(t => <TaskLi key={t._id} t={t} onStatus={P.setTaskStatus} />) : <div className="empty">Nothing here.</div>}</section>
        <section className="card"><h3>Add my own task</h3>
          <form className="pad" onSubmit={add}>
            <Inp name="title" label="Task" required />
            <Sel name="ref" label="Client or project" opts={[["", "Internal / none"], ...refs.map(r => [r.name, r.name])]} />
            <Inp name="due" label="Due" type="date" defaultValue={today()} min={today()} />
            <button className="btn p">Add task</button>
          </form></section>
      </div>
      {canGive && <GiveTasks />}
    </>
  );
}

/* ───────── My history ───────── */
function hPeriod(k) {
  const ws = weekStart(), ms = monthStart();
  if (k === "week") return [ws, today()];
  if (k === "lweek") { const a = parse(ws); a.setDate(a.getDate() - 7); const b = parse(ws); b.setDate(b.getDate() - 1); return [iso(a), iso(b)]; }
  if (k === "month") return [ms, today()];
  const d = parse(today()); return [iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), iso(new Date(d.getFullYear(), d.getMonth(), 0))];
}
const workdays = (a, b) => { let n = 0; const x = parse(a); while (iso(x) <= b) { if (x.getDay()) n++; x.setDate(x.getDate() + 1); } return Math.max(1, n); };

function HistLi({ e, onEdit }) {
  const Ic = TY_IC[e.type] || ListChecks;
  return (
    <div className="hs-it">
      <span className="hs-ic"><Ic size={16} /></span>
      <div className="hs-x">
        <b>{e.title}</b>
        <span className="hs-meta"><span className="hs-ty">{TY[e.type]?.l || (e.type === "adsreport" ? "Daily ads report" : e.type)}</span>{[e.refName, metaTxt(e)].filter(Boolean).join(" · ")}</span>
        {e.url && <a className="url" href={e.url} target="_blank" rel="noopener noreferrer">{e.url.replace(/^https?:\/\//, "")}</a>}
        {e.meta?.links?.length > 1 && <span className="lw-files">{e.meta.links.map(x => <a key={x.url} className="lw-file" href={x.url} target="_blank" rel="noopener noreferrer">{x.l} link</a>)}</span>}
        {e.meta?.files?.length > 0 && <span className="lw-files">{e.meta.files.map(x => <a key={x.url} className="lw-file" href={fileUrl(x.url)} target="_blank" rel="noopener noreferrer">{x.name}</a>)}</span>}
      </div>
      <span className="hs-h">{h1(e.hrs)} h</span>
      {onEdit ? <button type="button" className="hs-ed" onClick={() => onEdit(e)} title="Edit" aria-label={`Edit ${e.title}`}><Pencil size={14} /></button> : <span className="hs-ed-x" />}
    </div>
  );
}

export function MyHistory() {
  const P = usePortal();
  const [hp, setHp] = useState("week");
  const [editing, setEditing] = useState(null);
  const [a, b] = hPeriod(hp);
  const L = P.entries.filter(e => e.date >= a && e.date <= b);
  const hrs = L.reduce((s, e) => s + (e.hrs || 0), 0), wd = workdays(a, b > today() ? today() : b);
  const sub = P.days.filter(d => d.date >= a && d.date <= b).length;
  const byT = {}; L.forEach(e => { byT[e.type] = (byT[e.type] || 0) + (e.meta?.count || 1); });
  const T0 = Object.entries(byT).sort((x, y) => y[1] - x[1]), tMax = T0[0]?.[1] || 1;
  const dates = [...new Set(L.map(e => e.date))].sort().reverse();
  const P4 = [["week", "This week"], ["lweek", "Last week"], ["month", "This month"], ["lmonth", "Last month"]];
  const subPct = Math.min(100, Math.round((sub / wd) * 100));
  return (
    <>
      <div className="hero">
        <div className="hero-t">
          <h2 className="t">My history<span>.</span></h2>
          <p className="lead">Everything you logged, day by day · {fd(a)} to {fd(b)}</p>
        </div>
        <div className="hs-seg" role="tablist" aria-label="Period">{P4.map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={hp === k} className={hp === k ? "on" : ""} onClick={() => setHp(k)}>{l}</button>
        ))}</div>
      </div>

      <div className="kpis">
        <div className="kpi"><span className="ki k-blue"><Clock size={17} /></span><span className="l">Hours logged</span><span className="v">{h1(hrs)}</span><span className="s">in {wd} working day{wd === 1 ? "" : "s"}</span></div>
        <div className="kpi"><span className="ki k-violet"><Gauge size={17} /></span><span className="l">Average a day</span><span className="v">{h1(hrs / wd)} <small style={{ fontSize: 14, color: "var(--mut)", fontWeight: 400 }}>h</small></span><span className="s">{hrs / wd >= 8 ? "On target" : "Target is 8 h"}</span></div>
        <div className="kpi"><span className="ki k-amber"><ListChecks size={17} /></span><span className="l">Items logged</span><span className="v">{L.length}</span><span className="s">across {dates.length} day{dates.length === 1 ? "" : "s"}</span></div>
        <div className="kpi"><span className="ki k-green"><CalendarCheck size={17} /></span><span className="l">Days submitted</span><span className="v">{sub} <small style={{ fontSize: 14, color: "var(--mut)", fontWeight: 400 }}>of {wd}</small></span>
          <span className="hs-bar"><i style={{ width: `${subPct}%` }} /></span></div>
      </div>

      <div className="hs-grid">
        <div className="hs-days">
          {dates.length ? dates.map(d => {
            const D = L.filter(e => e.date === d), r = P.days.find(x => x.date === d), dt = parse(d);
            return (
              <section key={d} className="card hs-day">
                <header>
                  <span className="hs-date"><b>{dt.getDate()}</b><small>{dt.toLocaleDateString("en-IN", { month: "short" })}</small></span>
                  <span className="hs-dw"><b>{dt.toLocaleDateString("en-IN", { weekday: "long" })}</b><small>{D.length} item{D.length === 1 ? "" : "s"} · {h1(D.reduce((s, e) => s + (e.hrs || 0), 0))} h</small></span>
                  {r ? <span className="pill p-ok">Submitted {ampm(r.at)}</span> : d === today() ? <span className="pill p-amb">Open</span> : <span className="pill p-red">Not submitted</span>}
                </header>
                {D.map(e => <HistLi key={e._id} e={e} onEdit={["bug", "meeting", "adsreport"].includes(e.type) ? null : setEditing} />)}
                {r && (r.note || r.plan) && (
                  <div className="hs-note"><StickyNote size={14} /><span>{r.note && <><b>Note:</b> {r.note}</>}{r.note && r.plan ? " · " : ""}{r.plan && <><b>Tomorrow:</b> {r.plan}</>}</span></div>
                )}
              </section>
            );
          }) : <section className="card"><div className="empty">Nothing logged in this period.</div></section>}
        </div>

        <aside className="card hs-side">
          <h3>Work by type</h3>
          {T0.length ? (
            <div className="hs-types">{T0.map(([k, v]) => {
              const Ic = TY_IC[k] || ListChecks;
              return (
                <div key={k} className="hs-t">
                  <span className="hs-tl"><Ic size={14} />{TY[k]?.l || (k === "adsreport" ? "Daily ads report" : k)}</span><b>{v}</b>
                  <span className="hs-bar"><i style={{ width: `${Math.max(6, (v / tMax) * 100)}%` }} /></span>
                </div>
              );
            })}</div>
          ) : <div className="empty" style={{ padding: "18px 0" }}>Nothing yet.</div>}
        </aside>
      </div>
      {editing && <EditEntry e={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

/* ───────── My profile ───────── */
export function Profile() {
  const P = usePortal();
  const u = P.session.user, R = roleInfo(u);
  const save = (e) => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); P.updateMe({ name: d.name.trim(), phone: d.phone.trim() }); };
  const pw = async (e) => {
    e.preventDefault();
    const form = e.target, d = Object.fromEntries(new FormData(form));
    if (d.pw !== d.pw2) { toast("New passwords do not match"); return; }
    if (!(await confirmBox({ title: "Change your password?", text: "You will use the new password from your next sign in.", ok: "Change password" }))) return;
    try { await api("/me/password", { method: "PUT", body: { current: d.cur, password: d.pw } }); toast("Password changed"); form.reset(); }
    catch (ex) { toast(ex.message); }
  };
  const since = u.created ? fd(String(u.created).slice(0, 10)) : "";
  const last = u.lastLogin ? new Date(u.lastLogin).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "-";
  return (
    <>
      <div className="pf-hero">
        <div className="pf-band" style={{ "--rc": R.c }} />
        <div className="pf-main">
          <span className="pf-av" style={{ background: R.c }}>{initials(u.name)}</span>
          <div className="pf-who">
            <h2>{u.name}</h2>
            <span className="pf-role"><span className="pf-chip" style={{ "--rc": R.c }}>{R.l}</span>{R.dept && <span className="pf-dept"><Building2 size={14} />{R.dept}</span>}</span>
          </div>
        </div>
        <div className="pf-facts">
          <div><Mail size={16} /><span><small>Work email</small><b title={u.email}>{u.email}</b></span></div>
          <div><Phone size={16} /><span><small>Mobile</small><b>{u.phone || "-"}</b></span></div>
          <div><CalendarDays size={16} /><span><small>Member since</small><b>{since || "-"}</b></span></div>
          <div><LogIn size={16} /><span><small>Last sign in</small><b>{last}</b><em>{u.logins || 0} sign ins in total</em></span></div>
        </div>
      </div>

      <div className="pf-grid">
        <div className="card pf-card">
          <div className="pf-h"><span className="pf-ic"><UserRound size={18} /></span><div><h3>Your details</h3><span className="sub">Your name and mobile number, as your team sees them.</span></div></div>
          <form className="pad" onSubmit={save} key={u.name + u.phone}>
            <Inp name="name" label="Full name" required defaultValue={u.name} />
            <Inp name="phone" label="Mobile number" type="tel" required defaultValue={u.phone} />
            <div className="f"><label htmlFor="pr3">Work email</label><input id="pr3" type="email" value={u.email} disabled /><span className="pf-note">Only an admin can change your work email.</span></div>
            <button className="btn p">Save details</button>
          </form>
        </div>
        <div className="card pf-card">
          <div className="pf-h"><span className="pf-ic"><KeyRound size={18} /></span><div><h3>Change password</h3><span className="sub">Use at least 8 characters, with letters and numbers.</span></div></div>
          <form className="pad" onSubmit={pw}>
            <Inp name="cur" label="Current password" type="password" required />
            <Inp name="pw" label="New password" type="password" required minLength={8} />
            <Inp name="pw2" label="Confirm new password" type="password" required />
            <button className="btn p">Change password</button>
          </form>
          <div className="pf-safe"><ShieldCheck size={15} />Keep your password to yourself. Do not share it with anyone.</div>
        </div>
      </div>
    </>
  );
}
