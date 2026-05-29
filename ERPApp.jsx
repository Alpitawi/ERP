import { useState } from "react";

// ─── Types & Mock Data ────────────────────────────────────────────────────────

const MOCK_PRODUCTS = [
  { id: "p1", reference: "PROD-001", nom: "Eau minérale 1.5L", price_sell_detail: 500, price_sell_wholesale: 10000, wholesale_quantity: 24, price_buy: 350, stock_actual: 240, stock_alert: 24, is_service: false },
  { id: "p2", reference: "PROD-002", nom: "Sucre 1kg", price_sell_detail: 800, price_sell_wholesale: 17600, wholesale_quantity: 25, price_buy: 600, stock_actual: 100, stock_alert: 10, is_service: false },
  { id: "p3", reference: "PROD-003", nom: "Huile végétale 1L", price_sell_detail: 1200, price_sell_wholesale: 26400, wholesale_quantity: 24, price_buy: 900, stock_actual: 72, stock_alert: 12, is_service: false },
  { id: "p4", reference: "PROD-004", nom: "Farine de blé 5kg", price_sell_detail: 3500, price_sell_wholesale: 78000, wholesale_quantity: 25, price_buy: 2800, stock_actual: 8, stock_alert: 5, is_service: false },
  { id: "p5", reference: "SRV-001", nom: "Livraison express", price_sell_detail: 2000, price_sell_wholesale: 2000, wholesale_quantity: 1, price_buy: 0, stock_actual: 999, stock_alert: 0, is_service: true },
];

const MOCK_TIERS = [
  { id: "t1", nom: "Jean Dupont", type: "client", telephone: "+225 07 00 00 01", code_client: "CLI-001" },
  { id: "t2", nom: "Marie Koné", type: "client", telephone: "+225 07 00 00 02", code_client: "CLI-002" },
  { id: "t3", nom: "Société ABC", type: "les_deux", telephone: "+225 07 00 00 03", code_client: "CLI-003" },
];

const MOCK_ORDERS = [
  { id: "o1", reference: "CMD-2024-001", client: "Jean Dupont", status: "validated", total_ttc: 45000, date_order: "2024-01-15", total_paid: 20000 },
  { id: "o2", reference: "CMD-2024-002", client: "Marie Koné", status: "paid", total_ttc: 28500, date_order: "2024-01-16", total_paid: 28500 },
  { id: "o3", reference: "CMD-2024-003", client: "Société ABC", status: "validated", total_ttc: 120000, date_order: "2024-01-17", total_paid: 50000 },
  { id: "o4", reference: "CMD-2024-004", client: "Jean Dupont", status: "shipped", total_ttc: 15600, date_order: "2024-01-18", total_paid: 0 },
];

const MOCK_EXPENSES = [
  { id: "e1", titre: "Loyer boutique", montant: 150000, categorie: "loyer", date_expense: "2024-01-01" },
  { id: "e2", titre: "Transport marchandises", montant: 45000, categorie: "transport", date_expense: "2024-01-10" },
  { id: "e3", titre: "Électricité", montant: 28000, categorie: "charges", date_expense: "2024-01-15" },
];

const fmt = (n) => new Intl.NumberFormat("fr-FR").format(n) + " F";

const STATUS_META = {
  draft:     { label: "Brouillon",  bg: "#3f3f46", text: "#d4d4d8" },
  validated: { label: "Validé",     bg: "#0c4a6e", text: "#bae6fd" },
  shipped:   { label: "Expédié",    bg: "#78350f", text: "#fde68a" },
  paid:      { label: "Payé",       bg: "#064e3b", text: "#6ee7b7" },
  canceled:  { label: "Annulé",     bg: "#7f1d1d", text: "#fca5a5" },
};

const calcLine = (product, mode, qty, discount) => {
  const unit_price = mode === "wholesale"
    ? +(product.price_sell_wholesale / product.wholesale_quantity).toFixed(2)
    : product.price_sell_detail;
  const quantity = mode === "wholesale" ? qty * product.wholesale_quantity : qty;
  const subtotal = unit_price * quantity * (1 - discount / 100);
  return { mode, quantity_ordered: qty, quantity, unit_price, discount_percent: discount, subtotal };
};

// ─── Shared UI ────────────────────────────────────────────────────────────────

