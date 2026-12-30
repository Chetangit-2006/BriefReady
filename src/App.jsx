import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./App.css";

function App() {
  const [input, setInput] = useState(() => localStorage.getItem("briefready-input") || "");
  const [result, setResult] = useState(() => localStorage.getItem("briefready-result") || "");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState("");
  const [style, setStyle] = useState(() => localStorage.getItem("briefready-style") || "website");
  const [editing, setEditing] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = box.scrollHeight + "px";
  }, [input]);

  useEffect(() => {
    localStorage.setItem("briefready-input", input);
  }, [input]);

  useEffect(() => {
    localStorage.setItem("briefready-result", result);
  }, [result]);

  useEffect(() => {
    localStorage.setItem("briefready-style", style);
  }, [style]);

  async function handleSummarize() {
    if (!input.trim()) {
      alert("Please paste the client request first.");
      return;
    }

    setLoading(true);
    setResult("");
    setEditing(false);
    setCopied("");

    try {
      const prompt = `You are BriefReady, a project brief reviewer for freelancers.
The project type is: ${style}.

Review the client request below. Do not invent anything.

Use exactly this format:

## Confirmed
- Specific, actionable point clearly stated by the client. Evidence: "exact quote from the request"
- A point is Confirmed only if a builder could act on it without asking anything.
- If nothing is confirmed, write "- None"

## Unclear
- Vague point that needs clarification. Evidence: "exact quote from the request"
- Flag words like modern, simple, premium, fast, ASAP, quickly, soon, basic, advanced, flexible, not too high, maybe.
- Vague budget and vague timeline always go here, never in Confirmed.
- If nothing is unclear, write "- None"

## Missing
- Important decision not mentioned, such as pages/screens, features, content responsibility, deadline, budget, revisions, or definition of done.
- Do not list something here if it is already in Confirmed or Unclear.
- Only list items relevant to a ${style} project.

## Questions to Ask Client
1. Most important question first
2. Maximum 6 questions
3. Keep each question short and polite
4. Ask only about Unclear and Missing points. Do not invent new topics. If both are None, write "1. No questions needed. This brief is ready to start."

## Editable Brief
- Project type: ${style}
- Deliverables: copy every confirmed deliverable from the Confirmed section above. Write "To be confirmed" only if Confirmed has no deliverable.
- Features: copy every confirmed feature or requirement from the Confirmed section above. Write "To be confirmed" only if Confirmed has no feature.
- Content provided by: only if confirmed, otherwise "To be confirmed"
- Deadline: only if an exact date or duration is confirmed, otherwise "To be confirmed"
- Budget: only if an exact amount or range is confirmed, otherwise "To be confirmed"
- Definition of done: only if confirmed, otherwise "To be confirmed"

## Deliverables Checklist
- [ ] One checkbox for each confirmed deliverable and feature from the Confirmed section above
- [ ] Write "- [ ] To be confirmed with client" only if Confirmed is None

Rules:
- Every Confirmed and Unclear point must have an exact quote.
- One point belongs to exactly one section. Never repeat the same point in two sections.
- The Editable Brief and Checklist must reuse the Confirmed points. Never write "To be confirmed" for something that is in Confirmed.
- Never assume a currency, country, or platform the client did not mention.
- Never present a guess as a fact.
- Keep names, dates, and numbers exactly as written.
- Be concise.

Client request:
${input}`;

      const response = await fetch("/api/review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Request failed");
      setResult(data.text);
    } catch (error) {
      console.error(error);
      setResult("Something went wrong. Please try again.");
    }

    setLoading(false);
  }

  function extractSection(title) {
    const match = result.match(
      new RegExp(`## ${title}\\n([\\s\\S]*?)(?=\\n## |$)`)
    );
    return match ? match[1].trim() : "";
  }

  async function copyText(text, label) {
    if (!text) {
      alert("This section is empty.");
      return;
    }
    await navigator.clipboard.writeText(text);
    setCopied(label);
    setTimeout(() => setCopied(""), 2000);
  }

  function handleDownload() {
    const blob = new Blob([result], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "briefready-brief.md";
    link.click();
    URL.revokeObjectURL(url);
  }

  function handleClear() {
    setInput("");
    setResult("");
    setCopied("");
    setEditing(false);
    localStorage.removeItem("briefready-input");
    localStorage.removeItem("briefready-result");
  }

  function handleSample() {
    setStyle("website");
    setResult("");
    setEditing(false);
    setCopied("");
    setInput(`Hi, I need a modern website for my cafe. It should look premium and simple, with online ordering maybe. Need it quickly, launch is soon. Please make it mobile friendly and add our menu and photos. Budget is flexible but not too high. Let me know the cost.`);
  }

  function countSection(title) {
    const section = extractSection(title);
    if (!section) return 0;
    return section
      .split("\n")
      .filter((line) => line.trim().startsWith("- ") && !line.includes("- None"))
      .length;
  }

  const confirmedCount = countSection("Confirmed");
  const unclearCount = countSection("Unclear");
  const missingCount = countSection("Missing");
  const totalCount = confirmedCount + unclearCount + missingCount;
  const clarityScore =
    totalCount === 0 ? 0 : Math.round((confirmedCount / totalCount) * 100);

  return (
    <main className="app">
      <h1>BriefReady</h1>
      <p>Paste a client request. See what is confirmed, unclear, and missing.</p>

      <textarea
        ref={inputRef}
        className="auto-box"
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder="Paste the client request here..."
      />
      <label className="style-label">
        Project type:
        <select value={style} onChange={(e) => setStyle(e.target.value)}>
          <option value="website">Website</option>
          <option value="mobile app">Mobile app</option>
          <option value="design">Design</option>
          <option value="general project">General project</option>
        </select>
      </label>

      <div className="main-actions">
        <button onClick={handleSummarize} disabled={loading}>
          {loading ? "Reviewing..." : "Review Request"}
        </button>
        <button className="secondary-button" onClick={handleSample}>
          Try Sample
        </button>
        <button className="secondary-button" onClick={handleClear}>
          Clear
        </button>
      </div>

      {result && (
        <section className="result">
          <h2>Brief Review</h2>

          <div className="clarity-box">
            <strong>Clarity: {clarityScore}%</strong>
            <div className="clarity-bar">
              <div
                className="clarity-fill"
                style={{
                  width: clarityScore + "%",
                  background:
                    clarityScore >= 70
                      ? "#16a34a"
                      : clarityScore >= 40
                      ? "#eab308"
                      : "#dc2626",
                }}
              ></div>
            </div>
            <span>
              {clarityScore >= 70
                ? " Ready to start"
                : clarityScore >= 40
                ? " Ask questions first"
                : " Not ready to start"}
            </span>
            <div className="clarity-counts">
              <span className="badge confirmed">Confirmed: {confirmedCount}</span>
              <span className="badge unclear">Unclear: {unclearCount}</span>
              <span className="badge missing">Missing: {missingCount}</span>
            </div>
          </div>

          <div className="result-actions">
            <button className="copy-button" onClick={() => setEditing(!editing)}>
              {editing ? "Done Editing" : "Edit"}
            </button>
            <button
              className="copy-button"
              onClick={() =>
                copyText(
                  "Hi, thanks for sharing the request. To start correctly, please confirm:\n\n" +
                    extractSection("Questions to Ask Client"),
                  "questions"
                )
              }
            >
              {copied === "questions" ? "Copied!" : "Copy Questions"}
            </button>
            <button
              className="copy-button"
              onClick={() => copyText(extractSection("Editable Brief"), "brief")}
            >
              {copied === "brief" ? "Copied!" : "Copy Brief"}
            </button>
            <button className="copy-button" onClick={() => copyText(result, "all")}>
              {copied === "all" ? "Copied!" : "Copy All"}
            </button>
            <button className="copy-button" onClick={handleDownload}>
              Download .md
            </button>
          </div>

          {editing ? (
            <textarea
              className="edit-result"
              value={result}
              onChange={(e) => setResult(e.target.value)}
              rows={24}
            />
          ) : (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{result}</ReactMarkdown>
          )}
        </section>
      )}
    </main>
  );
}

export default App;