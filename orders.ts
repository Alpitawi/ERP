// app/actions/orders.ts
// Server Actions Next.js — Commandes & Paiements
"use server";

import { createServerSupabaseClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import type { SellMode, PaymentMethod } from "@/utils/supabase/database.types";

// ─── Types ────────────────────────────────────────────────────────────────────

interface CartLineInput {
  product_id: string;
  mode: SellMode;
  quantity_ordered: number;
  quantity: number;
  unit_price: number;
  discount_percent: number;
}

interface CreateOrderInput {
  tiers_id: string;
  lines: CartLineInput[];
  notes?: string;
}

// ─── Générateur de référence ─────────────────────────────────────────────────

function generateReference(prefix: string): string {
  const now = new Date();
  const year = now.getFullYear();
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `${prefix}-${year}-${rand}`;
}

// ─── Créer une commande (+ lignes) ────────────────────────────────────────────

export async function createOrder(input: CreateOrderInput) {
  const supabase = await createServerSupabaseClient();

  if (!input.tiers_id || input.lines.length === 0) {
    return { error: "Données manquantes : client ou lignes vides." };
  }

  // Calcul totaux
  const total_ht = input.lines.reduce((sum, l) => {
    const lineTotal = l.unit_price * l.quantity * (1 - l.discount_percent / 100);
    return sum + lineTotal;
  }, 0);

  const total_ttc = total_ht; // TVA à 0% par défaut — adapter si besoin

  // Créer la commande
  const { data: order, error: orderError } = await supabase
    .from("orders")
    .insert({
      reference: generateReference("CMD"),
      tiers_id: input.tiers_id,
      status: "draft",
      total_ht: parseFloat(total_ht.toFixed(2)),
      total_ttc: parseFloat(total_ttc.toFixed(2)),
      date_order: new Date().toISOString().split("T")[0],
      notes: input.notes ?? null,
    })
    .select()
    .single();

  if (orderError || !order) {
    console.error("[createOrder]", orderError);
    return { error: orderError?.message ?? "Erreur création commande." };
  }

  // Insérer les lignes
  const linesToInsert = input.lines.map(l => ({
    order_id: order.id,
    product_id: l.product_id,
    mode: l.mode,
    quantity_ordered: l.quantity_ordered,
    quantity: l.quantity,
    unit_price: l.unit_price,
    discount_percent: l.discount_percent,
  }));

  const { error: linesError } = await supabase
    .from("order_lines")
    .insert(linesToInsert);

  if (linesError) {
    // Rollback manuel de la commande
    await supabase.from("orders").delete().eq("id", order.id);
    console.error("[createOrder lines]", linesError);
    return { error: linesError.message };
  }

  revalidatePath("/ventes");
  revalidatePath("/dashboard");

  return { data: order };
}

// ─── Valider une commande (draft → validated) ─────────────────────────────────

export async function validateOrder(orderId: string) {
  if (!orderId) return { error: "ID commande manquant." };

  const supabase = await createServerSupabaseClient();

  // Vérifier que la commande est bien en draft
  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select("id, status")
    .eq("id", orderId)
    .single();

  if (fetchError || !order) return { error: "Commande introuvable." };
  if (order.status !== "draft") return { error: `Impossible de valider : statut actuel = ${order.status}.` };

  const { error } = await supabase
    .from("orders")
    .update({ status: "validated" })
    .eq("id", orderId);

  if (error) {
    console.error("[validateOrder]", error);
    return { error: error.message };
  }

  // Le trigger PostgreSQL fn_update_stock_on_validation() se déclenche ici
  revalidatePath("/ventes");
  revalidatePath("/stock");

  return { success: true };
}

// ─── Enregistrer un paiement ──────────────────────────────────────────────────

export async function addPayment(input: {
  order_id: string;
  amount_paid: number;
  payment_method: PaymentMethod;
  notes?: string;
}) {
  if (!input.order_id || input.amount_paid <= 0) {
    return { error: "Données paiement invalides." };
  }

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("payments")
    .insert({
      order_id: input.order_id,
      amount_paid: input.amount_paid,
      payment_method: input.payment_method,
      date_payment: new Date().toISOString().split("T")[0],
      notes: input.notes ?? null,
    })
    .select()
    .single();

  if (error) {
    console.error("[addPayment]", error);
    return { error: error.message };
  }

  // Vérifier si la commande est totalement réglée
  const { data: payments } = await supabase
    .from("payments")
    .select("amount_paid")
    .eq("order_id", input.order_id);

  const { data: order } = await supabase
    .from("orders")
    .select("total_ttc, status")
    .eq("id", input.order_id)
    .single();

  if (order && payments) {
    const totalPaid = payments.reduce((s, p) => s + p.amount_paid, 0);
    if (totalPaid >= order.total_ttc && order.status !== "paid") {
      await supabase
        .from("orders")
        .update({ status: "paid" })
        .eq("id", input.order_id);
    }
  }

  revalidatePath("/dettes");
  revalidatePath("/dashboard");

  return { data };
}

// ─── Ajouter une dépense ──────────────────────────────────────────────────────

export async function addExpense(input: {
  titre: string;
  montant: number;
  categorie: string;
  date_expense: string;
  description?: string;
}) {
  if (!input.titre || input.montant <= 0) {
    return { error: "Titre et montant requis." };
  }

  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("expenses")
    .insert({
      titre: input.titre,
      montant: input.montant,
      categorie: input.categorie,
      date_expense: input.date_expense,
      description: input.description ?? null,
    })
    .select()
    .single();

  if (error) {
    console.error("[addExpense]", error);
    return { error: error.message };
  }

  revalidatePath("/depenses");
  revalidatePath("/dashboard");

  return { data };
}

// ─── Récupérer les KPI financiers ─────────────────────────────────────────────

export async function getFinancialKpi() {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("v_financial_kpi")
    .select("*")
    .single();

  if (error) {
    console.error("[getFinancialKpi]", error);
    return { error: error.message };
  }

  return { data };
}

// ─── Récupérer les dettes actives ─────────────────────────────────────────────

export async function getActiveDebts() {
  const supabase = await createServerSupabaseClient();

  const { data, error } = await supabase
    .from("v_order_debts")
    .select("*")
    .gt("balance_due", 0)
    .order("date_order", { ascending: false });

  if (error) {
    console.error("[getActiveDebts]", error);
    return { error: error.message };
  }

  return { data: data ?? [] };
}
