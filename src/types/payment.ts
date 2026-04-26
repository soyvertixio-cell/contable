import type { Timestamp } from "firebase/firestore";

export type PaymentStatus = "paid" | "pending" | "overdue";
export type PaymentMethod =
  | "transferencia"
  | "efectivo"
  | "cheque"
  | "deposito"
  | "otro";
export type ServiceType = "mensualidad" | "operacion_renta" | "asesoria";

export interface Payment {
  id: string;
  clientId: string; // Relación con colección 'clients'
  companyName: string; // Denomralización para UI rápida
  receiptCode?: string; // Código único de comprobante
  amount: number;
  date: string; // ISO string: "2025-06-12"
  month: string; // "YYYY-MM": "2025-06"
  description: string; // Glosa o motivo del pago
  paymentMethod: PaymentMethod; // Tipo de pago
  serviceType: ServiceType; // Tipo de servicio
  imageUrl: string | null;       // URL de Storage (registros antiguos)
  imagePath?: string | null;      // Ruta en Firebase Storage (registros antiguos)
  imageBase64?: string | null;    // Imagen embebida en Base64 (registros nuevos)
  status: PaymentStatus;
  createdAt: Timestamp;
}

export type NewPayment = Omit<Payment, "id" | "createdAt">;

export type Tab =
  | "dashboard"
  | "clients"
  | "paymentControl"
  | "renta"
  | "honorarios"
  | "retired"
  | "vouchers"
  | "settings";

/* ── Client / Company Master Data ────────────────────────────────────────── */
export type ClientCategory = "sociedad" | "natural" | "imposiciones";
export type ClientStatus = "active" | "retired";

export interface Client {
  id: string;
  name: string;
  rut: string; // RUT Empresa
  category: ClientCategory;
  status: ClientStatus;

  // Representación Legal
  repName?: string;
  repRut?: string;

  // Claves Técnicas (Sensitive)
  keySii?: string;
  keySiiRep?: string;
  keyPrevired?: string;
  keyClaveUnica?: string;
  keyCertDigital?: string;

  // Configuración Tributaria
  ret3: boolean; // Retención 3%
  ret13: boolean; // Retención 14.5%
  hasIva: boolean;
  taxCategory?: string; // 1ra o 2da categoría

  // Información General
  address?: string;
  startDate?: string; // Inicio actividades
  activity?: string; // Giro / Actividad Económica
  activityCode?: string;

  paymentDay: number; // Día acordado de pago
  monthlyFee: number; // Mensualidad acordada

  createdAt: Timestamp;
}

export type NewClient = Omit<Client, "id" | "createdAt">;

/* ── Control types ─────────────────────────────────────────────────────────── */

export interface PaymentControl {
  id: string;
  clientId: string;
  year: number;
  months: Record<string, boolean>; // "01": true (pagado)
}

export interface MonthlyDelivery {
  id: string;
  clientId: string;
  year: number;
  month: string; // "01".."12"
  f29: boolean;
  remuneraciones: boolean;
  boleta: boolean;
  f22: boolean;
  dateSent: string | null;
}

export interface RentaOperation {
  id: string;
  clientId: string;
  year: number;
  formType: string; // "F22", "F29" etc
  expirationDate: string;
  status: "pending" | "sent" | "accepted" | "rejected";
  dateSent?: string;
}

export interface HonorariosRetencion {
  id: string;
  clientId: string;
  year: number;
  month: string;
  amount3: number;
  amount13: number;
}
