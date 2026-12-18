import { API } from "../../api";
import { toast } from "../../toast";

// How to add the Employee Portal to Claude as a connector (the backend's /mcp server).
const URL_MCP = `${API || "https://api.nakshatranamahacreations.co.in"}/mcp`;

const CAN = [
  "See your profile, clients and projects",
  "See and add to today's plan, and tick items done",
  "See your tasks and change them to doing or done",
  "See your work log and log new work",
  "See your bugs, change their status and comment on them",
  "See your attendance and notifications",
];

export default function ConnectClaude() {
  const copy = async () => {
    try { await navigator.clipboard.writeText(URL_MCP); toast("Connector address copied"); }
    catch { toast("Could not copy. Select the address and copy it."); }
  };
  return (
    <>
      <h2 className="t">Connect Claude<span>.</span></h2>
      <p className="lead">Ask Claude to log your work, update your plan or check your bugs in plain words. It works with your own portal login and sees only your work.</p>

      <div className="card"><h3>Connector address</h3>
        <div className="pad" style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <code style={{ padding: "8px 12px", background: "#F1F5F9", borderRadius: 8, userSelect: "all", wordBreak: "break-all" }}>{URL_MCP}</code>
          <button type="button" className="btn p" onClick={copy}>Copy</button>
        </div></div>

      <div className="card"><h3>Add it to Claude</h3>
        <div className="pad">
          <ol style={{ margin: 0, paddingLeft: 20, lineHeight: 1.9 }}>
            <li>Open Claude (claude.ai or the Claude desktop app) and go to <b>Settings → Connectors</b>.</li>
            <li>Click <b>Add custom connector</b>. Name it <b>NNC Employee Portal</b> and paste the address above.</li>
            <li>Click <b>Connect</b>. A sign-in page opens: sign in with your Employee Portal email or mobile and password.</li>
            <li>Back in Claude, start a chat and ask, for example: <i>"Log 2 hours of on-page SEO for my client today"</i> or <i>"What's on my plan today?"</i></li>
          </ol>
          <p className="sub" style={{ marginTop: 12 }}>Claude Code: run <code>claude mcp add --transport http nnc-portal {URL_MCP}</code>, then <code>/mcp</code> to sign in.</p>
        </div></div>

      <div className="card"><h3>What Claude can do</h3>
        <div className="pad">
          <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.9 }}>{CAN.map(x => <li key={x}>{x}</li>)}</ul>
          <p className="sub" style={{ marginTop: 12 }}>It cannot check you in or out, send messages or documents, or see project passwords. The portal's rules still apply: after you check out, nothing can be changed until the next morning.</p>
          <p className="sub">To disconnect, remove the connector in Claude's settings. If your account is disabled, Claude loses access at once.</p>
        </div></div>
    </>
  );
}
