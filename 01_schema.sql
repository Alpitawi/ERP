-- ============================================================
-- ERP COMPLET - SCRIPT SQL SUPABASE
-- À coller dans l'éditeur SQL de Supabase
-- ============================================================

-- Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- ENUMS
-- ============================================================

CREATE TYPE tiers_type AS ENUM ('prospect', 'client', 'fournisseur', 'les_deux');
CREATE TYPE order_status AS ENUM ('draft', 'validated', 'shipped', 'paid', 'canceled');
CREATE TYPE sell_mode AS ENUM ('detail', 'wholesale');
CREATE TYPE payment_method AS ENUM ('cash', 'mobile_money', 'bank');

-- ============================================================
-- TABLE : tiers
-- ============================================================

CREATE TABLE IF NOT EXISTS tiers (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nom           TEXT NOT NULL,
  type          tiers_type NOT NULL DEFAULT 'client',
  email         TEXT,
  telephone     TEXT,
  adresse       TEXT,
  code_client   TEXT UNIQUE NOT NULL,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE : products
-- ============================================================

CREATE TABLE IF NOT EXISTS products (
  id                   UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reference            TEXT UNIQUE NOT NULL,
  nom                  TEXT NOT NULL,
  description          TEXT,
  price_sell_detail    NUMERIC(15,2) NOT NULL DEFAULT 0,
  price_sell_wholesale NUMERIC(15,2) NOT NULL DEFAULT 0,
  wholesale_quantity   INTEGER NOT NULL DEFAULT 1,   -- nbre de pièces par carton
  price_buy            NUMERIC(15,2) NOT NULL DEFAULT 0,
  stock_actual         INTEGER NOT NULL DEFAULT 0,   -- en pièces
  stock_alert          INTEGER NOT NULL DEFAULT 5,
  is_service           BOOLEAN NOT NULL DEFAULT FALSE,
  is_active            BOOLEAN NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE : orders
-- ============================================================

CREATE TABLE IF NOT EXISTS orders (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reference   TEXT UNIQUE NOT NULL,
  tiers_id    UUID NOT NULL REFERENCES tiers(id) ON DELETE RESTRICT,
  status      order_status NOT NULL DEFAULT 'draft',
  total_ht    NUMERIC(15,2) NOT NULL DEFAULT 0,
  total_ttc   NUMERIC(15,2) NOT NULL DEFAULT 0,
  date_order  DATE NOT NULL DEFAULT CURRENT_DATE,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE : order_lines
-- ============================================================

CREATE TABLE IF NOT EXISTS order_lines (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id          UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id        UUID NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  mode              sell_mode NOT NULL DEFAULT 'detail',
  quantity_ordered  INTEGER NOT NULL DEFAULT 1,   -- quantité saisie (pièces ou cartons)
  quantity          INTEGER NOT NULL DEFAULT 1,   -- quantité totale en pièces
  unit_price        NUMERIC(15,2) NOT NULL DEFAULT 0, -- prix unitaire pièce
  discount_percent  NUMERIC(5,2) NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE : payments
-- ============================================================

CREATE TABLE IF NOT EXISTS payments (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  order_id        UUID NOT NULL REFERENCES orders(id) ON DELETE RESTRICT,
  amount_paid     NUMERIC(15,2) NOT NULL,
  payment_method  payment_method NOT NULL DEFAULT 'cash',
  date_payment    DATE NOT NULL DEFAULT CURRENT_DATE,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- TABLE : expenses
-- ============================================================

CREATE TABLE IF NOT EXISTS expenses (
  id            UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  titre         TEXT NOT NULL,
  montant       NUMERIC(15,2) NOT NULL,
  categorie     TEXT NOT NULL DEFAULT 'autre',
  date_expense  DATE NOT NULL DEFAULT CURRENT_DATE,
  description   TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- INDEXES
-- ============================================================

CREATE INDEX idx_orders_tiers_id   ON orders(tiers_id);
CREATE INDEX idx_orders_status     ON orders(status);
CREATE INDEX idx_order_lines_order ON order_lines(order_id);
CREATE INDEX idx_payments_order    ON payments(order_id);
CREATE INDEX idx_expenses_date     ON expenses(date_expense);

-- ============================================================
-- TRIGGER : Mise à jour stock lors de la validation commande
-- (draft -> validated uniquement)
-- ============================================================

CREATE OR REPLACE FUNCTION fn_update_stock_on_validation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Déclencher UNIQUEMENT quand le statut passe de 'draft' à 'validated'
  IF OLD.status = 'draft' AND NEW.status = 'validated' THEN
    UPDATE products p
    SET
      stock_actual = p.stock_actual - ol.quantity,
      updated_at   = NOW()
    FROM order_lines ol
    WHERE ol.order_id  = NEW.id
      AND ol.product_id = p.id
      AND p.is_service  = FALSE; -- ne pas déduire le stock pour les services
  END IF;

  -- Annulation d'une commande validée : on remet le stock
  IF OLD.status = 'validated' AND NEW.status = 'canceled' THEN
    UPDATE products p
    SET
      stock_actual = p.stock_actual + ol.quantity,
      updated_at   = NOW()
    FROM order_lines ol
    WHERE ol.order_id  = NEW.id
      AND ol.product_id = p.id
      AND p.is_service  = FALSE;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_update_stock_on_validation
AFTER UPDATE OF status ON orders
FOR EACH ROW
EXECUTE FUNCTION fn_update_stock_on_validation();

-- ============================================================
-- TRIGGER : updated_at automatique
-- ============================================================

CREATE OR REPLACE FUNCTION fn_set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_tiers_updated_at
  BEFORE UPDATE ON tiers
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION fn_set_updated_at();

-- ============================================================
-- VIEWS (utiles pour le dashboard)
-- ============================================================

-- Vue : dette par commande
CREATE OR REPLACE VIEW v_order_debts AS
SELECT
  o.id                                             AS order_id,
  o.reference,
  o.date_order,
  t.id                                             AS tiers_id,
  t.nom                                            AS client_nom,
  t.telephone                                      AS client_telephone,
  o.total_ttc,
  COALESCE(SUM(p.amount_paid), 0)                  AS total_paid,
  o.total_ttc - COALESCE(SUM(p.amount_paid), 0)   AS balance_due
FROM orders o
JOIN tiers t ON t.id = o.tiers_id
LEFT JOIN payments p ON p.order_id = o.id
WHERE o.status IN ('validated', 'shipped')
GROUP BY o.id, o.reference, o.date_order, t.id, t.nom, t.telephone, o.total_ttc;

-- Vue : KPI financiers (toutes périodes)
CREATE OR REPLACE VIEW v_financial_kpi AS
SELECT
  -- Chiffre d'affaires
  COALESCE(SUM(o.total_ttc), 0)                               AS chiffre_affaires,
  -- Coût d'achat du stock vendu
  COALESCE(SUM(ol.quantity * pr.price_buy), 0)                AS cout_achat,
  -- Bénéfice brut
  COALESCE(SUM(o.total_ttc), 0)
    - COALESCE(SUM(ol.quantity * pr.price_buy), 0)            AS benefice_brut,
  -- Total dépenses (sous-requête)
  (SELECT COALESCE(SUM(montant), 0) FROM expenses)            AS total_depenses,
  -- Bénéfice net
  ( COALESCE(SUM(o.total_ttc), 0)
    - COALESCE(SUM(ol.quantity * pr.price_buy), 0) )
    - (SELECT COALESCE(SUM(montant), 0) FROM expenses)        AS benefice_net
FROM orders o
JOIN order_lines ol ON ol.order_id = o.id
JOIN products pr    ON pr.id = ol.product_id
WHERE o.status IN ('validated', 'shipped', 'paid')
  AND pr.is_service = FALSE;

-- ============================================================
-- RLS (Row Level Security)
-- ============================================================

ALTER TABLE tiers      ENABLE ROW LEVEL SECURITY;
ALTER TABLE products   ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders     ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_lines ENABLE ROW LEVEL SECURITY;
ALTER TABLE payments   ENABLE ROW LEVEL SECURITY;
ALTER TABLE expenses   ENABLE ROW LEVEL SECURITY;

-- Politique : accès complet aux utilisateurs authentifiés
-- (adapte selon tes rôles)
CREATE POLICY "auth_full_access" ON tiers
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "auth_full_access" ON products
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "auth_full_access" ON orders
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "auth_full_access" ON order_lines
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "auth_full_access" ON payments
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

CREATE POLICY "auth_full_access" ON expenses
  FOR ALL TO authenticated USING (TRUE) WITH CHECK (TRUE);

-- ============================================================
-- DONNÉES DE TEST (facultatif)
-- ============================================================

INSERT INTO tiers (nom, type, email, telephone, code_client)
VALUES
  ('Jean Dupont', 'client', 'jean@exemple.com', '+225 07 00 00 01', 'CLI-001'),
  ('Marie Koné',  'client', 'marie@exemple.com', '+225 07 00 00 02', 'CLI-002'),
  ('Fournisseur ABC', 'fournisseur', 'abc@fournisseur.com', '+225 07 00 00 03', 'FOU-001');

INSERT INTO products (reference, nom, description, price_sell_detail, price_sell_wholesale, wholesale_quantity, price_buy, stock_actual, stock_alert)
VALUES
  ('PROD-001', 'Eau minérale 1.5L',   'Bouteille d''eau 1.5L',   500,  10000, 24, 350,  240, 24),
  ('PROD-002', 'Sucre 1kg',            'Sachet sucre 1kg',        800,  17600, 25, 600,  100, 10),
  ('PROD-003', 'Huile végétale 1L',   'Bidon huile 1L',          1200, 26400, 24, 900,   72, 12);
