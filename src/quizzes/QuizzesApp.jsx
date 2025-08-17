import React, { useEffect, useMemo, useState } from "react";
import ReactQuill from "react-quill";
import { apiGet, apiPost, apiPatch, apiDelete } from "./api";

// Simple hash router
const useRoute = () => {
  const [hash, setHash] = useState(window.location.hash || "#/quizzes");
  useEffect(() => {
    const f = () => setHash(window.location.hash || "#/quizzes");
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  return [hash, (h) => (window.location.hash = h)];
};

export default function QuizzesApp({ baseUrl, courseId, userId, userRole }) {
  const API = baseUrl || import.meta.env.VITE_API_BASE;
  const [hash, nav] = useRoute();
  const headers = useMemo(() => ({
    "x-user-id": userId,
    "x-user-role": userRole,
    "x-course-id": courseId,
  }), [userId,userRole,courseId]);

  const [quizzes, setQuizzes] = useState([]);
  const [error, setError] = useState("");

  const loadList = async () => {
    try {
      const list = await apiGet(`${API}/api/courses/${courseId}/quizzes`, headers);
      setQuizzes(list);
    } catch (e) {
      console.error(e); setError("Failed to load quizzes.");
    }
  };

  useEffect(() => { loadList(); }, [API, courseId]);

  // routes: #/quizzes | #/quizzes/:id | #/quizzes/:id/edit | #/quizzes/:id/preview
  const path  = (hash.startsWith("#") ? hash.slice(1) : hash) || "/quizzes"; // strip leading '#'
  const parts = path.split("/").filter(Boolean);
  const page  = parts[0] || "quizzes";
  const quizId = parts[1];
  
  return (
    <div style={S.app}>
      <div style={S.top}>
        <b>Kambaz • Quizzes</b>
        <div style={{ marginLeft: "auto", opacity: .7 }}>Course: {courseId}</div>
      </div>

      <div style={{ padding: 12 }}>
        {error && <div style={S.err}>{error}</div>}

        {page === "quizzes" && !quizId && (
          <QuizList
            API={API}
            headers={headers}
            courseId={courseId}
            quizzes={quizzes}
            onRefresh={loadList}
            onOpen={(id) => nav(`#/quizzes/${id}`)}
          />
        )}

        {page === "quizzes" && quizId && parts[2] === undefined && (
          <QuizDetails
            API={API}
            headers={headers}
            quizId={quizId}
            onEdit={() => nav(`#/quizzes/${quizId}/edit`)}
            onPreview={() => nav(`#/quizzes/${quizId}/preview`)}
            onBack={() => nav(`#/quizzes`)}
            onPublishChange={async () => { await loadList(); }}
          />
        )}

        {page === "quizzes" && quizId && parts[2] === "edit" && (
          <QuizEditor
            API={API}
            headers={headers}
            quizId={quizId}
            onCancel={() => nav(`#/quizzes`)}
            onSavedToDetails={() => nav(`#/quizzes/${quizId}`)}
            onSavePublish={() => nav(`#/quizzes`)}
          />
        )}

        {page === "quizzes" && quizId && parts[2] === "preview" && (
          <QuizPreview
            API={API}
            headers={headers}
            quizId={quizId}
            onBack={() => nav(`#/quizzes/${quizId}`)}
          />
        )}
      </div>
    </div>
  );
}

/* ----------------------- List ----------------------- */
function QuizList({ API, headers, courseId, quizzes, onRefresh, onOpen }) {
  const [creating, setCreating] = useState(false);

  const addQuiz = async () => {
    setCreating(true);
    try {
      const q = await apiPost(`${API}/api/courses/${courseId}/quizzes`, {}, headers);
      await onRefresh();
      onOpen(q._id); // navigate to details editor screen per rubric
    } catch (e) {
      console.error(e);
      alert("Failed to create quiz.");
    } finally { setCreating(false); }
  };

  const delQuiz = async (id) => {
    if (!confirm("Delete this quiz?")) return;
    try {
      await apiDelete(`${API}/api/quizzes/${id}`, headers);
      onRefresh();
    } catch (e) {
      console.error(e); alert("Delete failed");
    }
  };

  const setPublished = async (id, published) => {
    try {
      await apiPatch(`${API}/api/quizzes/${id}/publish`, { published }, headers);
      onRefresh();
    } catch (e) { console.error(e); alert("Publish failed"); }
  };

  // sorted by availableDate; server already sorts, but keep UI safe:
  const sorted = [...(quizzes || [])].sort((a,b)=>
    new Date(a.availableDate||0) - new Date(b.availableDate||0)
  );

  return (
    <div style={S.card}>
      <div style={S.rowBetween}>
        <h2 style={{ margin: 0 }}>Quizzes</h2>
        <button style={S.primary} onClick={addQuiz} disabled={creating}>+ Quiz</button>
      </div>
      {sorted.length === 0 ? (
        <div style={S.empty}>
          No quizzes yet. Click <b>+ Quiz</b> to create your first quiz.
        </div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {sorted.map(q => (
            <div key={q._id} style={S.listItem}>
              <div>
                <button style={S.linkBtn} onClick={() => onOpen(q._id)}>
                  {q.title}
                </button>
                {q.published && <span title="Published" style={S.pubBadge}>✔</span>}
                <div style={S.meta}>
                  <span>Available: {q.availableDate ? new Date(q.availableDate).toLocaleDateString() : "—"}</span>
                  <span>·</span>
                  <span>Due: {q.dueDate ? new Date(q.dueDate).toLocaleDateString() : "—"}</span>
                  <span>·</span>
                  <span>{q.points ?? 0} pts</span>
                </div>
              </div>
              <div style={{ position: "relative" }}>
                <Menu3Dots
                  onPublish={() => setPublished(q._id, true)}
                  onUnpublish={() => setPublished(q._id, false)}
                  onDelete={() => delQuiz(q._id)}
                  published={!!q.published}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Menu3Dots({ onPublish, onUnpublish, onDelete, published }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const f = (e) => setOpen(false);
    if (open) document.addEventListener("click", f, { once: true });
    return () => document.removeEventListener("click", f);
  }, [open]);
  return (
    <div>
      <button style={S.small} onClick={(e)=>{ e.stopPropagation(); setOpen(v=>!v); }}>⋯</button>
      {open && (
        <div style={S.menu}>
          {!published ? (
            <button style={S.menuItem} onClick={onPublish}>Publish</button>
          ) : (
            <button style={S.menuItem} onClick={onUnpublish}>Unpublish</button>
          )}
          <button style={{...S.menuItem, color:"#b91c1c"}} onClick={onDelete}>Delete</button>
        </div>
      )}
    </div>
  );
}

/* ----------------------- Details ----------------------- */
function QuizDetails({ API, headers, quizId, onEdit, onPreview, onBack, onPublishChange }) {
  const [qz, setQz] = useState(null);
  const load = async () => setQz(await apiGet(`${API}/api/quizzes/${quizId}`, headers));
  useEffect(()=>{ load(); }, [quizId]);

  const togglePublish = async () => {
    await apiPatch(`${API}/api/quizzes/${quizId}/publish`, { published: !qz.published }, headers);
    await load(); onPublishChange?.();
  };

  if (!qz) return <div style={S.card}>Loading…</div>;
  return (
    <div style={S.card}>
      <div style={S.rowBetween}>
        <h2 style={{ margin: 0 }}>{qz.title}</h2>
        <div style={{ display:"flex", gap:8 }}>
          <button style={S.small} onClick={onBack}>Back to List</button>
          <button style={S.small} onClick={onPreview}>Preview</button>
          <button style={S.small} onClick={onEdit}>Edit</button>
          <button style={S.primary} onClick={togglePublish}>
            {qz.published ? "Unpublish" : "Publish"}
          </button>
        </div>
      </div>
      <div style={S.meta}>
        <span>Available: {qz.availableDate ? new Date(qz.availableDate).toLocaleString() : "—"}</span>
        <span>·</span>
        <span>Until: {qz.untilDate ? new Date(qz.untilDate).toLocaleString() : "—"}</span>
        <span>·</span>
        <span>Due: {qz.dueDate ? new Date(qz.dueDate).toLocaleString() : "—"}</span>
        <span>·</span>
        <span>Shuffle: {qz.shuffleAnswers ? "Yes" : "No"}</span>
        <span>·</span>
        <span>Time limit: {qz.timeLimitOn ? `${qz.timeLimitMins} min` : "None"}</span>
        <span>·</span>
        <span>Points: {qz.points ?? 0}</span>
      </div>
      <div className="ql-snow" style={{ marginTop:8 }}>
        <div className="ql-editor" dangerouslySetInnerHTML={{ __html: qz.descriptionHtml || "<p>No description.</p>" }} />
      </div>
    </div>
  );
}

/* ----------------------- Editor ----------------------- */
function QuizEditor({ API, headers, quizId, onCancel, onSavedToDetails, onSavePublish }) {
  const [tab, setTab] = useState("details"); // details | questions
  const [qz, setQz] = useState(null);
  const [qs, setQs] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [a,b] = await Promise.all([
      apiGet(`${API}/api/quizzes/${quizId}`, headers),
      apiGet(`${API}/api/quizzes/${quizId}/questions`, headers),
    ]);
    setQz(a); setQs(b);
  };
  useEffect(()=>{ load(); }, [quizId]);

  // details form local state
  const [title, setTitle] = useState("");
  const [descHtml, setDescHtml] = useState("");
  const [shuffle, setShuffle] = useState(true);
  const [tlOn, setTlOn] = useState(false);
  const [tlMins, setTlMins] = useState(20);
  const [due, setDue] = useState("");
  const [avail, setAvail] = useState("");
  const [until, setUntil] = useState("");

  useEffect(()=>{
    if (!qz) return;
    setTitle(qz.title || "");
    setDescHtml(qz.descriptionHtml || "");
    setShuffle(!!qz.shuffleAnswers);
    setTlOn(!!qz.timeLimitOn);
    setTlMins(qz.timeLimitMins ?? 20);
    setDue(qz.dueDate ? isoLocal(qz.dueDate).slice(0,16) : "");
    setAvail(qz.availableDate ? isoLocal(qz.availableDate).slice(0,16) : "");
    setUntil(qz.untilDate ? isoLocal(qz.untilDate).slice(0,16) : "");
  }, [qz]);

  const saveDetails = async (publish = false, goList = false) => {
    setSaving(true);
    try {
      await apiPatch(`${API}/api/quizzes/${quizId}`, {
        title,
        descriptionHtml: descHtml,
        shuffleAnswers: shuffle,
        timeLimitOn: tlOn,
        timeLimitMins: Number(tlMins || 0),
        dueDate: due ? new Date(due) : null,
        availableDate: avail ? new Date(avail) : null,
        untilDate: until ? new Date(until) : null,
      }, headers);
      if (publish) await apiPatch(`${API}/api/quizzes/${quizId}/publish`, { published: true }, headers);
      if (goList) onSavePublish?.(); else onSavedToDetails?.();
    } catch (e) { console.error(e); alert("Save failed"); }
    finally { setSaving(false); }
  };

  const addQuestion = async () => {
    const q = await apiPost(`${API}/api/quizzes/${quizId}/questions`, {}, headers);
    const list = await apiGet(`${API}/api/quizzes/${quizId}/questions`, headers);
    setQs(list);
    // stay on questions tab; new question is at bottom and immediately editable
  };

  const updateQuestion = async (id, patch) => {
    const updated = await apiPatch(`${API}/api/questions/${id}`, patch, headers);
    setQs(qs.map(x => x._id === id ? updated : x));
  };

  const deleteQuestion = async (id) => {
    if (!confirm("Delete this question?")) return;
    await apiDelete(`${API}/api/questions/${id}`, headers);
    setQs(qs.filter(x => x._id !== id));
  };

  if (!qz) return <div style={S.card}>Loading…</div>;

  return (
    <div style={S.card}>
      <div style={S.rowBetween}>
        <div style={{ display:"flex", gap:8 }}>
          <Tab label="Details" active={tab==="details"} onClick={()=>setTab("details")} />
          <Tab label="Questions" active={tab==="questions"} onClick={()=>setTab("questions")} />
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <button style={S.small} onClick={onCancel}>Cancel</button>
          <button style={S.small} disabled={saving} onClick={()=>saveDetails(false,false)}>Save</button>
          <button style={S.primary} disabled={saving} onClick={()=>saveDetails(true,true)}>Save & Publish</button>
        </div>
      </div>

      {tab === "details" && (
        <div style={{ display:"grid", gridTemplateColumns:"160px 1fr", gap:12, marginTop:12 }}>
          <label style={S.lbl}>Title</label>
          <input style={S.input} value={title} onChange={e=>setTitle(e.target.value)} />

          <label style={S.lbl}>Description</label>
          <ReactQuill theme="snow" value={descHtml} onChange={setDescHtml} />

          <label style={S.lbl}>Points</label>
          <div style={{ paddingTop:6 }}>{qz.points ?? 0}</div>

          <label style={S.lbl}>Shuffle answers</label>
          <input type="checkbox" checked={shuffle} onChange={e=>setShuffle(e.target.checked)} />

          <label style={S.lbl}>Time limit</label>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <label><input type="checkbox" checked={tlOn} onChange={e=>setTlOn(e.target.checked)} /> Enable</label>
            <input type="number" min={1} style={{...S.input, width:120}} value={tlMins} disabled={!tlOn} onChange={e=>setTlMins(e.target.value)} />
            <span>mins</span>
          </div>

          <label style={S.lbl}>Available</label>
          <input type="datetime-local" style={S.input} value={avail} onChange={e=>setAvail(e.target.value)} />
          <label style={S.lbl}>Until</label>
          <input type="datetime-local" style={S.input} value={until} onChange={e=>setUntil(e.target.value)} />
          <label style={S.lbl}>Due date</label>
          <input type="datetime-local" style={S.input} value={due} onChange={e=>setDue(e.target.value)} />
        </div>
      )}

      {tab === "questions" && (
        <div style={{ marginTop:12, display:"flex", flexDirection:"column", gap:12 }}>
          <div style={S.rowBetween}>
            <div><b>{qs.length}</b> question{qs.length!==1?"s":""}</div>
            <button style={S.small} onClick={addQuestion}>New Question</button>
          </div>
          {qs.map((q, idx) => (
            <QuestionEditor
              key={q._id}
              q={q}
              index={idx+1}
              onChange={(patch) => updateQuestion(q._id, patch)}
              onDelete={() => deleteQuestion(q._id)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function QuestionEditor({ q, index, onChange, onDelete }) {
  const [edit, setEdit] = useState(true); // new ones default edit mode per rubric
  useEffect(() => { if (!q.promptHtml && q.title === "New Question") setEdit(true); }, [q]);

  return (
    <div style={S.qCard}>
      <div style={S.rowBetween}>
        <div style={{ display:"flex", gap:8, alignItems:"center" }}>
          <b>Q{index}</b>
          <select value={q.type} onChange={e=>onChange({ type: e.target.value })}>
            <option value="multiple_choice">Multiple choice</option>
            <option value="true_false">True/False</option>
            <option value="fill_blank">Fill in the blank</option>
          </select>
          <input style={{...S.input, width:260}} value={q.title} onChange={e=>onChange({ title: e.target.value })} />
          <span>Points:</span>
          <input type="number" min={0} style={{...S.input, width:100}} value={q.points} onChange={e=>onChange({ points: Number(e.target.value || 0) })} />
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <button style={S.small} onClick={()=>setEdit(v=>!v)}>{edit?"Close":"Edit"}</button>
          <button style={{...S.small, color:"#b91c1c"}} onClick={onDelete}>Delete</button>
        </div>
      </div>

      {edit ? (
        <>
          <label style={S.lbl}>Question</label>
          <ReactQuill theme="snow" value={q.promptHtml || ""} onChange={(v)=>onChange({ promptHtml: v })} />
          {q.type === "multiple_choice" && <MCEditor q={q} onChange={onChange} />}
          {q.type === "true_false" && <TFEditor q={q} onChange={onChange} />}
          {q.type === "fill_blank" && <FillEditor q={q} onChange={onChange} />}
        </>
      ) : (
        <div className="ql-snow" style={{ marginTop:6 }}>
          <div className="ql-editor" dangerouslySetInnerHTML={{ __html: q.promptHtml || "<p>(no content)</p>" }} />
        </div>
      )}
    </div>
  );
}

function MCEditor({ q, onChange }) {
  const opts = q.options || [];
  const add = () => onChange({ options: [...opts, { text: "New option", isCorrect: false }] });
  const upd = (i, patch) => onChange({ options: opts.map((o, idx)=> idx===i ? { ...o, ...patch } : o) });
  const del = (i) => onChange({ options: opts.filter((_,idx)=>idx!==i) });
  return (
    <div style={{ marginTop:8, display:"flex", flexDirection:"column", gap:6 }}>
      {opts.map((o, i)=>(
        <div key={i} style={{ display:"grid", gridTemplateColumns:"24px 1fr 80px 80px", gap:8, alignItems:"center" }}>
          <input type="checkbox" checked={!!o.isCorrect} onChange={e=>upd(i, { isCorrect: e.target.checked })} title="Correct" />
          <textarea style={{...S.input, height:60}} value={o.text} onChange={e=>upd(i, { text: e.target.value })} />
          <button style={S.small} onClick={()=>upd(i, { isCorrect: !o.isCorrect })}>{o.isCorrect?"Correct":"Mark"}</button>
          <button style={{...S.small, color:"#b91c1c"}} onClick={()=>del(i)}>Remove</button>
        </div>
      ))}
      <button style={S.small} onClick={add}>+ Option</button>
    </div>
  );
}

function TFEditor({ q, onChange }) {
  return (
    <div style={{ marginTop:8, display:"flex", gap:12 }}>
      <label><input type="radio" name={`tf-${q._id}`} checked={q.correctBoolean===true} onChange={()=>onChange({ correctBoolean: true })} /> True</label>
      <label><input type="radio" name={`tf-${q._id}`} checked={q.correctBoolean===false} onChange={()=>onChange({ correctBoolean: false })} /> False</label>
    </div>
  );
}

function FillEditor({ q, onChange }) {
  const blanks = q.blanks || [];
  const add = () => onChange({ blanks: [...blanks, ""] });
  const upd = (i, v) => onChange({ blanks: blanks.map((b,idx)=> idx===i ? v : b) });
  const del = (i) => onChange({ blanks: blanks.filter((_,idx)=> idx!==i) });
  return (
    <div style={{ marginTop:8, display:"flex", flexDirection:"column", gap:6 }}>
      {blanks.map((b, i)=>(
        <div key={i} style={{ display:"flex", gap:8 }}>
          <input style={S.input} placeholder={`Blank #${i+1} correct answer`} value={b} onChange={e=>upd(i, e.target.value)} />
          <button style={{...S.small, color:"#b91c1c"}} onClick={()=>del(i)}>Remove</button>
        </div>
      ))}
      <button style={S.small} onClick={add}>+ Blank</button>
    </div>
  );
}

/* ----------------------- Preview ----------------------- */
function QuizPreview({ API, headers, quizId, onBack }) {
  const [data, setData] = useState(null);
  const [idx, setIdx] = useState(0);
  useEffect(()=>{ (async ()=>{
    const d = await apiGet(`${API}/api/quizzes/${quizId}/preview`, headers);
    setData(d);
  })(); }, [quizId]);

  if (!data) return <div style={S.card}>Loading…</div>;
  const { quiz, questions } = data;
  const q = questions[idx];

  return (
    <div style={S.card}>
      <div style={S.rowBetween}>
        <h2 style={{ margin:0 }}>Preview: {quiz.title}</h2>
        <button style={S.small} onClick={onBack}>Back</button>
      </div>

      {/* Jump nav */}
      <div style={{ display:"flex", gap:6, flexWrap:"wrap", margin:"8px 0" }}>
        {questions.map((_, i)=>(
          <button key={i} style={{...S.small, ...(i===idx?S.selected:{} )}} onClick={()=>setIdx(i)}>{i+1}</button>
        ))}
      </div>

      {/* One at a time */}
      <div style={S.qCard}>
        <div className="ql-snow"><div className="ql-editor" dangerouslySetInnerHTML={{ __html: q.promptHtml || "" }}/></div>
        {q.type === "multiple_choice" && (
          <ul style={{ marginTop:8 }}>
            {(q.options||[]).map((o,i)=>(<li key={i}>{o.text}</li>))}
          </ul>
        )}
        {q.type === "true_false" && (
          <div style={{ marginTop:8 }}>True / False</div>
        )}
        {q.type === "fill_blank" && (
          <div style={{ marginTop:8 }}>{(q.blanks||[]).length} blank(s)</div>
        )}
      </div>
    </div>
  );
}

/* ----------------------- little UI bits ----------------------- */
function Tab({ label, active, onClick }) {
  return <button onClick={onClick} style={{...S.small, ...(active?S.selected:{})}}>{label}</button>;
}
const S = {
  app: { fontFamily:"ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto", color:"#111827" },
  top: { position:"sticky", top:0, zIndex:10, background:"#fff", borderBottom:"1px solid #e5e7eb", padding:"10px 12px", display:"flex", gap:12 },
  card: { background:"#fff", border:"1px solid #e5e7eb", borderRadius:12, padding:12 },
  qCard: { background:"#f9fafb", border:"1px solid #e5e7eb", borderRadius:12, padding:12 },
  rowBetween:{ display:"flex", justifyContent:"space-between", alignItems:"center" },
  primary:{ padding:"8px 12px", border:"1px solid #111827", borderRadius:8, background:"#111827", color:"#fff", cursor:"pointer" },
  small:{ padding:"6px 10px", border:"1px solid #e5e7eb", borderRadius:8, background:"#fff", cursor:"pointer" },
  linkBtn:{ padding:0, border:"none", background:"transparent", color:"#1d4ed8", cursor:"pointer", fontWeight:600, fontSize:16, textAlign:"left" },
  empty:{ padding:16, color:"#6b7280" },
  meta:{ display:"flex", gap:6, alignItems:"center", color:"#6b7280", fontSize:12 },
  pubBadge:{ marginLeft:8, color:"#16a34a", border:"1px solid #16a34a", borderRadius:999, padding:"0 6px", fontSize:12 },
  menu:{ position:"absolute", right:0, top:36, background:"#fff", border:"1px solid #e5e7eb", borderRadius:8, display:"flex", flexDirection:"column", minWidth:140 },
  menuItem:{ textAlign:"left", padding:"8px 10px", border:"none", background:"transparent", cursor:"pointer" },
  lbl:{ fontSize:13, color:"#374151", paddingTop:6 },
  input:{ padding:"8px 10px", borderRadius:8, border:"1px solid #e5e7eb", width:"100%" },
  err:{ background:"#fee2e2", border:"1px solid #fecaca", color:"#991b1b", padding:8, borderRadius:8, marginBottom:8 },
  selected:{ background:"#111827", color:"#fff" },
};

/* utils */
function isoLocal(d) {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0,19);
}