const Badge = ({ status }) => {
  const m = STATUS_META[status] || STATUS_META.draft;
  return (
    <span style={{ background: m.bg, color: m.text, borderRadius: 999, padding: "2px 10px", fontSize: 11, fontWeight: 600, whiteSpace: "nowrap" }}>
      {m.label}
    </span>
  );
};

const Input = ({ label, ...props }) => (
  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
    {label && <label style={{ fontSize: 11, color: "#71717a", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</label>}
    <input
      {...props}
      style={{
        background: "#27272a", border: "1px solid #3f3f46", borderRadius: 8,
        padding: "8px 12px", color: "#f4f4f5", fontSize: 13, outline: "none",
        fontFamily: "inherit", width: "100%", boxSizing: "border-box",
        ...props.style
      }}
    />
  </div>
);

const Btn = ({ children, onClick, variant = "primary", style = {}, disabled = false }) => {
  const variants = {
    primary: { background: disabled ? "#27272a" : "#0ea5e9", color: disabled ? "#52525b" : "#fff" },
    success: { background: "#059669", color: "#fff" },
    danger:  { background: "#991b1b", color: "#fca5a5" },
    ghost:   { background: "#27272a", color: "#d4d4d8" },
    violet:  { background: "#7c3aed", color: "#fff" },
  };
  return (
    <button
      onClick={disabled ? undefined : onClick}
      style={{
        ...variants[variant], border: "none", borderRadius: 10, padding: "8px 16px",
        fontSize: 13, fontWeight: 600, cursor: disabled ? "not-allowed" : "pointer",
        fontFamily: "inherit", transition: "opacity 0.15s", opacity: disabled ? 0.5 : 1,
        ...style
      }}
    >
      {children}
    </button>
  );
};

const Card = ({ children, style = {} }) => (
  <div style={{ background: "#18181b", border: "1px solid #27272a", borderRadius: 16, overflow: "hidden", ...style }}>
    {children}
  </div>
);

const SectionTitle = ({ title, sub }) => (
  <div style={{ marginBottom: 16 }}>
    <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#f4f4f5", letterSpacing: "-0.02em" }}>{title}</h1>
    {sub && <p style={{ margin: "4px 0 0", fontSize: 13, color: "#71717a" }}>{sub}</p>}
  </div>
);

// ─── DASHBOARD ────────────────────────────────────────────────────────────────

function Dashboard() {
  const ca = MOCK_ORDERS.filter(o => ["validated","shipped","paid"].includes(o.status)).reduce((s, o) => s + o.total_ttc, 0);
  const coutAchat = 189600;
  const beneficeBrut = ca - coutAchat;
  const totalDepenses = MOCK_EXPENSES.reduce((s, e) => s + e.montant, 0);
  const beneficeNet = beneficeBrut - totalDepenses;
  const totalDettes = MOCK_ORDERS.reduce((s, o) => s + Math.max(0, o.total_ttc - o.total_paid), 0);
  const alertProducts = MOCK_PRODUCTS.filter(p => !p.is_service && p.stock_actual <= p.stock_alert);

  const kpis = [
    { label: "Chiffre d'affaires", value: fmt(ca), color: "#38bdf8" },
    { label: "Coût d'achat", value: fmt(coutAchat), color: "#fbbf24" },
    { label: "Bénéfice brut", value: fmt(beneficeBrut), color: "#a78bfa" },
    { label: "Dépenses totales", value: fmt(totalDepenses), color: "#f87171" },
    { label: "Bénéfice net", value: fmt(beneficeNet), color: beneficeNet >= 0 ? "#34d399" : "#f87171" },
    { label: "Dettes clients", value: fmt(totalDettes), color: "#fb923c" },
  ];

  return (
    <div>
      <SectionTitle title="Tableau de bord" sub="Vue financière consolidée" />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10, marginBottom: 20 }}>
        {kpis.map(k => (
          <div key={k.label} style={{ background: "#18181b", border: "1px solid #27272a", borderRadius: 14, padding: "14px 16px" }}>
            <p style={{ margin: 0, fontSize: 10, color: "#52525b", textTransform: "uppercase", letterSpacing: "0.08em" }}>{k.label}</p>
            <p style={{ margin: "4px 0 0", fontSize: 18, fontWeight: 700, color: k.color, fontVariantNumeric: "tabular-nums" }}>{k.value}</p>
          </div>
        ))}
      </div>

      <Card style={{ marginBottom: 16 }}>
        <div style={{ padding: "12px 16px", borderBottom: "1px solid #27272a" }}>
          <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "#a1a1aa", textTransform: "uppercase", letterSpacing: "0.08em" }}>Dernières commandes</p>
        </div>
        {MOCK_ORDERS.map((o, i) => (
          <div key={o.id} style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: i < MOCK_ORDERS.length - 1 ? "1px solid #27272a" : "none" }}>
            <div>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: "#f4f4f5" }}>{o.reference}</p>
              <p style={{ margin: "2px 0 0", fontSize: 11, color: "#71717a" }}>{o.client} · {o.date_order}</p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ fontSize: 13, fontVariantNumeric: "tabular-nums", color: "#e4e4e7" }}>{fmt(o.total_ttc)}</span>
              <Badge status={o.status} />
            </div>
          </div>
        ))}
      </Card>

      {alertProducts.length > 0 && (
        <div style={{ background: "#431407", border: "1px solid #92400e", borderRadius: 14, padding: "14px 16px" }}>
          <p style={{ margin: "0 0 8px", fontSize: 13, fontWeight: 600, color: "#fcd34d" }}>⚠️ Alertes stock ({alertProducts.length})</p>
          {alertProducts.map(p => (
            <div key={p.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 4 }}>
              <span style={{ color: "#fde68a" }}>{p.nom}</span>
              <span style={{ color: "#fbbf24", fontVariantNumeric: "tabular-nums" }}>{p.stock_actual} pcs (alerte: {p.stock_alert})</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── CAISSE (POS) ─────────────────────────────────────────────────────────────

function Caisse() {
  const [cart, setCart] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedClient, setSelectedClient] = useState(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const filtered = MOCK_PRODUCTS.filter(p =>
    p.nom.toLowerCase().includes(search.toLowerCase()) || p.reference.toLowerCase().includes(search.toLowerCase())
  );

  const addToCart = (product, mode) => {
    setCart(prev => {
      const idx = prev.findIndex(l => l.product.id === product.id && l.mode === mode);
      if (idx !== -1) {
        const updated = [...prev];
        const l = updated[idx];
        updated[idx] = { ...l, ...calcLine(product, mode, l.quantity_ordered + 1, l.discount_percent), product };
        return updated;
      }
      return [...prev, { product, ...calcLine(product, mode, 1, 0) }];
    });
    setSearch("");
  };

  const removeFromCart = (idx) => setCart(prev => prev.filter((_, i) => i !== idx));

  const updateQty = (idx, delta) => setCart(prev => {
    const updated = [...prev];
    const l = updated[idx];
    const newQty = Math.max(1, l.quantity_ordered + delta);
    updated[idx] = { ...l, ...calcLine(l.product, l.mode, newQty, l.discount_percent), product: l.product };
    return updated;
  });

  const toggleMode = (idx) => setCart(prev => {
    const updated = [...prev];
    const l = updated[idx];
    const newMode = l.mode === "detail" ? "wholesale" : "detail";
    updated[idx] = { ...l, ...calcLine(l.product, newMode, l.quantity_ordered, l.discount_percent), product: l.product };
    return updated;
  });

  const total = cart.reduce((s, l) => s + l.subtotal, 0);

  const handleValidate = () => {
    if (!selectedClient || cart.length === 0) return;
    setShowSuccess(true);
    setTimeout(() => { setCart([]); setShowSuccess(false); }, 2500);
  };

  return (
    <div>
      <SectionTitle title="Point de Vente" sub="Caisse — Gros & Détail" />

      {showSuccess && (
        <div style={{ background: "#064e3b", border: "1px solid #065f46", borderRadius: 12, padding: "12px 16px", marginBottom: 16, color: "#6ee7b7", fontWeight: 600, textAlign: "center", fontSize: 14 }}>
          ✅ Commande validée ! Stock mis à jour automatiquement.
        </div>
      )}

      {/* Client */}
      <Card style={{ padding: 14, marginBottom: 12 }}>
        <p style={{ margin: "0 0 8px", fontSize: 11, color: "#71717a", textTransform: "uppercase", letterSpacing: "0.08em" }}>Client</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {MOCK_TIERS.filter(t => ["client","les_deux"].includes(t.type)).map(t => (
            <button
              key={t.id}
              onClick={() => setSelectedClient(t)}
              style={{
                padding: "6px 14px", borderRadius: 20, fontSize: 12, fontWeight: 600,
                border: "none", cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s",
                background: selectedClient?.id === t.id ? "#0ea5e9" : "#27272a",
                color: selectedClient?.id === t.id ? "#fff" : "#a1a1aa",
              }}
            >
              {t.nom}
            </button>
          ))}
        </div>
      </Card>

      {/* Search */}
      <Card style={{ padding: 14, marginBottom: 12 }}>
        <p style={{ margin: "0 0 8px", fontSize: 11, color: "#71717a", textTransform: "uppercase", letterSpacing: "0.08em" }}>Rechercher un produit</p>
        <Input
          placeholder="Nom ou référence..."
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
        {search.length > 0 && (
          <div style={{ marginTop: 8, display: "flex", flexDirection: "column", gap: 4, maxHeight: 200, overflowY: "auto" }}>
            {filtered.map(p => (
              <div key={p.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "#27272a", borderRadius: 8, padding: "8px 12px" }}>
                <div>
                  <p style={{ margin: 0, fontSize: 13, color: "#f4f4f5" }}>{p.nom}</p>
                  <p style={{ margin: 0, fontSize: 11, color: "#71717a" }}>{p.reference} · {p.stock_actual} pcs</p>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <Btn variant="primary" onClick={() => addToCart(p, "detail")} style={{ padding: "4px 10px", fontSize: 11 }}>🛍️ Détail</Btn>
                  {!p.is_service && <Btn variant="violet" onClick={() => addToCart(p, "wholesale")} style={{ padding: "4px 10px", fontSize: 11 }}>📦 Gros</Btn>}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Cart */}
      {cart.length > 0 && (
        <Card>
          <div style={{ padding: "12px 16px", borderBottom: "1px solid #27272a" }}>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "#a1a1aa", textTransform: "uppercase", letterSpacing: "0.08em" }}>Panier — {cart.length} article{cart.length > 1 ? "s" : ""}</p>
          </div>
          {cart.map((line, idx) => (
            <div key={idx} style={{ padding: "10px 16px", borderBottom: "1px solid #27272a" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: "#f4f4f5", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{line.product.nom}</p>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4, flexWrap: "wrap" }}>
                    <button
                      onClick={() => toggleMode(idx)}
                      style={{
                        fontSize: 10, fontWeight: 600, padding: "2px 8px", borderRadius: 999, border: "none", cursor: "pointer", fontFamily: "inherit",
                        background: line.mode === "wholesale" ? "#4c1d95" : "#0c4a6e",
                        color: line.mode === "wholesale" ? "#c4b5fd" : "#bae6fd",
                      }}
                    >
                      {line.mode === "wholesale" ? "📦 Gros" : "🛍️ Détail"}
                    </button>
                    <span style={{ fontSize: 11, color: "#71717a", fontVariantNumeric: "tabular-nums" }}>{fmt(line.unit_price)}/pcs</span>
                    {line.mode === "wholesale" && (
                      <span style={{ fontSize: 10, color: "#52525b" }}>× {line.product.wholesale_quantity} pcs/ctn</span>
                    )}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 4, flexShrink: 0 }}>
                  {[{d: -1, l: "−"}, {d: 0, l: String(line.quantity_ordered), isDisplay: true}, {d: 1, l: "+"}].map((btn, bi) => (
                    btn.isDisplay
                      ? <span key={bi} style={{ fontSize: 13, color: "#f4f4f5", fontVariantNumeric: "tabular-nums", minWidth: 20, textAlign: "center" }}>{btn.l}</span>
                      : <button key={bi} onClick={() => updateQty(idx, btn.d)} style={{ width: 26, height: 26, borderRadius: 6, background: "#27272a", border: "none", color: "#d4d4d8", cursor: "pointer", fontSize: 14, display: "flex", alignItems: "center", justifyContent: "center" }}>{btn.l}</button>
                  ))}
                  <button onClick={() => removeFromCart(idx)} style={{ width: 26, height: 26, borderRadius: 6, background: "#7f1d1d", border: "none", color: "#fca5a5", cursor: "pointer", fontSize: 13, marginLeft: 2 }}>×</button>
                </div>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6 }}>
                <span style={{ fontSize: 11, color: "#52525b" }}>{line.quantity} pcs × {fmt(line.unit_price)}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: "#34d399", fontVariantNumeric: "tabular-nums" }}>{fmt(line.subtotal)}</span>
              </div>
            </div>
          ))}
          <div style={{ padding: "12px 16px", background: "#09090b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <p style={{ margin: 0, fontSize: 11, color: "#71717a" }}>Total TTC</p>
              <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#fff", fontVariantNumeric: "tabular-nums" }}>{fmt(total)}</p>
            </div>
            <Btn
              variant={selectedClient ? "success" : "ghost"}
              onClick={handleValidate}
              disabled={!selectedClient}
              style={{ padding: "10px 20px" }}
            >
              {selectedClient ? "✓ Valider" : "Choisir client"}
            </Btn>
          </div>
        </Card>
      )}

      {cart.length === 0 && !showSuccess && (
        <div style={{ textAlign: "center", padding: "40px 20px", color: "#52525b" }}>
          <p style={{ fontSize: 32, margin: "0 0 8px" }}>🛒</p>
          <p style={{ margin: 0, fontSize: 14 }}>Panier vide — cherchez un produit ci-dessus</p>
        </div>
      )}
    </div>
  );
}

// ─── STOCK ────────────────────────────────────────────────────────────────────

function Stock() {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ nom: "", reference: "", price_sell_detail: "", price_sell_wholesale: "", wholesale_quantity: "24", price_buy: "", stock_actual: "" });

  const f = (key) => ({
    value: form[key],
    onChange: e => setForm(p => ({ ...p, [key]: e.target.value }))
  });

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
        <SectionTitle title="Stock & Produits" sub={`${MOCK_PRODUCTS.length} produits enregistrés`} />
        <Btn onClick={() => setShowForm(!showForm)} style={{ marginTop: 2, flexShrink: 0 }}>+ Nouveau</Btn>
      </div>

      {showForm && (
        <Card style={{ padding: 16, marginBottom: 14 }}>
          <p style={{ margin: "0 0 12px", fontSize: 13, fontWeight: 600, color: "#e4e4e7" }}>Nouveau produit</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Input label="Nom" {...f("nom")} />
            <Input label="Référence" {...f("reference")} />
            <Input label="Prix détail (F)" type="number" {...f("price_sell_detail")} />
            <Input label="Prix carton (F)" type="number" {...f("price_sell_wholesale")} />
            <Input label="Pièces/carton" type="number" {...f("wholesale_quantity")} />
            <Input label="Prix achat (F)" type="number" {...f("price_buy")} />
            <Input label="Stock initial" type="number" {...f("stock_actual")} />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <Btn variant="success">Enregistrer</Btn>
            <Btn variant="ghost" onClick={() => setShowForm(false)}>Annuler</Btn>
          </div>
        </Card>
      )}

      <Card>
        {MOCK_PRODUCTS.map((p, i) => (
          <div key={p.id} style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: i < MOCK_PRODUCTS.length - 1 ? "1px solid #27272a" : "none" }}>
            <div>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: "#f4f4f5" }}>{p.nom}</p>
              <p style={{ margin: "2px 0 0", fontSize: 11, color: "#71717a" }}>
                {p.reference}{p.is_service ? " · Service" : ` · Détail: ${fmt(p.price_sell_detail)} · Carton: ${fmt(p.price_sell_wholesale)} (×${p.wholesale_quantity})`}
              </p>
            </div>
            <div style={{ textAlign: "right" }}>
              <span style={{ fontSize: 14, fontWeight: 700, fontVariantNumeric: "tabular-nums", color: p.is_service ? "#71717a" : p.stock_actual <= p.stock_alert ? "#f87171" : "#34d399" }}>
                {p.is_service ? "∞" : p.stock_actual}
              </span>
              {!p.is_service && <p style={{ margin: 0, fontSize: 10, color: "#52525b" }}>pcs {!p.is_service && p.stock_actual <= p.stock_alert ? "⚠️" : ""}</p>}
            </div>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ─── DETTES ───────────────────────────────────────────────────────────────────

