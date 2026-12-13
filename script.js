const DEFAULT_REASONS = [
  { id: 1, label: "Sexist" },
  { id: 2, label: "Passed contact from a blocked person" },
  { id: 3, label: "Harassment or threats" },
  { id: 4, label: "Disrespect" },
  { id: 5, label: "Lying or manipulation" }
];
const RELAY_ID = 2;
let data = { meta: { birthDate: "", lockAge: 25 }, reasons: [...DEFAULT_REASONS], people: [] };
let editingId = null;
const $ = id => document.getElementById(id);

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function reasonLabel(id) { return (data.reasons.find(r => r.id === id) || {}).label || "Unknown"; }
function lockDate() {
  if (!data.meta.birthDate) return null;
  const [y, m, d] = data.meta.birthDate.split("-").map(Number);
  return new Date(y + (data.meta.lockAge || 25), m - 1, d);
}
function isLocked() { const l = lockDate(); return !!l && new Date() >= l; }
function say(t) { $("msg").textContent = t; }

function render() {
  // status banner
  const l = lockDate(), st = $("lockStatus");
  if (!l) { st.textContent = "Set your birthday to start the permanent lock countdown"; st.className = "status"; }
  else if (isLocked()) { st.textContent = "Permanent lock is ON. Nobody on this list can ever be removed."; st.className = "status locked"; }
  else { const days = Math.ceil((l - new Date()) / 864e5); st.textContent = `${days} days until the list becomes permanent (${l.toLocaleDateString()})`; st.className = "status"; }
  $("birth").value = data.meta.birthDate || "";

  // reasons
  $("reasonList").innerHTML = data.reasons.map(r => `<li>${esc(r.label)}</li>`).join("");
  const sel = $("reason"), keep = sel.value;
  sel.innerHTML = data.reasons.map(r => `<option value="${r.id}">${esc(r.label)}</option>`).join("");
  if (keep) sel.value = keep;
  $("relayFor").innerHTML = data.people.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
  $("relayWrap").hidden = Number(sel.value) !== RELAY_ID;
  $("relayFor").required = !$("relayWrap").hidden;

  // people
  const q = $("search").value.toLowerCase();
  const list = data.people.filter(p => p.name.toLowerCase().includes(q) || reasonLabel(p.reasonId).toLowerCase().includes(q));
  $("count").textContent = data.people.length;
  $("people").innerHTML = list.length ? list.map(p => {
    const via = p.relayFor ? (data.people.find(x => x.id === p.relayFor) || {}).name : null;
    return `<li class="person"><div><b>${esc(p.name)}</b><span class="tag">${esc(reasonLabel(p.reasonId))}</span>
      <div class="meta">Added ${esc(p.added)}${via ? ` &middot; passed contact from ${esc(via)}` : ""}</div>
      ${p.notes ? `<div class="meta">${esc(p.notes)}</div>` : ""}</div>
      <div class="acts"><button class="ghost" data-edit="${p.id}">Edit</button>
      <button class="ghost" data-del="${p.id}" ${isLocked() ? "disabled title='Locked: removal is not allowed'" : ""}>Remove</button></div></li>`;
  }).join("") : `<li class="empty">${data.people.length ? "No matches." : "Nobody listed yet. Add the first person above."}</li>`;
}

function resetForm() {
  editingId = null;
  $("personForm").reset();
  $("formTitle").textContent = "Add a person";
  $("saveBtn").textContent = "Add to Blooklist";
  $("cancelBtn").hidden = true;
  render();
}

$("personForm").addEventListener("submit", e => {
  e.preventDefault();
  const reasonId = Number($("reason").value);
  const relayFor = reasonId === RELAY_ID ? Number($("relayFor").value) || null : null;
  const entry = { name: $("name").value.trim(), reasonId, relayFor, notes: $("notes").value.trim() };
  if (!entry.name) return;
  if (editingId) {
    Object.assign(data.people.find(p => p.id === editingId), entry);
    say(`Saved changes to ${entry.name}. Download the new people.json to keep them.`);
  } else {
    entry.id = Date.now();
    entry.added = new Date().toISOString().slice(0, 10);
    data.people.push(entry);
    say(`${entry.name} added. Download the new people.json to keep them.`);
  }
  resetForm();
});

$("people").addEventListener("click", e => {
  const ed = e.target.dataset.edit, del = e.target.dataset.del;
  if (ed) {
    const p = data.people.find(x => x.id === Number(ed));
    editingId = p.id;
    $("name").value = p.name; $("reason").value = p.reasonId; $("notes").value = p.notes || "";
    render();
    if (p.relayFor) $("relayFor").value = p.relayFor;
    $("formTitle").textContent = "Edit person";
    $("saveBtn").textContent = "Save changes";
    $("cancelBtn").hidden = false;
    $("personForm").scrollIntoView({ behavior: "smooth" });
  }
  if (del) {
    if (isLocked()) return;
    const p = data.people.find(x => x.id === Number(del));
    if (confirm(`Remove ${p.name} from the Blooklist?`)) {
      data.people = data.people.filter(x => x.id !== p.id);
      data.people.forEach(x => { if (x.relayFor === p.id) x.relayFor = null; });
      say(`${p.name} removed. Download the new people.json to keep the change.`);
      render();
    }
  }
});

$("cancelBtn").addEventListener("click", resetForm);
$("reason").addEventListener("change", render);
$("search").addEventListener("input", render);
$("birth").addEventListener("change", e => { data.meta.birthDate = e.target.value; render(); });
$("reasonForm").addEventListener("submit", e => {
  e.preventDefault();
  const label = $("newReason").value.trim();
  if (!label) return;
  data.reasons.push({ id: Math.max(0, ...data.reasons.map(r => r.id)) + 1, label });
  $("newReason").value = "";
  render();
});

$("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "people.json";
  a.click();
  URL.revokeObjectURL(a.href);
  say("Downloaded. Replace the old people.json with this one.");
});

$("importFile").addEventListener("change", e => {
  const f = e.target.files[0];
  if (!f) return;
  f.text().then(t => { applyData(JSON.parse(t)); say("Loaded " + f.name); }).catch(() => say("That file is not valid JSON."));
});

function applyData(d) {
  data = {
    meta: Object.assign({ birthDate: "", lockAge: 25 }, d.meta),
    reasons: Array.isArray(d.reasons) && d.reasons.length ? d.reasons : [...DEFAULT_REASONS],
    people: Array.isArray(d.people) ? d.people : []
  };
  render();
}

fetch("people.json").then(r => r.json()).then(applyData)
  .catch(() => { render(); say("Could not auto-load people.json (browsers block this when opening the file directly). Use 'Load a people.json'."); });
