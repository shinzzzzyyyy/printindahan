import { useState, useEffect } from "react";
import { supabase } from "./supabase";
import "./AdminPage.css";

const PASSWORD = "printindahan2024";

export default function AdminPage() {
  const [authed, setAuthed] = useState(() => sessionStorage.getItem("pi_admin") === "yes");
  const [pw, setPw] = useState("");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");

  const login = () => {
    if (pw === PASSWORD) {
      sessionStorage.setItem("pi_admin", "yes");
      setAuthed(true);
    } else {
      alert("Wrong password.");
    }
  };

  useEffect(() => {
    if (!authed) return;
    fetchOrders();

    const channel = supabase
      .channel("orders-channel")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, fetchOrders)
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [authed]);

  const fetchOrders = async () => {
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error) setOrders(data || []);
    setLoading(false);
  };

  const setStatus = async (id, status) => {
    await supabase.from("orders").update({ status }).eq("id", id);
    fetchOrders();
  };

  const deleteOrder = async (id) => {
    if (!confirm("Delete this order?")) return;
    await supabase.from("orders").delete().eq("id", id);
    fetchOrders();
  };

  const filtered = filter === "all" ? orders : orders.filter((o) => o.status === filter);

  if (!authed) {
    return (
      <div className="admin-login">
        <div className="login-card">
          <div className="logo-mark-admin">P</div>
          <h2>Admin Access</h2>
          <p>Printindahan staff only</p>
          <input
            type="password"
            placeholder="Enter password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && login()}
            autoFocus
          />
          <button className="btn-admin" onClick={login}>Enter →</button>
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div className="admin-brand">
          <div className="logo-mark-admin sm">P</div>
          <div>
            <h1>PRINTINDAHAN</h1>
            <span className="admin-badge">Admin</span>
          </div>
        </div>
        <div className="header-stats">
          <span>{orders.filter(o => o.status === "pending").length} pending</span>
          <span>{orders.length} total</span>
          <button className="btn-logout" onClick={() => { sessionStorage.removeItem("pi_admin"); setAuthed(false); }}>Logout</button>
        </div>
      </header>

      <div className="filter-tabs">
        {["all", "pending", "done"].map((f) => (
          <button key={f} className={`tab ${filter === f ? "active" : ""}`} onClick={() => setFilter(f)}>
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="loading">Loading orders…</div>
      ) : filtered.length === 0 ? (
        <div className="empty">No {filter === "all" ? "" : filter} orders yet.</div>
      ) : (
        <div className="orders-list">
          {filtered.map((order) => (
            <div className={`order-card ${order.status}`} key={order.id}>
              <div className="order-top">
                <div className="order-meta">
                  <span className="order-name">{order.name}</span>
                  {order.contact && <span className="order-contact">📞 {order.contact}</span>}
                  <span className="order-time">{formatDate(order.created_at)}</span>
                </div>
                <span className={`status-pill ${order.status}`}>
                  {order.status === "pending" ? "⏳ Pending" : "✅ Done"}
                </span>
              </div>

              <div className="order-file">
                <span className="file-icon-sm">{getFileIcon(order.file_type)}</span>
                <div className="file-details">
                  <span className="file-name-sm">{order.file_name}</span>
                  <span className="file-size-sm">{(order.file_size / 1024 / 1024).toFixed(2)} MB</span>
                </div>
              </div>

              {order.notes && (
                <div className="order-notes">
                  <span className="notes-label">Instructions:</span> {order.notes}
                </div>
              )}

              <div className="order-actions">
                <a href={order.download_url} target="_blank" rel="noreferrer" className="btn-download">
                  ↓ View / Download
                </a>
                {order.status === "pending" ? (
                  <button className="btn-done" onClick={() => setStatus(order.id, "done")}>Mark Done ✓</button>
                ) : (
                  <button className="btn-undo" onClick={() => setStatus(order.id, "pending")}>Undo</button>
                )}
                <button className="btn-delete" onClick={() => deleteOrder(order.id)}>🗑</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatDate(ts) {
  if (!ts) return "—";
  return new Date(ts).toLocaleDateString("en-PH", {
    month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
  });
}

function getFileIcon(type = "") {
  if (type.includes("pdf")) return "📄";
  if (type.includes("image")) return "🖼️";
  if (type.includes("word") || type.includes("document")) return "📝";
  return "📁";
}