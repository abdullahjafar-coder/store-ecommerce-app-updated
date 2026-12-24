// Paste your Supabase Project URL and anon (public) key here. Never use the service_role key.
const URL_ = "kbyphyoguxffxasuqlrr", KEY = "sb_publishable_fhZ9yNKhdqx5li3J5ynZgQ_eq0krxDz";
const view = document.getElementById("view");
if (URL_.startsWith("PASTE")) view.textContent = "Setup needed: add your Supabase URL and key in app.js.";
const db = URL_.startsWith("PASTE") ? null : supabase.createClient(URL_, KEY);
const toast = m => { const t = document.getElementById("msg"); t.textContent = m; t.className = "show"; setTimeout(() => t.className = "", 3000); };
let me, tab = "dash";
const esc = t => String(t ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rs = n => "Rs " + Number(n).toLocaleString("en-PK");
const check = r => { if (r.error) throw r.error; return r.data; };
const panel = (h, b) => `<section class="panel"><div class="panel-head"><h3>${h}</h3></div><div class="wide">${b}</div></section>`;
const btn = (act, id, text) => `<button class="btn secondary" data-act="${act}" data-id="${id}">${text}</button>`;
const table = (heads, rows) => `<table><tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr>${rows.join("")}</table>`;

async function render() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) {
    view.innerHTML = `<form id="auth" class="panel box"><h2>Store login</h2><input name="email" type="email" placeholder="Email" required><input name="password" type="password" placeholder="Password (min 6)" minlength="6" required><button class="btn" value="in">Sign in</button> <button class="btn secondary" value="up">Sign up</button></form>`;
    return;
  }
  me = check(await db.from("profiles").select().eq("id", session.user.id).single());
  const banned = me.banned_until && new Date(me.banned_until) > new Date();
  if (banned || !me.approved) {
    view.innerHTML = `<div class="panel box"><h3>${banned ? "Your account is banned" : "Waiting for admin approval"}</h3>${btn("out", 0, "Sign out")}</div>`;
    return;
  }
  const nav = `<nav>${btn("tab", "dash", "Dashboard")}${btn("tab", "products", "Products")}${me.role === "admin" ? btn("tab", "admin", "Control panel") : ""}${btn("out", 0, "Sign out")}</nav><p>${esc(me.email)}</p>`;
  if (tab === "admin" && me.role === "admin") {
    const users = check(await db.from("profiles").select().order("email"));
    view.innerHTML = nav + panel(`Users (${users.length})`, table(["Email", "Status", "Actions"], users.map(u => {
      const b = u.banned_until && new Date(u.banned_until) > new Date();
      const status = b ? "Banned" : u.approved ? "Active" : "Pending";
      const acts = u.id === me.id ? "You" : (u.approved ? "" : btn("approve", u.id, "Approve")) + (b ? btn("unban", u.id, "Unban") : btn("temp", u.id, "Ban for days") + btn("ban", u.id, "Ban")) + btn("edit", u.id, "Edit role") + btn("del", u.id, "Delete");
      return `<tr><td>${esc(u.email)}</td><td>${status}</td><td>${acts}</td></tr>`;
    })));
    return;
  }
  const products = check(await db.from("products").select().order("id"));
  if (tab === "products") {
    view.innerHTML = nav + panel("Add product", `<form id="add" class="form-grid"><input name="name" placeholder="Name" required><input name="cost" type="number" min="0" placeholder="Cost price" required><input name="price" type="number" min="0" placeholder="Sell price" required><input name="stock" type="number" min="0" placeholder="Stock" required><button class="btn">Add</button></form>`)
      + panel("Record a sale", `<form id="sell" class="form-grid"><select name="pid" required>${products.map(p => `<option value="${p.id}">${esc(p.name)} (${p.stock})</option>`).join("")}</select><input name="n" type="number" min="1" value="1" required><select name="pay"><option>Cash</option><option>EasyPaisa</option><option>Card</option></select><button class="btn">Sell</button></form>`)
      + panel("My products", table(["Name", "Cost", "Price", "Stock", ""], products.map(p => `<tr><td>${esc(p.name)}</td><td>${rs(p.cost)}</td><td>${rs(p.price)}</td><td>${p.stock}</td><td>${btn("price", p.id, "Edit price")}${btn("remove", p.id, "Delete")}</td></tr>`)));
    return;
  }
  const sales = check(await db.from("sales").select().order("created_at"));
  const sum = k => sales.reduce((s, x) => s + Number(x[k]), 0);
  const stat = (l, v) => `<article class="stat-card hover"><div>${l}</div><div class="stat-value">${v}</div></article>`;
  view.innerHTML = nav + `<div class="stats-grid">${stat("Sales", rs(sum("total")))}${stat("Profit", rs(sum("profit")))}${stat("Orders", sales.length)}${stat("Products", products.length)}</div>`
    + panel("Sales and profit by day", `<canvas id="c1"></canvas>`) + panel("Payments by method", `<div style="max-width:320px"><canvas id="c2"></canvas></div>`);
  const days = {}, pays = {};
  for (const s of sales) {
    const d = new Date(s.created_at).toLocaleDateString("en-PK");
    days[d] ??= [0, 0]; days[d][0] += Number(s.total); days[d][1] += Number(s.profit);
    pays[s.method] = (pays[s.method] || 0) + Number(s.total);
  }
  new Chart(document.getElementById("c1"), { type: "bar", data: { labels: Object.keys(days), datasets: ["Sales", "Profit"].map((label, i) => ({ label, data: Object.values(days).map(v => v[i]), backgroundColor: ["#4f46e5", "#10b981"][i], borderRadius: 8 })) } });
  new Chart(document.getElementById("c2"), { type: "doughnut", data: { labels: Object.keys(pays), datasets: [{ data: Object.values(pays), backgroundColor: ["#4f46e5", "#10b981", "#f59e0b"], hoverOffset: 12 }] } });
}
const run = async fn => { try { await fn(); await render(); } catch (e) { toast(e.message); } };

view.addEventListener("submit", e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target)), id = e.target.id;
  run(async () => {
    if (id === "auth") {
      const d = check(await (e.submitter?.value === "up" ? db.auth.signUp(f) : db.auth.signInWithPassword(f)));
      if (!d.session) toast("Check your email to confirm your account.");
      return;
    }
    if (id === "add") check(await db.from("products").insert(f));
    if (id === "sell") check(await db.rpc("sell", f));
    if (id !== "auth") toast("Saved successfully");
  });
});
view.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  const { act, id } = b.dataset;
  const user = async v => check(await db.from("profiles").update(v).eq("id", id));
  run(async () => {
    if (act === "tab") tab = id;
    if (act === "out") { tab = "dash"; await db.auth.signOut(); }
    if (act === "approve") await user({ approved: true });
    if (act === "ban") await user({ banned_until: "9999-12-31" });
    if (act === "unban") await user({ banned_until: null });
    if (act === "temp") { const d = Number(prompt("Ban for how many days?")); if (d > 0) await user({ banned_until: new Date(Date.now() + d * 864e5).toISOString() }); }
    if (act === "edit") { const role = prompt("Role: user or admin"); if (["user", "admin"].includes(role)) await user({ role }); }
    if (act === "del" && confirm("Delete this account and all its data?")) check(await db.rpc("admin_delete", { uid: id }));
    if (act === "price") { const v = prompt("New sell price"); if (v) check(await db.from("products").update({ price: Number(v) }).eq("id", id)); }
    if (act === "remove" && confirm("Delete product?")) check(await db.from("products").delete().eq("id", id));
  });
});
if (db) run(async () => {});
