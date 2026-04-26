import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase";
import type { Payment, Client } from "../types/payment";
import jsPDF from "jspdf";
import "jspdf-autotable";
import { Calendar, DollarSign, FileText, Filter, Download } from "lucide-react";

interface PaymentData extends Payment {
  clientData?: Client;
}

export default function PaymentControl() {
  const [payments, setPayments] = useState<PaymentData[]>([]);
  const [clients, setClients] = useState<Record<string, Client>>({});
  const [filterClient, setFilterClient] = useState<string>("");
  const [filterYear, setFilterYear] = useState<string>(
    new Date().getFullYear().toString(),
  );
  const [filterMonth, setFilterMonth] = useState<string>("");
  const [startDate, setStartDate] = useState<string>("");
  const [endDate, setEndDate] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Cargar pagos
    const unsub = onSnapshot(collection(db, "payments"), (snap) => {
      setPayments(
        snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Payment),
      );
      setLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    // Cargar clientes
    const unsub = onSnapshot(collection(db, "clients"), (snap) => {
      const clientsMap: Record<string, Client> = {};
      snap.docs.forEach((d) => {
        clientsMap[d.id] = { id: d.id, ...d.data() } as Client;
      });
      setClients(clientsMap);
    });
    return () => unsub();
  }, []);

  const filteredPayments = payments.filter((p) => {
    if (filterClient && p.clientId !== filterClient) return false;
    if (filterYear && !p.month.startsWith(filterYear)) return false;
    if (filterMonth && p.month !== `${filterYear}-${filterMonth}`) return false;
    if (startDate && new Date(p.date) < new Date(startDate)) return false;
    if (endDate && new Date(p.date) > new Date(endDate)) return false;
    return true;
  });

  const totalAmount = filteredPayments.reduce((sum, p) => sum + p.amount, 0);
  const uniqueClients = new Set(filteredPayments.map((p) => p.clientId)).size;

  const years = Array.from(
    new Set(payments.map((p) => p.month.split("-")[0])),
  ).sort();
  const uniqueClientsData = Array.from(
    new Set(payments.map((p) => p.clientId)),
  );

  const generatePDF = async () => {
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let yPosition = 20;

    // Encabezado
    doc.setFontSize(18);
    doc.text("Reporte de Pagos", pageWidth / 2, yPosition, { align: "center" });
    yPosition += 15;

    // Fecha de generación
    doc.setFontSize(10);
    doc.text(
      `Generado: ${new Date().toLocaleDateString("es-CL")}`,
      pageWidth / 2,
      yPosition,
      { align: "center" },
    );
    yPosition += 10;

    // Resumen de filtros
    doc.setFontSize(11);
    doc.text("Filtros Aplicados:", 20, yPosition);
    yPosition += 7;
    doc.setFontSize(9);
    if (filterClient) {
      doc.text(
        `• Empresa: ${clients[filterClient]?.name || "Desconocido"}`,
        25,
        yPosition,
      );
      yPosition += 5;
    }
    if (filterYear) {
      doc.text(`• Año: ${filterYear}`, 25, yPosition);
      yPosition += 5;
    }
    if (filterMonth) {
      doc.text(`• Mes: ${filterMonth}`, 25, yPosition);
      yPosition += 5;
    }
    if (startDate || endDate) {
      const dateRange = `${startDate || "N/A"} a ${endDate || "N/A"}`;
      doc.text(`• Período: ${dateRange}`, 25, yPosition);
      yPosition += 5;
    }
    yPosition += 5;

    // Resumen
    doc.setFontSize(11);
    doc.text("Resumen:", 20, yPosition);
    yPosition += 7;
    doc.setFontSize(9);
    doc.text(`• Total Pagos: ${filteredPayments.length}`, 25, yPosition);
    yPosition += 5;
    doc.text(
      `• Monto Total: $${totalAmount.toLocaleString("es-CL")}`,
      25,
      yPosition,
    );
    yPosition += 5;
    doc.text(`• Empresas: ${uniqueClients}`, 25, yPosition);
    yPosition += 10;

    // Tabla de pagos
    doc.setFontSize(10);
    doc.text("Detalle de Pagos:", 20, yPosition);
    yPosition += 8;

    doc.setFontSize(8);
    const tableHeaders = [
      "Empresa",
      "Fecha",
      "Período",
      "Tipo Pago",
      "Monto",
      "Estado",
    ];
    const tableData = filteredPayments.map((p) => [
      clients[p.clientId]?.name?.substring(0, 15) || "Desconocido",
      p.date,
      p.month,
      p.paymentMethod || "—",
      `$${p.amount.toLocaleString()}`,
      p.status === "paid" ? "Pagado" : "Pendiente",
    ]);

    // Tabla de pagos con autoTable
    try {
      (doc as any).autoTable({
        head: [tableHeaders],
        body: tableData,
        startY: yPosition,
        styles: {
          fontSize: 9,
          cellPadding: 4,
          textColor: [0, 0, 0],
          cellWidth: "auto",
        },
        headStyles: {
          fillColor: [41, 128, 185],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 10,
          halign: "left",
        },
        bodyStyles: {
          fillColor: [255, 255, 255],
          textColor: [0, 0, 0],
          lineColor: [200, 200, 200],
        },
        alternateRowStyles: {
          fillColor: [245, 245, 245],
        },
        margin: { left: 20, right: 20 },
        columnStyles: {
          0: { cellWidth: 35 }, // Empresa
          1: { cellWidth: 25 }, // Fecha
          2: { cellWidth: 25 }, // Período
          3: { cellWidth: 25 }, // Tipo Pago
          4: { cellWidth: 30, halign: "right" }, // Monto
          5: { cellWidth: 25 }, // Estado
        },
      });

      // Obtener posición Y final de la tabla
      const tableEndY = (doc as any).lastAutoTable?.finalY || yPosition + 50;

      // Pie de página
      const footerY = tableEndY + 10;
      doc.setFontSize(9);
      doc.text(`Total: $${totalAmount.toLocaleString("es-CL")}`, 20, footerY);
    } catch (error) {
      console.error("Error generando tabla:", error);
      // Fallback a pie de página sin tabla
      yPosition += 20;
      doc.setFontSize(9);
      doc.text(`Total: $${totalAmount.toLocaleString("es-CL")}`, 20, yPosition);
    }

    doc.save(`reporte-pagos-${new Date().toISOString().split("T")[0]}.pdf`);
  };

  return (
    <div style={{ paddingBottom: 60 }}>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1
          style={{
            fontFamily: "var(--font-display)",
            fontSize: 32,
            fontWeight: 800,
            letterSpacing: "-0.8px",
            marginBottom: 6,
          }}
        >
          Control de Pagos
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: 14 }}>
          Reportes y análisis de pagos registrados
        </p>
      </div>

      {/* Filtros */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-xl)",
          padding: 24,
          marginBottom: 24,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            marginBottom: 20,
            fontSize: 16,
            fontWeight: 700,
          }}
        >
          <Filter size={20} /> Filtros
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 16,
            marginBottom: 20,
          }}
        >
          <div>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Empresa
            </label>
            <select
              value={filterClient}
              onChange={(e) => setFilterClient(e.target.value)}
              style={{
                width: "100%",
                height: 40,
                marginTop: 6,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg-primary)",
                color: "var(--text-primary)",
                padding: "0 12px",
              }}
            >
              <option value="">Todas</option>
              {uniqueClientsData.map((clientId) => (
                <option key={clientId} value={clientId}>
                  {clients[clientId]?.name || "Desconocido"}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Año
            </label>
            <select
              value={filterYear}
              onChange={(e) => setFilterYear(e.target.value)}
              style={{
                width: "100%",
                height: 40,
                marginTop: 6,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg-primary)",
                color: "var(--text-primary)",
                padding: "0 12px",
              }}
            >
              <option value="">Todos</option>
              {years.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Mes
            </label>
            <select
              value={filterMonth}
              onChange={(e) => setFilterMonth(e.target.value)}
              disabled={!filterYear}
              style={{
                width: "100%",
                height: 40,
                marginTop: 6,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg-primary)",
                color: "var(--text-primary)",
                padding: "0 12px",
              }}
            >
              <option value="">Todos</option>
              {[
                "01",
                "02",
                "03",
                "04",
                "05",
                "06",
                "07",
                "08",
                "09",
                "10",
                "11",
                "12",
              ].map((m) => (
                <option key={m} value={m}>
                  {new Date(2024, parseInt(m) - 1).toLocaleString("es-CL", {
                    month: "long",
                  })}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Del
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={{
                width: "100%",
                height: 40,
                marginTop: 6,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg-primary)",
                color: "var(--text-primary)",
                padding: "0 12px",
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Al
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={{
                width: "100%",
                height: 40,
                marginTop: 6,
                borderRadius: 8,
                border: "1px solid var(--border)",
                background: "var(--bg-primary)",
                color: "var(--text-primary)",
                padding: "0 12px",
              }}
            />
          </div>
        </div>

        <button
          onClick={() => {
            setFilterClient("");
            setFilterYear(new Date().getFullYear().toString());
            setFilterMonth("");
            setStartDate("");
            setEndDate("");
          }}
          style={{
            padding: "10px 16px",
            borderRadius: 8,
            border: "1px solid var(--border)",
            background: "transparent",
            color: "var(--text-secondary)",
            fontSize: 13,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Limpiar Filtros
        </button>
      </motion.div>

      {/* Resumen */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
          gap: 16,
          marginBottom: 24,
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-xl)",
            padding: 20,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <DollarSign size={24} style={{ color: "var(--emerald)" }} />
            <div style={{ width: "100%" }}>
              <div
                style={{
                  fontSize: 12,
                  color: "var(--text-secondary)",
                  marginBottom: 4,
                }}
              >
                Monto Total
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  color: "var(--text-primary)",
                  marginBottom: 8,
                }}
              >
                ${totalAmount.toLocaleString("es-CL")}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "var(--text-tertiary)",
                }}
              >
                Suma de todos los pagos en el período
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-xl)",
            padding: 20,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <FileText size={24} style={{ color: "#4D9EFF" }} />
            <div style={{ width: "100%" }}>
              <div
                style={{
                  fontSize: 12,
                  color: "var(--text-secondary)",
                  marginBottom: 4,
                }}
              >
                Total Pagos
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  color: "var(--text-primary)",
                  marginBottom: 8,
                }}
              >
                {filteredPayments.length}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "var(--text-tertiary)",
                }}
              >
                Cantidad de comprobantes registrados
              </div>
            </div>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          style={{
            background: "var(--bg-surface)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-xl)",
            padding: 20,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <Calendar size={24} style={{ color: "#f59e0b" }} />
            <div style={{ width: "100%" }}>
              <div
                style={{
                  fontSize: 12,
                  color: "var(--text-secondary)",
                  marginBottom: 4,
                }}
              >
                Número de Empresas
              </div>
              <div
                style={{
                  fontSize: 20,
                  fontWeight: 700,
                  color: "var(--text-primary)",
                  marginBottom: 8,
                }}
              >
                {uniqueClients}
              </div>
              <div
                style={{
                  fontSize: 11,
                  color: "var(--text-tertiary)",
                }}
              >
                Empresas con pagos en el período
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Botón de descarga */}
      <button
        onClick={generatePDF}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          padding: "12px 24px",
          background: "var(--emerald)",
          color: "white",
          border: "none",
          borderRadius: 8,
          fontSize: 14,
          fontWeight: 700,
          cursor: "pointer",
          marginBottom: 24,
        }}
      >
        <Download size={18} /> Descargar Reporte PDF
      </button>

      {/* Tabla de pagos */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        style={{
          background: "var(--bg-surface)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-xl)",
          overflow: "hidden",
        }}
      >
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            textAlign: "left",
            fontSize: 13,
          }}
        >
          <thead>
            <tr
              style={{
                borderBottom: "1px solid var(--border)",
                background: "rgba(255,255,255,0.02)",
              }}
            >
              <th
                style={{
                  padding: "16px 24px",
                  color: "var(--text-tertiary)",
                  fontWeight: 600,
                }}
              >
                EMPRESA
              </th>
              <th
                style={{
                  padding: "16px 24px",
                  color: "var(--text-tertiary)",
                  fontWeight: 600,
                }}
              >
                FECHA
              </th>
              <th
                style={{
                  padding: "16px 24px",
                  color: "var(--text-tertiary)",
                  fontWeight: 600,
                }}
              >
                PERÍODO
              </th>
              <th
                style={{
                  padding: "16px 24px",
                  color: "var(--text-tertiary)",
                  fontWeight: 600,
                }}
              >
                TIPO PAGO
              </th>
              <th
                style={{
                  padding: "16px 24px",
                  color: "var(--text-tertiary)",
                  fontWeight: 600,
                  textAlign: "right",
                }}
              >
                MONTO
              </th>
              <th
                style={{
                  padding: "16px 24px",
                  color: "var(--text-tertiary)",
                  fontWeight: 600,
                }}
              >
                ESTADO
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td
                  colSpan={6}
                  style={{ padding: "40px", textAlign: "center" }}
                >
                  Cargando...
                </td>
              </tr>
            ) : filteredPayments.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  style={{
                    padding: "40px",
                    textAlign: "center",
                    color: "var(--text-secondary)",
                  }}
                >
                  No hay pagos que coincidan con los filtros
                </td>
              </tr>
            ) : (
              filteredPayments.map((payment) => (
                <tr
                  key={payment.id}
                  style={{
                    borderBottom: "1px solid var(--border)",
                    transition: "background 0.2s",
                  }}
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background =
                      "rgba(255,255,255,0.02)")
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = "transparent")
                  }
                >
                  <td style={{ padding: "16px 24px" }}>
                    {clients[payment.clientId]?.name || "Desconocido"}
                  </td>
                  <td style={{ padding: "16px 24px", fontFamily: "monospace" }}>
                    {payment.date}
                  </td>
                  <td style={{ padding: "16px 24px" }}>{payment.month}</td>
                  <td
                    style={{
                      padding: "16px 24px",
                      fontSize: 12,
                      color: "var(--text-secondary)",
                    }}
                  >
                    {payment.paymentMethod || "—"}
                  </td>
                  <td
                    style={{
                      padding: "16px 24px",
                      textAlign: "right",
                      fontWeight: 600,
                    }}
                  >
                    ${payment.amount.toLocaleString("es-CL")}
                  </td>
                  <td style={{ padding: "16px 24px" }}>
                    <span
                      style={{
                        display: "inline-block",
                        padding: "4px 12px",
                        borderRadius: 20,
                        fontSize: 11,
                        fontWeight: 600,
                        background:
                          payment.status === "paid"
                            ? "rgba(16,185,129,0.1)"
                            : "rgba(249,115,22,0.1)",
                        color:
                          payment.status === "paid" ? "#10b981" : "#f97316",
                      }}
                    >
                      {payment.status === "paid" ? "Pagado" : "Pendiente"}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </motion.div>
    </div>
  );
}