function Dettes() {
  const [payingOrder, setPayingOrder] = useState(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("cash");
  const [extraPayments, setExtraPayments] = useState({});

  const debts = MOCK_ORDERS.filter(o => ["validated","shipped"].includes(o.status)).map(o => ({
    ...o, balance: o.total_ttc - o.total_paid - (extraPayments[o.id] || 0),
  })).filter(o => o.balance > 0);

  const handlePay = (id) => {
    const amount = parseFloat(payAmount);
    if (isNaN(amount) || amount <= 0) return;
    setExtraPayments(prev => ({ ...prev, [id]: (prev[id] || 0) + amount }));
    setPayingOrder(null);
    setPayAmount("");
  };

  return (
    <div>
      <SectionTitle title="Gestion des Dettes" sub={`${debts.length} commande${debts.length !== 1 ? "s" : ""} avec solde dû`} />

      {debts.length === 0 ? (
        <div style={{ background: "#052e16", border: "1px solid #065f46", borderRadius: 14, padding: "40px 20px", textAlign: "center" }}>
          <p style={{ margin: 0, color: "#6ee7b7", fontWeight: 600, fontSize: 15 }}>✅ Aucune dette active</p>
          <p style={{ margin: "6px 0 0", color: "#059669", fontSize: 13 }}>Tous les clients sont à jour</p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {debts.map(o => (
            <Card key={o.id}>
              <div style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <p style={{ margin: 0, fontSize: 14, fontWeight: 600, color: "#f4f4f5" }}>{o.client}</p>
                  <p style={{ margin: "2px 0 0", fontSize: 11, color: "#71717a" }}>{o.reference} · {o.date_order}</p>
                </div>
                <Badge status={o.status} />
              </div>
              <div style={{ padding: "10px 16px", background: "#09090b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ display: "flex", gap: 20 }}>
                  {[["Total", fmt(o.total_ttc), "#a1a1aa"], ["Payé", fmt(o.total_paid + (extraPayments[o.id] || 0)), "#34d399"], ["Reste", fmt(o.balance), "#f87171"]].map(([l, v, c]) => (
                    <div key={l}>
                      <p style={{ margin: 0, fontSize: 10, color: "#52525b" }}>{l}</p>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: c, fontVariantNumeric: "tabular-nums" }}>{v}</p>
                    </div>
                  ))}
                </div>
                <Btn variant="success" onClick={() => setPayingOrder(payingOrder === o.id ? null : o.id)} style={{ padding: "6px 12px", fontSize: 12 }}>+ Règlement</Btn>
              </div>
              {payingOrder === o.id && (
                <div style={{ padding: "12px 16px", borderTop: "1px solid #27272a", display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Input placeholder="Montant (F)" type="number" value={payAmount} onChange={e => setPayAmount(e.target.value)} />
                    <select value={payMethod} onChange={e => setPayMethod(e.target.value)} style={{ background: "#27272a", border: "1px solid #3f3f46", borderRadius: 8, padding: "0 8px", color: "#f4f4f5", fontSize: 12, fontFamily: "inherit", flexShrink: 0 }}>
                      <option value="cash">💵 Cash</option>
                      <option value="mobile_money">📱 Mobile</option>
                      <option value="bank">🏦 Banque</option>
                    </select>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <Btn variant="success" onClick={() => handlePay(o.id)} style={{ flex: 1 }}>Enregistrer</Btn>
                    <Btn variant="ghost" onClick={() => setPayingOrder(null)}>Annuler</Btn>
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── DÉPENSES ─────────────────────────────────────────────────────────────────

function Depenses() {
  const [expenses, setExpenses] = useState(MOCK_EXPENSES);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ titre: "", montant: "", categorie: "loyer", date_expense: "2024-01-20" });
  const total = expenses.reduce((s, e) => s + e.montant, 0);
  const cats = ["loyer","transport","charges","salaires","marketing","fournitures","autre"];

  const handleAdd = () => {
    if (!form.titre || !form.montant) return;
    setExpenses(prev => [{ id: `e${Date.now()}`, titre: form.titre, montant: parseFloat(form.montant), categorie: form.categorie, date_expense: form.date_expense }, ...prev]);
    setForm({ titre: "", montant: "", categorie: "loyer", date_expense: "2024-01-20" });
    setShowForm(false);
  };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#f4f4f5", letterSpacing: "-0.02em" }}>Dépenses</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "#71717a" }}>Total : <span style={{ color: "#f87171", fontVariantNumeric: "tabular-nums" }}>{fmt(total)}</span></p>
        </div>
        <Btn onClick={() => setShowForm(!showForm)} style={{ marginTop: 2, flexShrink: 0 }}>+ Nouvelle</Btn>
      </div>

      {showForm && (
        <Card style={{ padding: 16, marginBottom: 14 }}>
          <p style={{ margin: "0 0 12px", fontSize: 13, fontWeight: 600, color: "#e4e4e7" }}>Nouvelle dépense</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div style={{ gridColumn: "1 / -1" }}>
              <Input label="Titre" value={form.titre} onChange={e => setForm(p => ({ ...p, titre: e.target.value }))} />
            </div>
            <Input label="Montant (F)" type="number" value={form.montant} onChange={e => setForm(p => ({ ...p, montant: e.target.value }))} />
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <label style={{ fontSize: 11, color: "#71717a", textTransform: "uppercase", letterSpacing: "0.05em" }}>Catégorie</label>
              <select value={form.categorie} onChange={e => setForm(p => ({ ...p, categorie: e.target.value }))}
                style={{ background: "#27272a", border: "1px solid #3f3f46", borderRadius: 8, padding: "8px 12px", color: "#f4f4f5", fontSize: 13, fontFamily: "inherit" }}>
                {cats.map(c => <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>)}
              </select>
            </div>
            <Input label="Date" type="date" value={form.date_expense} onChange={e => setForm(p => ({ ...p, date_expense: e.target.value }))} />
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <Btn variant="success" onClick={handleAdd}>Enregistrer</Btn>
            <Btn variant="ghost" onClick={() => setShowForm(false)}>Annuler</Btn>
          </div>
        </Card>
      )}

      <Card>
        {expenses.map((e, i) => (
          <div key={e.id} style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: i < expenses.length - 1 ? "1px solid #27272a" : "none" }}>
            <div>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: "#f4f4f5" }}>{e.titre}</p>
              <p style={{ margin: "2px 0 0", fontSize: 11, color: "#71717a" }}>{e.categorie} · {e.date_expense}</p>
            </div>
            <span style={{ fontSize: 14, fontWeight: 700, color: "#f87171", fontVariantNumeric: "tabular-nums" }}>{fmt(e.montant)}</span>
          </div>
        ))}
      </Card>
    </div>
  );
}

// ─── TIERS ────────────────────────────────────────────────────────────────────

function TiersSection() {
  const [showForm, setShowForm] = useState(false);
  const TYPE_LABELS = { prospect: "Prospect", client: "Client", fournisseur: "Fournisseur", les_deux: "Client & Fournisseur" };
  const TYPE_COLORS = { prospect: ["#27272a","#a1a1aa"], client: ["#0c4a6e","#bae6fd"], fournisseur: ["#4a1d96","#c4b5fd"], les_deux: ["#064e3b","#6ee7b7"] };

  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
        <SectionTitle title="Tiers" sub="Clients, Fournisseurs & Prospects" />
        <Btn onClick={() => setShowForm(!showForm)} style={{ marginTop: 2, flexShrink: 0 }}>+ Nouveau</Btn>
      </div>

      {showForm && (
        <Card style={{ padding: 16, marginBottom: 14 }}>
          <p style={{ margin: "0 0 12px", fontSize: 13, fontWeight: 600, color: "#e4e4e7" }}>Nouveau tiers</p>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            {["Nom", "Email", "Téléphone", "Adresse", "Code client"].map(l => <Input key={l} label={l} />)}
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              <label style={{ fontSize: 11, color: "#71717a", textTransform: "uppercase", letterSpacing: "0.05em" }}>Type</label>
              <select style={{ background: "#27272a", border: "1px solid #3f3f46", borderRadius: 8, padding: "8px 12px", color: "#f4f4f5", fontSize: 13, fontFamily: "inherit" }}>
                {Object.keys(TYPE_LABELS).map(k => <option key={k} value={k}>{TYPE_LABELS[k]}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
            <Btn variant="success">Enregistrer</Btn>
            <Btn variant="ghost" onClick={() => setShowForm(false)}>Annuler</Btn>
          </div>
        </Card>
      )}

      <Card>
        {MOCK_TIERS.map((t, i) => {
          const [bg, tc] = TYPE_COLORS[t.type];
          return (
            <div key={t.id} style={{ padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: i < MOCK_TIERS.length - 1 ? "1px solid #27272a" : "none" }}>
              <div>
                <p style={{ margin: 0, fontSize: 13, fontWeight: 500, color: "#f4f4f5" }}>{t.nom}</p>
                <p style={{ margin: "2px 0 0", fontSize: 11, color: "#71717a" }}>{t.code_client} · {t.telephone}</p>
              </div>
              <span style={{ fontSize: 11, fontWeight: 600, padding: "2px 10px", borderRadius: 999, background: bg, color: tc, whiteSpace: "nowrap" }}>{TYPE_LABELS[t.type]}</span>
            </div>
          );
        })}
      </Card>
    </div>
  );
}

// ─── APP ROOT ─────────────────────────────────────────────────────────────────

const NAV = [
  { id: "dashboard", label: "Dashboard", icon: "📊" },
  { id: "caisse",    label: "Caisse",    icon: "🛒" },
  { id: "stock",     label: "Stock",     icon: "📦" },
  { id: "tiers",     label: "Tiers",     icon: "👥" },
  { id: "dettes",    label: "Dettes",    icon: "💳" },
  { id: "depenses",  label: "Dépenses",  icon: "💸" },
];

export default function ERPApp() {
  const [section, setSection] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const SECTIONS = { dashboard: <Dashboard />, caisse: <Caisse />, stock: <Stock />, tiers: <TiersSection />, dettes: <Dettes />, depenses: <Depenses /> };

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#09090b", fontFamily: "'DM Mono', 'Fira Code', 'Courier New', monospace", color: "#f4f4f5" }}>
      {/* Sidebar overlay (mobile) */}
      {sidebarOpen && (
        <div onClick={() => setSidebarOpen(false)} style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 20 }} />
      )}

      {/* Sidebar */}
      <aside style={{
        width: 210, background: "#111113", borderRight: "1px solid #27272a", display: "flex", flexDirection: "column",
        position: "fixed", top: 0, left: 0, bottom: 0, zIndex: 30,
        transform: sidebarOpen ? "translateX(0)" : "translateX(-100%)",
        transition: "transform 0.2s ease",
      }}>
        {/* Logo */}
        <div style={{ padding: "20px 18px 16px", borderBottom: "1px solid #27272a" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: "linear-gradient(135deg, #0ea5e9, #6366f1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, color: "#fff" }}>E</div>
            <span style={{ fontSize: 17, fontWeight: 700, color: "#f4f4f5", letterSpacing: "-0.02em" }}>ERP Pro</span>
          </div>
          <p style={{ margin: 0, fontSize: 10, color: "#52525b", letterSpacing: "0.05em" }}>GESTION COMMERCIALE</p>
        </div>

        <nav style={{ flex: 1, padding: "10px 8px", display: "flex", flexDirection: "column", gap: 2 }}>
          {NAV.map(item => (
            <button
              key={item.id}
              onClick={() => { setSection(item.id); setSidebarOpen(false); }}
              style={{
                display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 10,
                border: "none", cursor: "pointer", fontFamily: "inherit", fontSize: 13, fontWeight: 500,
                transition: "all 0.12s", textAlign: "left",
                background: section === item.id ? "rgba(14,165,233,0.1)" : "transparent",
                color: section === item.id ? "#38bdf8" : "#71717a",
                outline: section === item.id ? "1px solid rgba(14,165,233,0.2)" : "none",
              }}
            >
              <span style={{ fontSize: 16 }}>{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div style={{ padding: "12px 18px", borderTop: "1px solid #27272a" }}>
          <p style={{ margin: 0, fontSize: 10, color: "#3f3f46" }}>v1.0.0 · Supabase + Next.js</p>
        </div>
      </aside>

      {/* Hidden sidebar spacer on desktop would go here */}
      <div style={{ width: 210, flexShrink: 0 }} />

      {/* Main content */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0, marginLeft: -210 }}>
        {/* Top bar */}
        <header style={{ position: "sticky", top: 0, background: "rgba(9,9,11,0.95)", backdropFilter: "blur(8px)", borderBottom: "1px solid #27272a", padding: "12px 16px", display: "flex", alignItems: "center", gap: 10, zIndex: 10 }}>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            style={{ width: 32, height: 32, borderRadius: 8, background: "#18181b", border: "1px solid #27272a", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}
          >
            <svg width="14" height="14" fill="none" stroke="#a1a1aa" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M3 6h18M3 12h18M3 18h18" strokeLinecap="round" />
            </svg>
          </button>
          <span style={{ fontSize: 14, fontWeight: 600, color: "#e4e4e7" }}>
            {NAV.find(n => n.id === section)?.icon} {NAV.find(n => n.id === section)?.label}
          </span>
          <div style={{ flex: 1 }} />
          <div style={{ width: 28, height: 28, borderRadius: "50%", background: "linear-gradient(135deg, #0ea5e9, #6366f1)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, color: "#fff", fontWeight: 700 }}>U</div>
        </header>

        <main style={{ flex: 1, padding: "20px 16px", maxWidth: 680, width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
          {SECTIONS[section]}
        </main>
      </div>
    </div>
  );
}
