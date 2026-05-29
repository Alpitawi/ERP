// utils/supabase/database.types.ts
// Types TypeScript générés manuellement depuis le schéma SQL

export type TiersType = "prospect" | "client" | "fournisseur" | "les_deux";
export type OrderStatus = "draft" | "validated" | "shipped" | "paid" | "canceled";
export type SellMode = "detail" | "wholesale";
export type PaymentMethod = "cash" | "mobile_money" | "bank";

export interface Tiers {
  id: string;
  nom: string;
  type: TiersType;
  email: string | null;
  telephone: string | null;
  adresse: string | null;
  code_client: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  reference: string;
  nom: string;
  description: string | null;
  price_sell_detail: number;
  price_sell_wholesale: number;
  wholesale_quantity: number;
  price_buy: number;
  stock_actual: number;
  stock_alert: number;
  is_service: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: string;
  reference: string;
  tiers_id: string;
  status: OrderStatus;
  total_ht: number;
  total_ttc: number;
  date_order: string;
  notes: string | null;
  created_at: string;
  updated_at: string;
  tiers?: Tiers;
  order_lines?: OrderLine[];
  payments?: Payment[];
}

export interface OrderLine {
  id: string;
  order_id: string;
  product_id: string;
  mode: SellMode;
  quantity_ordered: number;
  quantity: number;
  unit_price: number;
  discount_percent: number;
  created_at: string;
  product?: Product;
}

export interface Payment {
  id: string;
  order_id: string;
  amount_paid: number;
  payment_method: PaymentMethod;
  date_payment: string;
  notes: string | null;
  created_at: string;
}

export interface Expense {
  id: string;
  titre: string;
  montant: number;
  categorie: string;
  date_expense: string;
  description: string | null;
  created_at: string;
  updated_at: string;
}

// Views
export interface OrderDebtView {
  order_id: string;
  reference: string;
  date_order: string;
  tiers_id: string;
  client_nom: string;
  client_telephone: string | null;
  total_ttc: number;
  total_paid: number;
  balance_due: number;
}

export interface FinancialKpi {
  chiffre_affaires: number;
  cout_achat: number;
  benefice_brut: number;
  total_depenses: number;
  benefice_net: number;
}

// Supabase Database type (utilisé par les clients typés)
export type Database = {
  public: {
    Tables: {
      tiers:       { Row: Tiers;    Insert: Omit<Tiers, "id"|"created_at"|"updated_at">; Update: Partial<Tiers> };
      products:    { Row: Product;  Insert: Omit<Product, "id"|"created_at"|"updated_at">; Update: Partial<Product> };
      orders:      { Row: Order;    Insert: Omit<Order, "id"|"created_at"|"updated_at">; Update: Partial<Order> };
      order_lines: { Row: OrderLine; Insert: Omit<OrderLine, "id"|"created_at">; Update: Partial<OrderLine> };
      payments:    { Row: Payment;  Insert: Omit<Payment, "id"|"created_at">; Update: Partial<Payment> };
      expenses:    { Row: Expense;  Insert: Omit<Expense, "id"|"created_at"|"updated_at">; Update: Partial<Expense> };
    };
    Views: {
      v_order_debts:    { Row: OrderDebtView };
      v_financial_kpi:  { Row: FinancialKpi };
    };
    Functions: {};
    Enums: {
      tiers_type:     TiersType;
      order_status:   OrderStatus;
      sell_mode:      SellMode;
      payment_method: PaymentMethod;
    };
  };
};
