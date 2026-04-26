import { useState, useRef, useEffect } from "react";
import type { FormEvent } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  collection,
  addDoc,
  serverTimestamp,
  query,
  orderBy,
  onSnapshot,
  getDocs,
  limit,
} from "firebase/firestore";
import { db } from "../firebase";
import type {
  Client,
  PaymentStatus,
  PaymentMethod,
  ServiceType,
} from "../types/payment";
import {
  X,
  CheckCircle2,
  CloudUpload,
  Info,
  CreditCard,
  Calendar,
} from "lucide-react";

/* ── Props ─────────────────────────────────────────────────────────────────── */
interface Props {
  open: boolean;
  onClose: () => void;
  selectedMonth: string;
}

/* ── Component ─────────────────────────────────────────────────────────────── */
export default function AddPaymentForm({
  open,
  onClose,
  selectedMonth,
}: Props) {
  const [clientId, setClientId] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [pMonth, setPMonth] = useState(() => {
    const [, m] = selectedMonth.split("-").map(Number);
    return m || new Date().getMonth() + 1;
  });
  const [pYear, setPYear] = useState(() => {
    const [y] = selectedMonth.split("-").map(Number);
    return y || new Date().getFullYear();
  });
  const [status, setStatus] = useState<PaymentStatus>("paid");
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>("transferencia");
  const [serviceType, setServiceType] = useState<ServiceType>("mensualidad");
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);
  const [uploadProgress, setUploadProgress] = useState(0);

  // ── Convierte imagen a Base64 comprimida (max ~500KB) ──────────────────────
  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      // Si es PDF, convertir directamente sin comprimir
      if (file.type === "application/pdf") {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = reject;
        reader.readAsDataURL(file);
        return;
      }
      // Para imágenes: comprimir via canvas
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const MAX_DIM = 1200;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d")!;
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.75));
      };
      img.onerror = reject;
      img.src = objectUrl;
    });

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync form with selectedMonth prop
  useEffect(() => {
    if (open) {
      const [y, m] = selectedMonth.split("-").map(Number);
      setPMonth(m || new Date().getMonth() + 1);
      setPYear(y || new Date().getFullYear());
      setError(null);
      setSuccess(false);
      setLoading(false);
    }
  }, [open, selectedMonth]);

  // Fetch active clients
  useEffect(() => {
    const q = query(collection(db, "clients"), orderBy("name"));
    const unsub = onSnapshot(q, (snap) => {
      setClients(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as Client)
          .filter((c) => c.status !== "retired"),
      );
    });
    return () => unsub();
  }, []);

  // Auto-fill amount if client has a monthly fee and the field is still empty
  useEffect(() => {
    const selected = clients.find((c) => c.id === clientId);
    if (selected && selected.monthlyFee && amount === "") {
      setAmount(selected.monthlyFee.toString());
    }
  }, [clientId, clients, amount]);

  const handleFile = (f: File) => {
    const allowed = [
      "image/jpeg",
      "image/png",
      "image/webp",
      "application/pdf",
    ];
    if (!allowed.includes(f.type)) {
      setError("Formato no soportado (PNG, JPG, PDF).");
      return;
    }
    if (f.size > 10 * 1024 * 1024) {
      setError("El archivo excede los 10MB.");
      return;
    }
    setError(null);
    setFile(f);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!clientId) {
      setError("Selecciona un cliente.");
      return;
    }
    const amountNum = parseFloat(amount);
    if (isNaN(amountNum) || amountNum < 0) {
      setError("Monto inválido.");
      return;
    }

    // ── Fase 1: Convertir imagen ANTES de activar loading ───────────────────
    // (evita que React agrupe todos los setState y no muestre el progreso)
    let imageBase64: string | null = null;
    if (file) {
      setLoading(true);
      setUploadProgress(10);
      try {
        imageBase64 = await fileToBase64(file);
      } catch (convErr: any) {
        setError("No se pudo procesar la imagen. Intenta con otro archivo.");
        setLoading(false);
        setUploadProgress(0);
        return;
      }

      // Validar que el Base64 no supere ~900KB (límite Firestore ~1MB por doc)
      const base64SizeKB = Math.round((imageBase64.length * 3) / 4 / 1024);
      if (base64SizeKB > 900) {
        setError(
          `La imagen ocupa ${base64SizeKB}KB comprimida. Usa una imagen más pequeña (< 900KB).`,
        );
        setLoading(false);
        setUploadProgress(0);
        return;
      }
      setUploadProgress(80);
    } else {
      setLoading(true);
    }

    // ── Fase 2: Guardar en Firestore ─────────────────────────────────────────
    try {

      const client = clients.find((c) => c.id === clientId);
      const monthStr = String(pMonth).padStart(2, "0");
      const periodValue = `${pYear}-${monthStr}`;

      // Get the next sequential receipt code
      const paymentsSnap = await getDocs(
        query(
          collection(db, "payments"),
          orderBy("receiptCode", "desc"),
          limit(1),
        ),
      );
      const lastPayment = paymentsSnap.docs[0];
      const lastCode = lastPayment
        ? parseInt(lastPayment.data().receiptCode || "0")
        : 0;
      const nextReceiptNumber = lastCode + 1;

      const payment = {
        clientId,
        companyName: client?.name || "Cliente desconocido",
        receiptCode: String(nextReceiptNumber).padStart(2, "0"),
        description,
        amount: amountNum,
        date,
        month: periodValue,
        paymentMethod,
        serviceType,
        status,
        imageUrl: null,       // reservado para compatibilidad con registros viejos
        imagePath: null,      // reservado para compatibilidad con registros viejos
        imageBase64,          // imagen embebida en Base64
        createdAt: serverTimestamp(),
      };

      await addDoc(collection(db, "payments"), payment);
      setUploadProgress(100);
      setSuccess(true);
      setTimeout(() => {
        resetForm();
        onClose();
      }, 1500);
    } catch (err: any) {
      // Detectar si Firestore rechazó por documento demasiado grande
      const msg: string = err.message || "";
      if (msg.includes("exceeds") || msg.includes("size") || msg.toLowerCase().includes("invalid")) {
        setError("El comprobante es demasiado grande para guardarse. Usa una imagen más pequeña.");
      } else {
        setError(msg || "Error al guardar el registro.");
      }
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setClientId("");
    setDescription("");
    setAmount("");
    setPaymentMethod("transferencia");
    setServiceType("mensualidad");
    setFile(null);
    setSuccess(false);
    setUploadProgress(0);
  };

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(2,6,23,0.7)",
              backdropFilter: "blur(4px)",
              zIndex: 99,
            }}
          />
        )}
      </AnimatePresence>

      <motion.aside
        initial={{ x: "100%" }}
        animate={{ x: open ? 0 : "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          height: "100vh",
          width: 440,
          maxWidth: "100vw",
          background: "#0f172a",
          borderLeft: "1px solid var(--border)",
          zIndex: 1000,
          display: "flex",
          flexDirection: "column",
          padding: 32,
          overflowY: "auto",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 32,
          }}
        >
          <h2 style={{ fontSize: 22, fontWeight: 800 }}>Registrar Pago</h2>
          <button
            onClick={onClose}
            style={{
              background: "transparent",
              border: "none",
              cursor: "pointer",
              color: "white",
            }}
          >
            <X size={20} />
          </button>
        </div>

        {success ? (
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 16,
            }}
          >
            <CheckCircle2 size={64} color="var(--emerald)" />
            <p style={{ fontSize: 18, fontWeight: 700 }}>
              ¡Pago registrado con éxito!
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            style={{ display: "flex", flexDirection: "column", gap: 20 }}
          >
            <div className="field">
              <label>
                <Info size={14} /> Cliente / Empresa
              </label>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                required
              >
                <option value="">Seleccionar cliente...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.rut})
                  </option>
                ))}
              </select>
            </div>

            <div className="field">
              <label>
                <CreditCard size={14} /> Monto Recibido ($)
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                required
              />
            </div>

            <div className="field">
              <label>
                <Calendar size={14} /> Periodo Correspondiente
              </label>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 12,
                }}
              >
                <select
                  value={pMonth}
                  onChange={(e) => setPMonth(Number(e.target.value))}
                >
                  {[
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
                  ].map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  value={pYear}
                  onChange={(e) => setPYear(Number(e.target.value))}
                />
              </div>
            </div>

            <div className="field">
              <label>Fecha del Pago</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label>Tipo de Pago</label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as PaymentMethod)
                }
              >
                <option value="transferencia">Transferencia</option>
                <option value="efectivo">Efectivo</option>
                <option value="cheque">Cheque</option>
                <option value="deposito">Depósito</option>
                <option value="otro">Otro</option>
              </select>
            </div>

            <div className="field">
              <label>Estado del Pago</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PaymentStatus)}
              >
                <option value="paid">Confirmado / Pagado</option>
                <option value="pending">Pendiente de Revisión</option>
              </select>
            </div>

            <div className="field">
              <label>Tipo de Servicio</label>
              <select
                value={serviceType}
                onChange={(e) => setServiceType(e.target.value as ServiceType)}
              >
                <option value="mensualidad">Mensualidad</option>
                <option value="operacion_renta">Operación Renta</option>
                <option value="asesoria">Asesoría</option>
              </select>
            </div>

            <div className="field">
              <label>Comprobante de Transferencia (Opcional)</label>
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files[0];
                  if (f) handleFile(f);
                }}
                style={{
                  border: `2px dashed ${dragging ? "var(--emerald)" : "var(--border)"}`,
                  borderRadius: 12,
                  padding: 24,
                  textAlign: "center",
                  cursor: "pointer",
                  background: dragging
                    ? "rgba(16,185,129,0.05)"
                    : "rgba(255,255,255,0.02)",
                }}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFile(f);
                  }}
                />
                <CloudUpload
                  size={32}
                  style={{ marginBottom: 8, color: "var(--text-tertiary)" }}
                />
                <p style={{ fontSize: 13, color: "var(--text-secondary)" }}>
                  {file ? file.name : "Arrastra el comprobante o haz clic"}
                </p>
                <p
                  style={{
                    fontSize: 11,
                    color: "var(--text-tertiary)",
                    marginTop: 4,
                  }}
                >
                  PDF, PNG o JPG (Máx 10MB)
                </p>
              </div>
            </div>

            {error && (
              <div
                style={{
                  color: "#ef4444",
                  fontSize: 13,
                  background: "rgba(239,68,68,0.1)",
                  padding: 12,
                  borderRadius: 8,
                }}
              >
                {error}
              </div>
            )}

            {loading && file && (
              <div style={{ marginTop: 12 }}>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--text-secondary)",
                    marginBottom: 4,
                  }}
                >
                  {uploadProgress < 80
                    ? `Procesando imagen... ${uploadProgress}%`
                    : uploadProgress < 100
                      ? `Guardando registro... ${uploadProgress}%`
                      : "✓ ¡Listo!"}
                </div>
                <div
                  style={{
                    width: "100%",
                    height: 6,
                    background: "rgba(255,255,255,0.1)",
                    borderRadius: 3,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${uploadProgress}%`,
                      height: "100%",
                      background: "var(--emerald)",
                      transition: "width 0.4s ease",
                    }}
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                height: 52,
                fontSize: 16,
                fontWeight: 700,
                marginTop: 12,
                cursor: loading ? "wait" : "pointer",
              }}
            >
              {loading ? "Guardando..." : "Guardar Registro"}
            </button>
          </form>
        )}
      </motion.aside>
      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>
    </>
  );
}
