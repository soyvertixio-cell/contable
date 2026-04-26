import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  collection,
  query,
  getDocs,
  orderBy,
  deleteDoc,
  doc,
  updateDoc,
} from "firebase/firestore";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { db } from "../firebase";
import type { Payment, PaymentMethod, ServiceType, PaymentStatus } from "../types/payment";

/* ── Types ── */
interface ReportFilters {
  empresa: string;
  año: string;
  mes: string;
  desde: string;
  hasta: string;
}

interface ReportPayment extends Payment {
  tipoPago?: string;
  periodoMes?: string;
  periodoAño?: string;
}

/* ── Helpers ── */
const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

const fmt = (n: number) =>
  new Intl.NumberFormat("es-CL", {
    style: "currency",
    currency: "CLP",
    maximumFractionDigits: 0,
  }).format(n);

const currentYear = new Date().getFullYear();
const YEARS = Array.from({ length: 5 }, (_, i) => String(currentYear - i));


/* ── PDF Reporte General ── */
function generatePDF(payments: ReportPayment[], filters: ReportFilters) {

  const total = payments.reduce((s, p) => s + p.amount, 0);
  const empresas = [...new Set(payments.map((p) => p.companyName))];
  const fechaReporte = new Date().toLocaleDateString("es-CL", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const periodoLabel =
    filters.mes !== "todos"
      ? `${MESES[parseInt(filters.mes) - 1]} ${filters.año}`
      : filters.año !== "todos"
        ? `Año ${filters.año}`
        : "Todos los períodos";

  const doc = new jsPDF({ unit: "pt", format: "letter" }) as any;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text("Reporte de Pagos", pageWidth / 2, 50, { align: "center" });

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(`Generado: ${fechaReporte}`, margin, 78);
  doc.text(`Período: ${periodoLabel}`, margin, 94);
  if (filters.empresa !== "todas") {
    doc.text(`Empresa: ${filters.empresa}`, margin, 110);
  }

  doc.setFontSize(11);
  doc.text(`Monto Total: ${fmt(total)}`, margin, 136);
  doc.text(`Total Pagos: ${payments.length}`, margin + 220, 136);
  doc.text(`Empresas: ${empresas.length}`, margin + 360, 136);

  const rows = payments.map((p) => {
    const fecha = new Date(p.date + "T00:00:00");
    const fechaFmt = fecha.toLocaleDateString("es-CL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const mes = MESES[parseInt(p.month.split("-")[1]) - 1];
    const año = p.month.split("-")[0];
    const statusLabel =
      p.status === "paid"
        ? "Confirmado / Pagado"
        : p.status === "pending"
          ? "Pendiente"
          : "Vencido";

    return [
      p.companyName,
      p.receiptCode ?? p.id.slice(0, 8).toUpperCase(),
      fmt(p.amount),
      fechaFmt,
      mes,
      año,
      p.paymentMethod ?? "Transferencia",
      p.serviceType === "mensualidad"
        ? "Mensualidad"
        : p.serviceType === "operacion_renta"
          ? "Operación Renta"
          : "Asesoría",
      statusLabel,
    ];
  });

  autoTable(doc, {
    startY: 160,
    head: [
      [
        "Empresa",
        "Código",
        "Monto",
        "Fecha",
        "Mes",
        "Año",
        "Tipo de Pago",
        "Tipo de Servicio",
        "Estado",
      ],
    ],
    body: rows,
    theme: "striped",
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 5,
      textColor: [26, 35, 50],
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [10, 15, 26],
      textColor: 255,
      halign: "left",
    },
    alternateRowStyles: {
      fillColor: [245, 250, 255],
    },
    columnStyles: {
      2: { halign: "right" },
      3: { halign: "left" },
      4: { halign: "left" },
      5: { halign: "left" },
      6: { halign: "left" },
      7: { halign: "left" },
      8: { halign: "left" },
    },
    margin: { left: margin, right: margin },
  });

  const pdfBlob = doc.output("blob");
  const pdfUrl = URL.createObjectURL(pdfBlob);
  const win = window.open(pdfUrl, "_blank");
  if (!win) {
    alert(
      "No se pudo abrir la vista previa del PDF. Revisa la configuración de ventanas emergentes.",
    );
    return;
  }

  setTimeout(() => URL.revokeObjectURL(pdfUrl), 60000);
}

/* ── PDF Comprobante Individual ── */
function generateReceiptPDF(payment: ReportPayment, imageSrc: string | null) {
  const doc = new jsPDF({ unit: "pt", format: "letter" }) as any;
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 50;
  const contentWidth = pageWidth - margin * 2;
  let y = 60;

  // ── Encabezado ──────────────────────────────────────────────────
  doc.setFillColor(10, 15, 26);
  doc.roundedRect(margin, y - 24, contentWidth, 56, 8, 8, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(255, 255, 255);
  doc.text("Comprobante de Pago", pageWidth / 2, y + 4, { align: "center" });
  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(
    `Código: ${payment.receiptCode ?? payment.id.slice(0, 8).toUpperCase()}`,
    pageWidth / 2,
    y + 20,
    { align: "center" },
  );
  y += 56;

  // ── Datos del pago ───────────────────────────────────────────────
  y += 24;
  doc.setTextColor(30, 30, 30);

  const fields = [
    ["Empresa", payment.companyName],
    ["Monto Recibido", fmt(payment.amount)],
    [
      "Fecha del Pago",
      new Date(payment.date + "T00:00:00").toLocaleDateString("es-CL"),
    ],
    [
      "Período",
      `${MESES[parseInt(payment.month.split("-")[1]) - 1]} ${payment.month.split("-")[0]}`,
    ],
    ["Tipo de Pago", payment.paymentMethod ?? "Transferencia"],
    [
      "Tipo de Servicio",
      payment.serviceType === "mensualidad"
        ? "Mensualidad"
        : payment.serviceType === "operacion_renta"
          ? "Operación Renta"
          : "Asesoría",
    ],
    [
      "Estado",
      payment.status === "paid"
        ? "Confirmado / Pagado"
        : payment.status === "pending"
          ? "Pendiente"
          : "Vencido",
    ],
    ["Descripción", payment.description || "Sin descripción"],
  ];

  const colW = contentWidth / 2 - 8;
  fields.forEach(([label, value], i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const fx = margin + col * (colW + 16);
    const fy = y + row * 58;

    doc.setFillColor(248, 250, 252);
    doc.roundedRect(fx, fy, colW, 48, 6, 6, "F");
    doc.setDrawColor(225, 230, 235);
    doc.roundedRect(fx, fy, colW, 48, 6, 6, "S");

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(label.toUpperCase(), fx + 10, fy + 14);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(17, 24, 39);
    doc.text(String(value), fx + 10, fy + 32);
  });

  y += Math.ceil(fields.length / 2) * 58 + 20;

  // ── Imagen del comprobante ───────────────────────────────────────
  if (imageSrc && imageSrc.startsWith("data:image")) {
    y += 16;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.setTextColor(30, 30, 30);
    doc.text("Imagen adjunta", margin, y);
    y += 14;

    // Calcular dimensiones manteniendo aspect ratio dentro del ancho disponible
    const maxImgWidth = contentWidth;
    const maxImgHeight = 260;

    try {
      // Crear imagen temporal para obtener dimensiones reales
      const tmpImg = new Image();
      tmpImg.src = imageSrc;
      const naturalW = tmpImg.naturalWidth || maxImgWidth;
      const naturalH = tmpImg.naturalHeight || maxImgHeight;
      const ratio = Math.min(maxImgWidth / naturalW, maxImgHeight / naturalH);
      const imgW = naturalW * ratio;
      const imgH = naturalH * ratio;
      const imgX = margin + (contentWidth - imgW) / 2;

      doc.setFillColor(248, 250, 252);
      doc.roundedRect(margin, y, contentWidth, imgH + 20, 8, 8, "F");
      doc.setDrawColor(225, 230, 235);
      doc.roundedRect(margin, y, contentWidth, imgH + 20, 8, 8, "S");

      const format = imageSrc.includes("image/png") ? "PNG" : "JPEG";
      doc.addImage(imageSrc, format, imgX, y + 10, imgW, imgH);
      y += imgH + 30;
    } catch (_e) {
      doc.setFontSize(9);
      doc.setTextColor(150);
      doc.text("[No se pudo insertar la imagen]", margin, y + 20);
      y += 40;
    }
  }

  // ── Pie ──────────────────────────────────────────────────────────
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(8);
  doc.setTextColor(180);
  doc.text(
    `Generado el ${new Date().toLocaleDateString("es-CL")}`,
    pageWidth / 2,
    pageHeight - 30,
    { align: "center" },
  );

  doc.save(
    `comprobante-${payment.receiptCode ?? payment.id.slice(0, 8)}-${payment.companyName.replace(/\s+/g, "-")}.pdf`,
  );
}

/* ══════════════════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════════════════ */
export default function ReportesPage() {
  const [filters, setFilters] = useState<ReportFilters>({
    empresa: "todas",
    año: String(currentYear),
    mes: "todos",
    desde: "",
    hasta: "",
  });
  const [payments, setPayments] = useState<ReportPayment[]>([]);
  const [loading, setLoading] = useState(false);
  const [empresas, setEmpresas] = useState<string[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<ReportPayment | null>(
    null,
  );
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editData, setEditData] = useState<Partial<ReportPayment>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  /* Load empresas for selector */
  useEffect(() => {
    getDocs(collection(db, "payments")).then((snap) => {
      const names = [
        ...new Set(snap.docs.map((d) => (d.data() as Payment).companyName)),
      ].sort();
      setEmpresas(names);
    });
  }, []);

  /* Resolver imagen para el pago seleccionado:
     1. Nuevo formato → imageBase64 (embebida, siempre disponible)
     2. Antiguo formato → imageUrl directa (registros viejos con Storage URL) */
  useEffect(() => {
    if (!selectedPayment) {
      setImageSrc(null);
      setIsEditing(false);
      return;
    }

    setEditData({
      amount: selectedPayment.amount,
      date: selectedPayment.date,
      month: selectedPayment.month,
      paymentMethod: selectedPayment.paymentMethod,
      serviceType: selectedPayment.serviceType,
      status: selectedPayment.status,
      description: selectedPayment.description,
    });

    // Prioridad 1: Base64 embebida (nuevos registros)
    if (selectedPayment.imageBase64) {
      setImageSrc(selectedPayment.imageBase64);
      return;
    }

    // Prioridad 2: URL directa de Storage (registros antiguos con http)
    if (selectedPayment.imageUrl?.startsWith("http")) {
      setImageSrc(selectedPayment.imageUrl);
      return;
    }

    // Sin imagen
    setImageSrc(null);
  }, [selectedPayment]);

  const handleSaveEdit = async () => {
    if (!selectedPayment) return;
    setSavingEdit(true);
    try {
      const paymentRef = doc(db, "payments", selectedPayment.id);
      await updateDoc(paymentRef, {
        amount: editData.amount,
        date: editData.date,
        month: editData.month,
        paymentMethod: editData.paymentMethod,
        serviceType: editData.serviceType,
        status: editData.status,
        description: editData.description,
      });

      const updatedPayment = { ...selectedPayment, ...editData } as ReportPayment;
      setSelectedPayment(updatedPayment);
      setPayments((prev) =>
        prev.map((p) => (p.id === updatedPayment.id ? updatedPayment : p))
      );
      setIsEditing(false);
      alert("Comprobante actualizado exitosamente.");
    } catch (error) {
      console.error("Error updating payment:", error);
      alert("Error al actualizar el comprobante. Por favor, intenta de nuevo.");
    } finally {
      setSavingEdit(false);
    }
  };

  /* Load payments based on filters */
  useEffect(() => {
    const fetchPayments = async () => {
      setLoading(true);
      try {
        let q = query(collection(db, "payments"), orderBy("createdAt", "desc"));
        const snap = await getDocs(q);
        let results = snap.docs.map(
          (d) =>
            ({
              id: d.id,
              ...d.data(),
              tipoPago: "Transferencia",
            }) as ReportPayment,
        );

        // Client-side filtering
        if (filters.empresa !== "todas") {
          results = results.filter((p) => p.companyName === filters.empresa);
        }
        if (filters.año !== "todos") {
          results = results.filter((p) => p.month.startsWith(filters.año));
        }
        if (filters.mes !== "todos") {
          results = results.filter((p) =>
            p.month.endsWith(`-${filters.mes.padStart(2, "0")}`),
          );
        }
        if (filters.desde) {
          results = results.filter((p) => p.date >= filters.desde);
        }
        if (filters.hasta) {
          results = results.filter((p) => p.date <= filters.hasta);
        }

        setPayments(results);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    fetchPayments();
  }, [filters]);

  const total = payments.reduce((s, p) => s + p.amount, 0);
  const empresasCount = [...new Set(payments.map((p) => p.companyName))].length;

  const setFilter = (k: keyof ReportFilters, v: string) =>
    setFilters((prev) => ({ ...prev, [k]: v }));

  const clearFilters = () =>
    setFilters({
      empresa: "todas",
      año: String(currentYear),
      mes: "todos",
      desde: "",
      hasta: "",
    });

  const handleDeletePayment = async (payment: ReportPayment) => {
    const confirmDelete = window.confirm(
      `¿Estás seguro de que quieres eliminar este pago?\n\nEmpresa: ${payment.companyName}\nMonto: ${fmt(payment.amount)}\nFecha: ${new Date(payment.date + "T00:00:00").toLocaleDateString("es-CL")}\n\nEsta acción no se puede deshacer.`,
    );

    if (!confirmDelete) return;

    try {
      await deleteDoc(doc(db, "payments", payment.id));
      // Refresh payments list
      const q = query(collection(db, "payments"), orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      let results = snap.docs.map(
        (d) =>
          ({
            id: d.id,
            ...d.data(),
            tipoPago: "Transferencia",
          }) as ReportPayment,
      );

      // Apply current filters
      if (filters.empresa !== "todas") {
        results = results.filter((p) => p.companyName === filters.empresa);
      }
      if (filters.año !== "todos") {
        results = results.filter((p) => p.month.startsWith(filters.año));
      }
      if (filters.mes !== "todos") {
        results = results.filter((p) =>
          p.month.endsWith(`-${filters.mes.padStart(2, "0")}`),
        );
      }
      if (filters.desde) {
        results = results.filter((p) => p.date >= filters.desde);
      }
      if (filters.hasta) {
        results = results.filter((p) => p.date <= filters.hasta);
      }

      setPayments(results);
      alert("Pago eliminado exitosamente.");
    } catch (error) {
      console.error("Error deleting payment:", error);
      alert("Error al eliminar el pago. Por favor, intenta nuevamente.");
    }
  };

  return (
    <div>
      {/* Page header */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        style={{ marginBottom: 28 }}
      >
        <h1
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 32,
            fontWeight: 800,
            letterSpacing: "-0.8px",
            marginBottom: 4,
          }}
        >
          Reportes
        </h1>
        <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
          Reportes y análisis de pagos registrados
        </p>
      </motion.div>

      {/* Filters card */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05 }}
        className="card"
        style={{ marginBottom: 20 }}
      >
        <div style={{ padding: "20px 24px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 20,
            }}
          >
            <svg
              width="16"
              height="16"
              fill="none"
              stroke="var(--emerald)"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <span
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              Filtros
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(5,1fr)",
              gap: 16,
              marginBottom: 16,
            }}
          >
            {/* Empresa */}
            <div className="field" style={{ margin: 0 }}>
              <label>Empresa</label>
              <select
                value={filters.empresa}
                onChange={(e) => setFilter("empresa", e.target.value)}
              >
                <option value="todas">Todas</option>
                {empresas.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </div>

            {/* Año */}
            <div className="field" style={{ margin: 0 }}>
              <label>Año</label>
              <select
                value={filters.año}
                onChange={(e) => setFilter("año", e.target.value)}
              >
                <option value="todos">Todos</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            {/* Mes */}
            <div className="field" style={{ margin: 0 }}>
              <label>Mes</label>
              <select
                value={filters.mes}
                onChange={(e) => setFilter("mes", e.target.value)}
              >
                <option value="todos">Todos</option>
                {MESES.map((m, i) => (
                  <option key={i} value={String(i + 1).padStart(2, "0")}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* Desde */}
            <div className="field" style={{ margin: 0 }}>
              <label>Del</label>
              <input
                type="date"
                value={filters.desde}
                onChange={(e) => setFilter("desde", e.target.value)}
                placeholder="dd-mm-aaaa"
              />
            </div>

            {/* Hasta */}
            <div className="field" style={{ margin: 0 }}>
              <label>Al</label>
              <input
                type="date"
                value={filters.hasta}
                onChange={(e) => setFilter("hasta", e.target.value)}
                placeholder="dd-mm-aaaa"
              />
            </div>
          </div>

          <button
            className="btn-secondary"
            onClick={clearFilters}
            style={{ fontSize: 13 }}
          >
            Limpiar Filtros
          </button>
        </div>
      </motion.div>

      {/* KPI cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3,1fr)",
          gap: 14,
          marginBottom: 24,
        }}
      >
        <KpiCard
          icon={
            <svg
              width="22"
              height="22"
              fill="none"
              stroke="var(--emerald)"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <line x1="12" y1="1" x2="12" y2="23" />
              <path d="M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />
            </svg>
          }
          label="Monto Total"
          value={fmt(total)}
          sub="Suma de todos los pagos en el período"
          color="var(--emerald)"
          delay={0.08}
          loading={loading}
        />
        <KpiCard
          icon={
            <svg
              width="22"
              height="22"
              fill="none"
              stroke="var(--color-blue)"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          }
          label="Total Pagos"
          value={String(payments.length)}
          sub="Cantidad de comprobantes registrados"
          color="var(--color-blue)"
          delay={0.12}
          loading={loading}
        />
        <KpiCard
          icon={
            <svg
              width="22"
              height="22"
              fill="none"
              stroke="var(--color-pending)"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <rect x="3" y="4" width="18" height="18" rx="2" />
              <line x1="16" y1="2" x2="16" y2="6" />
              <line x1="8" y1="2" x2="8" y2="6" />
              <line x1="3" y1="10" x2="21" y2="10" />
            </svg>
          }
          label="Número de Empresas"
          value={String(empresasCount)}
          sub="Empresas con pagos en el período"
          color="var(--color-pending)"
          delay={0.16}
          loading={loading}
        />
      </div>

      {/* Download PDF button */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.2 }}
        style={{ marginBottom: 28 }}
      >
        <button
          className="btn-primary"
          onClick={() => generatePDF(payments, filters)}
          style={{ gap: 9, padding: "11px 22px", fontSize: 14 }}
        >
          <svg
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            viewBox="0 0 24 24"
          >
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Abrir reporte en PDF
        </button>
      </motion.div>

      {/* Preview table */}
      <AnimatePresence>
        {payments.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="card"
          >
            <div className="card-header">
              <span className="card-title">
                Vista previa · {payments.length} registros
              </span>
              <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                Total:{" "}
                <strong
                  style={{
                    color: "var(--emerald)",
                    fontFamily: "var(--font-display)",
                  }}
                >
                  {fmt(total)}
                </strong>
              </span>
            </div>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    {[
                      "Empresa",
                      "Código",
                      "Monto Recibido",
                      "Fecha del Pago",
                      "Período",
                      "Tipo de Pago",
                      "Tipo de Servicio",
                      "Estado del Pago",
                      "Acciones",
                    ].map((h) => (
                      <th
                        key={h}
                        style={{
                          textAlign: "left",
                          fontSize: 11,
                          fontWeight: 500,
                          color: "var(--text-tertiary)",
                          letterSpacing: "0.5px",
                          textTransform: "uppercase",
                          padding: "12px 20px",
                          borderBottom: "0.5px solid var(--border)",
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p, i) => {
                    const fecha = new Date(
                      p.date + "T00:00:00",
                    ).toLocaleDateString("es-CL");
                    const mes = MESES[parseInt(p.month.split("-")[1]) - 1];
                    const año = p.month.split("-")[0];
                    const statusColor =
                      p.status === "paid"
                        ? "var(--color-paid)"
                        : p.status === "pending"
                          ? "var(--color-pending)"
                          : "var(--color-overdue)";
                    const statusBg =
                      p.status === "paid"
                        ? "var(--color-paid-bg)"
                        : p.status === "pending"
                          ? "var(--color-pending-bg)"
                          : "var(--color-overdue-bg)";
                    const statusLabel =
                      p.status === "paid"
                        ? "Confirmado / Pagado"
                        : p.status === "pending"
                          ? "Pendiente"
                          : "Vencido";

                    return (
                      <motion.tr
                        key={p.id}
                        initial={{ opacity: 0, x: -6 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.03 }}
                        onMouseEnter={(e) =>
                          Array.from(e.currentTarget.cells).forEach(
                            (td) => (td.style.background = "var(--bg-surface)"),
                          )
                        }
                        onMouseLeave={(e) =>
                          Array.from(e.currentTarget.cells).forEach(
                            (td) => (td.style.background = "transparent"),
                          )
                        }
                        style={{ cursor: "default" }}
                      >
                        <td
                          style={{
                            padding: "13px 20px",
                            fontSize: 13.5,
                            borderBottom: "0.5px solid rgba(255,255,255,0.04)",
                            fontWeight: 500,
                          }}
                        >
                          {p.companyName}
                        </td>
                        <td
                          style={{
                            padding: "13px 20px",
                            fontSize: 13.5,
                            borderBottom: "0.5px solid rgba(255,255,255,0.04)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {p.receiptCode ?? p.id.slice(0, 8).toUpperCase()}
                        </td>
                        <td
                          style={{
                            padding: "13px 20px",
                            fontSize: 14,
                            borderBottom: "0.5px solid rgba(255,255,255,0.04)",
                            fontFamily: "var(--font-display)",
                            fontWeight: 600,
                            color: "var(--emerald)",
                          }}
                        >
                          {fmt(p.amount)}
                        </td>
                        <td
                          style={{
                            padding: "13px 20px",
                            fontSize: 13,
                            borderBottom: "0.5px solid rgba(255,255,255,0.04)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {fecha}
                        </td>
                        <td
                          style={{
                            padding: "13px 20px",
                            fontSize: 13,
                            borderBottom: "0.5px solid rgba(255,255,255,0.04)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {mes} {año}
                        </td>
                        <td
                          style={{
                            padding: "13px 20px",
                            fontSize: 13,
                            borderBottom: "0.5px solid rgba(255,255,255,0.04)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {p.paymentMethod ?? "Transferencia"}
                        </td>
                        <td
                          style={{
                            padding: "13px 20px",
                            fontSize: 13,
                            borderBottom: "0.5px solid rgba(255,255,255,0.04)",
                            color: "var(--text-secondary)",
                          }}
                        >
                          {p.serviceType === "mensualidad"
                            ? "Mensualidad"
                            : p.serviceType === "operacion_renta"
                              ? "Operación Renta"
                              : "Asesoría"}
                        </td>
                        <td
                          style={{
                            padding: "13px 20px",
                            borderBottom: "0.5px solid rgba(255,255,255,0.04)",
                          }}
                        >
                          <span
                            style={{
                              background: statusBg,
                              color: statusColor,
                              padding: "4px 11px",
                              borderRadius: "20px",
                              fontSize: 12,
                              fontWeight: 500,
                            }}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td
                          style={{
                            padding: "13px 20px",
                            borderBottom: "0.5px solid rgba(255,255,255,0.04)",
                            display: "flex",
                            gap: "8px",
                          }}
                        >
                          <button
                            onClick={() => setSelectedPayment(p)}
                            style={{
                              background: "var(--color-surface)",
                              color: "var(--text-primary)",
                              border: "1px solid var(--border)",
                              borderRadius: "6px",
                              padding: "6px 12px",
                              fontSize: "12px",
                              fontWeight: 500,
                              cursor: "pointer",
                              transition: "all 0.2s ease",
                            }}
                          >
                            Ver
                          </button>
                          <button
                            onClick={() => handleDeletePayment(p)}
                            style={{
                              background: "var(--color-overdue-bg)",
                              color: "var(--color-overdue)",
                              border: "none",
                              borderRadius: "6px",
                              padding: "6px 12px",
                              fontSize: "12px",
                              fontWeight: 500,
                              cursor: "pointer",
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                              transition: "all 0.2s ease",
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background =
                                "var(--color-overdue)";
                              e.currentTarget.style.color = "white";
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background =
                                "var(--color-overdue-bg)";
                              e.currentTarget.style.color =
                                "var(--color-overdue)";
                            }}
                          >
                            <svg
                              width="14"
                              height="14"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              viewBox="0 0 24 24"
                            >
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
                              <line x1="10" y1="11" x2="10" y2="17" />
                              <line x1="14" y1="11" x2="14" y2="17" />
                            </svg>
                            Eliminar
                          </button>
                        </td>
                      </motion.tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td
                      style={{
                        padding: "14px 20px",
                        fontWeight: 700,
                        fontSize: 13,
                        borderTop: "0.5px solid var(--border)",
                      }}
                    >
                      TOTAL
                    </td>
                    <td
                      style={{
                        padding: "14px 20px",
                        fontFamily: "var(--font-display)",
                        fontWeight: 700,
                        fontSize: 15,
                        color: "var(--emerald)",
                        borderTop: "0.5px solid var(--border)",
                      }}
                    >
                      {fmt(total)}
                    </td>
                    <td
                      colSpan={7}
                      style={{
                        padding: "14px 20px",
                        fontSize: 12,
                        color: "var(--text-tertiary)",
                        borderTop: "0.5px solid var(--border)",
                        textAlign: "right",
                      }}
                    >
                      {payments.length} pago(s) · {empresasCount} empresa(s)
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedPayment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 50,
              background: "rgba(0,0,0,0.5)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px",
              overflowY: "auto",
            }}
            onClick={() => setSelectedPayment(null)}
          >
            <motion.div
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.96, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              style={{
                width: "100%",
                maxWidth: 680,
                maxHeight: "calc(100vh - 32px)",
                background: "white",
                borderRadius: 20,
                display: "flex",
                flexDirection: "column",
                boxShadow: "0 24px 80px rgba(15, 23, 42, 0.25)",
                overflow: "hidden",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header fijo */}
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "18px 24px",
                  borderBottom: "1px solid #e8edf2",
                  flexShrink: 0,
                }}
              >
                <div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: 16,
                      fontWeight: 700,
                      color: "#111827",
                    }}
                  >
                    Detalle del comprobante
                  </p>
                  <p
                    style={{
                      margin: "4px 0 0",
                      fontSize: 12,
                      color: "#6b7280",
                    }}
                  >
                    Código:{" "}
                    {selectedPayment.receiptCode ??
                      selectedPayment.id.slice(0, 8).toUpperCase()}
                  </p>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  {/* Botón Editar individual */}
                  {isEditing ? (
                    <button
                      onClick={handleSaveEdit}
                      disabled={savingEdit}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 14px",
                        background: "var(--emerald)",
                        color: "white",
                        border: "none",
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: savingEdit ? "wait" : "pointer",
                      }}
                    >
                      {savingEdit ? "Guardando..." : "Guardar"}
                    </button>
                  ) : (
                    <button
                      onClick={() => setIsEditing(true)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        padding: "8px 14px",
                        background: "var(--color-blue)",
                        color: "white",
                        border: "none",
                        borderRadius: 8,
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                      }}
                    >
                      <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                      Editar
                    </button>
                  )}

                  {/* Botón PDF individual */}
                  <button
                    onClick={() => generateReceiptPDF(selectedPayment, imageSrc)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      padding: "8px 14px",
                      background: "#0f172a",
                      color: "white",
                      border: "none",
                      borderRadius: 8,
                      fontSize: 12,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <svg width="13" height="13" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/>
                      <polyline points="7 10 12 15 17 10"/>
                      <line x1="12" y1="15" x2="12" y2="3"/>
                    </svg>
                    PDF
                  </button>
                  <button
                    onClick={() => setSelectedPayment(null)}
                    style={{
                      border: "none",
                      background: "#f3f4f6",
                      color: "#6b7280",
                      cursor: "pointer",
                      fontSize: 16,
                      lineHeight: 1,
                      padding: "8px 10px",
                      borderRadius: 8,
                    }}
                  >
                    ×
                  </button>
                </div>
              </div>

              {/* Contenido scrollable */}
              <div
                style={{
                  flex: 1,
                  overflowY: "auto",
                  padding: "20px 24px",
                  display: "grid",
                  gap: 16,
                }}
              >
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: 12,
                  }}
                >
                  <DetailField
                    label="Empresa"
                    value={selectedPayment.companyName}
                  />
                  {isEditing ? (
                    <EditField label="Monto">
                      <input type="number" 
                        value={editData.amount} 
                        onChange={e => setEditData({...editData, amount: Number(e.target.value)})} 
                        style={{ width: "100%", padding: "6px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13 }} 
                      />
                    </EditField>
                  ) : (
                    <DetailField
                      label="Monto"
                      value={fmt(selectedPayment.amount)}
                    />
                  )}
                  {isEditing ? (
                    <EditField label="Fecha">
                      <input type="date" 
                        value={editData.date} 
                        onChange={e => setEditData({...editData, date: e.target.value})} 
                        style={{ width: "100%", padding: "6px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13 }} 
                      />
                    </EditField>
                  ) : (
                    <DetailField
                      label="Fecha"
                      value={new Date(
                        selectedPayment.date + "T00:00:00",
                      ).toLocaleDateString("es-CL")}
                    />
                  )}
                  {isEditing ? (
                    <EditField label="Período">
                      <input type="month" 
                        value={editData.month} 
                        onChange={e => setEditData({...editData, month: e.target.value})} 
                        style={{ width: "100%", padding: "6px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13 }} 
                      />
                    </EditField>
                  ) : (
                    <DetailField
                      label="Período"
                      value={`${MESES[parseInt(selectedPayment.month.split("-")[1]) - 1]} ${selectedPayment.month.split("-")[0]}`}
                    />
                  )}
                  {isEditing ? (
                    <EditField label="Tipo de pago">
                      <select 
                        value={editData.paymentMethod} 
                        onChange={e => setEditData({...editData, paymentMethod: e.target.value as PaymentMethod})}
                        style={{ width: "100%", padding: "6px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13 }}
                      >
                        <option value="transferencia">Transferencia</option>
                        <option value="efectivo">Efectivo</option>
                        <option value="cheque">Cheque</option>
                        <option value="deposito">Depósito</option>
                        <option value="otro">Otro</option>
                      </select>
                    </EditField>
                  ) : (
                    <DetailField
                      label="Tipo de pago"
                      value={selectedPayment.paymentMethod ?? "Transferencia"}
                    />
                  )}
                  {isEditing ? (
                    <EditField label="Tipo de servicio">
                      <select 
                        value={editData.serviceType} 
                        onChange={e => setEditData({...editData, serviceType: e.target.value as ServiceType})}
                        style={{ width: "100%", padding: "6px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13 }}
                      >
                        <option value="mensualidad">Mensualidad</option>
                        <option value="operacion_renta">Operación Renta</option>
                        <option value="asesoria">Asesoría</option>
                      </select>
                    </EditField>
                  ) : (
                    <DetailField
                      label="Tipo de servicio"
                      value={
                        selectedPayment.serviceType === "mensualidad"
                          ? "Mensualidad"
                          : selectedPayment.serviceType === "operacion_renta"
                            ? "Operación Renta"
                            : "Asesoría"
                      }
                    />
                  )}
                  {isEditing ? (
                    <EditField label="Estado">
                      <select 
                        value={editData.status} 
                        onChange={e => setEditData({...editData, status: e.target.value as PaymentStatus})}
                        style={{ width: "100%", padding: "6px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13 }}
                      >
                        <option value="paid">Confirmado / Pagado</option>
                        <option value="pending">Pendiente</option>
                        <option value="overdue">Vencido</option>
                      </select>
                    </EditField>
                  ) : (
                    <DetailField
                      label="Estado"
                      value={
                        selectedPayment.status === "paid"
                          ? "Confirmado / Pagado"
                          : selectedPayment.status === "pending"
                            ? "Pendiente"
                            : "Vencido"
                      }
                    />
                  )}
                  {isEditing ? (
                    <EditField label="Descripción" colSpan={2}>
                      <input type="text"
                        value={editData.description} 
                        onChange={e => setEditData({...editData, description: e.target.value})} 
                        style={{ width: "100%", padding: "6px", border: "1px solid #d1d5db", borderRadius: 6, fontSize: 13 }}
                        placeholder="Descripción o glosa"
                      />
                    </EditField>
                  ) : (
                    <DetailField
                      label="Descripción"
                      value={selectedPayment.description || "Sin descripción"}
                      colSpan={2}
                    />
                  )}
                </div>

                {imageSrc ? (
                  <div>
                    <p
                      style={{
                        marginBottom: 10,
                        fontSize: 12,
                        fontWeight: 600,
                        color: "#374151",
                        textTransform: "uppercase",
                        letterSpacing: "0.5px",
                      }}
                    >
                      Imagen adjunta
                    </p>
                    <div
                      style={{
                        borderRadius: 12,
                        overflow: "hidden",
                        background: "#f8fafc",
                        border: "1px solid #e5e7eb",
                      }}
                    >
                      <img
                        src={imageSrc}
                        alt="Comprobante"
                        style={{
                          width: "100%",
                          display: "block",
                          maxHeight: 400,
                          objectFit: "contain",
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <div
                    style={{
                      padding: 20,
                      borderRadius: 12,
                      background: "#f8fafc",
                      border: "1px solid #e5e7eb",
                      color: "#9ca3af",
                      fontSize: 13,
                      textAlign: "center",
                    }}
                  >
                    Sin imagen adjunta
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty state */}
      {!loading && payments.length === 0 && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          style={{
            textAlign: "center",
            padding: "60px 20px",
            color: "var(--text-secondary)",
          }}
        >
          <svg
            width="44"
            height="44"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            viewBox="0 0 24 24"
            style={{ opacity: 0.3, margin: "0 auto 14px", display: "block" }}
          >
            <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <p
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 16,
              fontWeight: 600,
              color: "var(--text-primary)",
              marginBottom: 6,
            }}
          >
            Sin resultados
          </p>
          <p style={{ fontSize: 13 }}>
            Ajusta los filtros para encontrar pagos
          </p>
        </motion.div>
      )}

      {/* Loading state */}
      {loading && (
        <div
          style={{
            textAlign: "center",
            padding: "40px",
            color: "var(--text-secondary)",
            fontSize: 13,
          }}
        >
          Cargando pagos...
        </div>
      )}
    </div>
  );
}

function DetailField({
  label,
  value,
  colSpan = 1,
}: {
  label: string;
  value: string;
  colSpan?: number;
}) {
  return (
    <div
      style={{
        gridColumn: colSpan === 2 ? "span 2" : "auto",
        background: "#f8fafc",
        border: "1px solid #e5e7eb",
        borderRadius: 14,
        padding: "14px 16px",
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: 11,
          color: "#6b7280",
          textTransform: "uppercase",
          letterSpacing: "0.5px",
          marginBottom: 6,
        }}
      >
        {label}
      </p>
      <p style={{ margin: 0, fontSize: 14, color: "#111827", fontWeight: 600 }}>
        {value}
      </p>
    </div>
  );
}

function EditField({
  label,
  children,
  colSpan = 1,
}: {
  label: string;
  children: React.ReactNode;
  colSpan?: number;
}) {
  return (
    <div
      style={{
        gridColumn: colSpan === 2 ? "span 2" : "auto",
        background: "#f8fafc",
        border: "1px solid #e5e7eb",
        borderRadius: 14,
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      <p
        style={{
          margin: 0,
          fontSize: 11,
          color: "#6b7280",
          textTransform: "uppercase",
          letterSpacing: "0.5px",
          marginBottom: 6,
        }}
      >
        {label}
      </p>
      {children}
    </div>
  );
}

/* ── KPI Card ── */
function KpiCard({
  icon,
  label,
  value,
  sub,
  color,
  delay,
  loading,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub: string;
  color: string;
  delay: number;
  loading: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay }}
      className="card"
      style={{ padding: "22px 24px", cursor: "default" }}
    >
      <p
        style={{
          fontSize: 12,
          color: "var(--text-secondary)",
          fontWeight: 500,
          marginBottom: 14,
        }}
      >
        {label}
      </p>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          marginBottom: 8,
        }}
      >
        {icon}
        <span
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 28,
            fontWeight: 800,
            color,
            letterSpacing: "-1px",
            filter: loading ? "blur(6px)" : "none",
            transition: "filter 0.3s",
          }}
        >
          {loading ? "···" : value}
        </span>
      </div>
      <p style={{ fontSize: 12, color: "var(--text-tertiary)" }}>{sub}</p>
    </motion.div>
  );
}
