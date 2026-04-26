import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  collection,
  addDoc,
  serverTimestamp,
  doc,
  updateDoc,
} from "firebase/firestore";
import { db } from "../firebase";
import { formatRut, getRutErrorMessage } from "../utils/rut";
import type { ClientCategory, Client, ClientStatus } from "../types/payment";
import {
  X,
  Plus,
  Building2,
  User,
  Edit3,
  Eye,
  EyeOff,
  ShieldCheck,
  Briefcase,
  CreditCard,
  MapPin,
  ExternalLink,
} from "lucide-react";

const CLIENT_CATEGORIES: Record<
  ClientCategory,
  { label: string; color: string }
> = {
  sociedad: { label: "Jurídica", color: "#3b82f6" },
  natural: { label: "Natural", color: "#10b981" },
  imposiciones: { label: "Imp.", color: "#f59e0b" },
};

interface Props {
  isOpen: boolean;
  onClose: () => void;
  clientToEdit?: Client | null;
}

export default function AddClientForm({
  isOpen,
  onClose,
  clientToEdit,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{
    rut?: string;
    repRut?: string;
  }>({});
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [isReadOnly, setIsReadOnly] = useState(true);

  const [formData, setFormData] = useState({
    name: "",
    rut: "",
    category: "sociedad" as ClientCategory,
    status: "active" as ClientStatus,
    repName: "",
    repRut: "",
    keySii: "",
    keySiiRep: "",
    keyPrevired: "",
    keyClaveUnica: "",
    keyCertDigital: "",
    ret3: false,
    ret13: false,
    hasIva: true,
    taxCategory: "1ra Categoría",
    address: "",
    startDate: "",
    activity: "",
    activityCode: "",
    paymentDay: 5,
    monthlyFee: 0,
  });

  useEffect(() => {
    if (isOpen) {
      if (clientToEdit) {
        setFormData({
          name: clientToEdit.name,
          rut: clientToEdit.rut,
          category: clientToEdit.category || "sociedad",
          status: clientToEdit.status || "active",
          repName: clientToEdit.repName || "",
          repRut: clientToEdit.repRut || "",
          keySii: clientToEdit.keySii || "",
          keySiiRep: clientToEdit.keySiiRep || "",
          keyPrevired: clientToEdit.keyPrevired || "",
          keyClaveUnica: clientToEdit.keyClaveUnica || "",
          keyCertDigital: clientToEdit.keyCertDigital || "",
          ret3: !!clientToEdit.ret3,
          ret13: !!clientToEdit.ret13,
          hasIva: !!clientToEdit.hasIva,
          taxCategory: clientToEdit.taxCategory || "1ra Categoría",
          address: clientToEdit.address || "",
          startDate: clientToEdit.startDate || "",
          activity: clientToEdit.activity || "",
          activityCode: clientToEdit.activityCode || "",
          paymentDay: clientToEdit.paymentDay || 5,
          monthlyFee: clientToEdit.monthlyFee || 0,
        });
      } else {
        setFormData({
          name: "",
          rut: "",
          category: "sociedad",
          status: "active",
          repName: "",
          repRut: "",
          keySii: "",
          keySiiRep: "",
          keyPrevired: "",
          keyClaveUnica: "",
          keyCertDigital: "",
          ret3: false,
          ret13: false,
          hasIva: true,
          taxCategory: "1ra Categoría",
          address: "",
          startDate: "",
          activity: "",
          activityCode: "",
          paymentDay: 5,
          monthlyFee: 0,
        });
      }
      setError(null);
      setFieldErrors({});
      setLoading(false);
      setShowKeys({});
      setIsReadOnly(!!clientToEdit);
    }
  }, [isOpen, clientToEdit]);

  const toggleKey = (key: string) =>
    setShowKeys((prev) => ({ ...prev, [key]: !prev[key] }));

  const validateRutField = (field: "rut" | "repRut", value: string) => {
    const message = getRutErrorMessage(value);
    setFieldErrors((prev) => ({ ...prev, [field]: message || undefined }));
    return !message;
  };

  const handleRutChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    field: "rut" | "repRut",
  ) => {
    const formatted = formatRut(e.target.value);
    setFormData({ ...formData, [field]: formatted });
    if (formatted) {
      validateRutField(field, formatted);
    } else {
      setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const rutValid = formData.rut
      ? validateRutField("rut", formData.rut)
      : true;
    const repRutValid = formData.repRut
      ? validateRutField("repRut", formData.repRut)
      : true;
    if (!rutValid || !repRutValid) {
      setError("Corrige los RUT marcados antes de enviar.");
      return;
    }

    if (loading) return;
    setLoading(true);
    setError(null);

    try {
      if (clientToEdit) {
        await updateDoc(doc(db, "clients", clientToEdit.id), {
          ...formData,
          updatedAt: serverTimestamp(),
        });
      } else {
        await addDoc(collection(db, "clients"), {
          ...formData,
          createdAt: serverTimestamp(),
        });
      }
      onClose();
    } catch (err: any) {
      setError(err.message || "Error al guardar el cliente");
    } finally {
      setLoading(false);
    }
  };

  const SectionTitle = ({
    icon: Icon,
    title,
  }: {
    icon: any;
    title: string;
  }) => (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        marginTop: 12,
        marginBottom: 12,
        borderBottom: "1px solid var(--border)",
        paddingBottom: 8,
      }}
    >
      <Icon size={16} strokeWidth={2.5} style={{ color: "var(--emerald)" }} />
      <h3
        style={{
          fontSize: 13,
          fontWeight: 700,
          textTransform: "uppercase",
          letterSpacing: "0.5px",
          color: "var(--text-secondary)",
        }}
      >
        {title}
      </h3>
    </div>
  );

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            zIndex: 1000,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "20px",
            background: "rgba(0,0,0,0.85)",
            backdropFilter: "blur(8px)",
          }}
        >
          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            style={{
              background: "#0f172a",
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-xl)",
              width: "100%",
              maxWidth: "800px",
              maxHeight: "90vh",
              overflowY: "auto",
              padding: "32px",
              position: "relative",
              boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.5)",
            }}
          >
            <button
              onClick={onClose}
              style={{
                position: "absolute",
                top: 20,
                right: 20,
                background: "none",
                border: "none",
                color: "var(--text-tertiary)",
                cursor: "pointer",
              }}
            >
              <X size={20} />
            </button>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                marginBottom: 28,
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: "rgba(16, 185, 129, 0.1)",
                  color: "var(--emerald)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {clientToEdit ? (
                  isReadOnly ? (
                    <Eye size={22} />
                  ) : (
                    <Edit3 size={22} />
                  )
                ) : (
                  <Plus size={22} />
                )}
              </div>
              <div style={{ flex: 1 }}>
                <h2
                  style={{
                    fontSize: 24,
                    fontWeight: 800,
                    fontFamily: "var(--font-display)",
                  }}
                >
                  {clientToEdit
                    ? isReadOnly
                      ? "Ver Expediente"
                      : "Editar Expediente"
                    : "Nueva Ficha de Cliente"}
                </h2>
              </div>
              {clientToEdit && isReadOnly && (
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setIsReadOnly(false)}
                    className="btn-secondary"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 16px",
                    }}
                  >
                    <Edit3 size={16} /> Modificar
                  </button>
                  <button
                    type="button"
                    title="Copiar RUT y abrir SII"
                    onClick={async (e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      if (formData.rut) {
                        try {
                          await navigator.clipboard.writeText(formData.rut);
                        } catch (err) {
                          console.warn("No se pudo copiar el RUT", err);
                        }
                      }
                      window.open(
                        "https://zeusr.sii.cl//AUT2000/InicioAutenticacion/IngresoRutClave.html?https://misiir.sii.cl/cgi_misii/siihome.cgi",
                        "_blank"
                      );
                    }}
                    className="btn-secondary"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      padding: "8px 16px",
                      color: "#3b82f6",
                      borderColor: "#3b82f620",
                      background: "#3b82f610",
                    }}
                  >
                    <ExternalLink size={16} /> SII
                  </button>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSubmit}
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: "0 24px",
              }}
            >
              {/* SECTION 1: DATOS BASICOS */}
              <div style={{ gridColumn: "1 / -1" }}>
                <SectionTitle icon={Building2} title="Identificación Empresa" />
              </div>
              <div className="field">
                <label>Razón Social / Nombre</label>
                <input
                  type="text"
                  value={formData.name}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      name: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="EJ: INVERSIONES ABC SPA"
                  required
                />
              </div>
              <div className="field">
                <label>RUT Empresa</label>
                <input
                  type="text"
                  value={formData.rut}
                  disabled={isReadOnly}
                  onChange={(e) => handleRutChange(e, "rut")}
                  onBlur={(e) => validateRutField("rut", e.target.value)}
                  placeholder="12345678-9"
                  required
                  style={{
                    borderColor: fieldErrors.rut
                      ? "var(--color-overdue)"
                      : undefined,
                  }}
                />
                {fieldErrors.rut && (
                  <p
                    style={{
                      color: "var(--color-overdue)",
                      fontSize: 12,
                      marginTop: 6,
                    }}
                  >
                    {fieldErrors.rut}
                  </p>
                )}
              </div>
              <div
                className="field"
                style={{ gridColumn: "1 / -1", marginBottom: 12 }}
              >
                <label>Categoría de Cliente</label>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3, 1fr)",
                    gap: 8,
                  }}
                >
                  {(Object.keys(CLIENT_CATEGORIES) as ClientCategory[]).map(
                    (cat) => (
                      <button
                        key={cat}
                        type="button"
                        disabled={isReadOnly}
                        onClick={() =>
                          setFormData({ ...formData, category: cat })
                        }
                        style={{
                          padding: "10px",
                          borderRadius: "var(--radius-md)",
                          fontSize: 11,
                          fontWeight: 700,
                          border: `1px solid ${formData.category === cat ? CLIENT_CATEGORIES[cat].color : "var(--border)"}`,
                          background:
                            formData.category === cat
                              ? `${CLIENT_CATEGORIES[cat].color}15`
                              : "transparent",
                          color:
                            formData.category === cat
                              ? CLIENT_CATEGORIES[cat].color
                              : "var(--text-secondary)",
                          cursor: "pointer",
                        }}
                      >
                        {CLIENT_CATEGORIES[cat].label}
                      </button>
                    ),
                  )}
                </div>
              </div>

              {/* SECTION 2: REPRESENTACIÓN */}
              <div style={{ gridColumn: "1 / -1" }}>
                <SectionTitle icon={User} title="Representante Legal" />
              </div>
              <div className="field">
                <label>Nombre Representante</label>
                <input
                  type="text"
                  value={formData.repName}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    setFormData({ ...formData, repName: e.target.value })
                  }
                  placeholder="Nombre completo"
                />
              </div>
              <div className="field">
                <label>RUT Representante</label>
                <input
                  type="text"
                  value={formData.repRut}
                  disabled={isReadOnly}
                  onChange={(e) => handleRutChange(e, "repRut")}
                  onBlur={(e) => validateRutField("repRut", e.target.value)}
                  placeholder="12345678-9"
                  style={{
                    borderColor: fieldErrors.repRut
                      ? "var(--color-overdue)"
                      : undefined,
                  }}
                />
                {fieldErrors.repRut && (
                  <p
                    style={{
                      color: "var(--color-overdue)",
                      fontSize: 12,
                      marginTop: 6,
                    }}
                  >
                    {fieldErrors.repRut}
                  </p>
                )}
              </div>

              {/* SECTION 3: CLAVES (SENSITIVE) */}
              <div style={{ gridColumn: "1 / -1" }}>
                <SectionTitle icon={ShieldCheck} title="Caja Fuerte (Claves)" />
              </div>
              {[
                { label: "Clave SII Empresa", key: "keySii" },
                { label: "Clave SII Representante", key: "keySiiRep" },
                { label: "Clave Previred", key: "keyPrevired" },
                { label: "Clave Única", key: "keyClaveUnica" },
              ].map((f) => (
                <div className="field" key={f.key}>
                  <label>{f.label}</label>
                  <div style={{ position: "relative" }}>
                    <input
                      type={showKeys[f.key] ? "text" : "password"}
                      value={(formData as any)[f.key]}
                      disabled={isReadOnly}
                      onChange={(e) =>
                        setFormData({ ...formData, [f.key]: e.target.value })
                      }
                      style={{ paddingRight: 40 }}
                    />
                    <button
                      type="button"
                      onClick={() => toggleKey(f.key)}
                      style={{
                        position: "absolute",
                        right: 8,
                        top: "50%",
                        transform: "translateY(-50%)",
                        background: "none",
                        border: "none",
                        color: "var(--text-tertiary)",
                        cursor: "pointer",
                      }}
                    >
                      {showKeys[f.key] ? (
                        <EyeOff size={16} />
                      ) : (
                        <Eye size={16} />
                      )}
                    </button>
                  </div>
                </div>
              ))}
              <div className="field" style={{ gridColumn: "1 / -1" }}>
                <label>Clave Certificado Digital</label>
                <div style={{ position: "relative" }}>
                  <input
                    type={showKeys.keyCertDigital ? "text" : "password"}
                    value={formData.keyCertDigital}
                    disabled={isReadOnly}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        keyCertDigital: e.target.value,
                      })
                    }
                    style={{ paddingRight: 40 }}
                  />
                  <button
                    type="button"
                    onClick={() => toggleKey("keyCertDigital")}
                    style={{
                      position: "absolute",
                      right: 8,
                      top: "50%",
                      transform: "translateY(-50%)",
                      background: "none",
                      border: "none",
                      color: "var(--text-tertiary)",
                      cursor: "pointer",
                    }}
                  >
                    {showKeys.keyCertDigital ? (
                      <EyeOff size={16} />
                    ) : (
                      <Eye size={16} />
                    )}
                  </button>
                </div>
              </div>

              {/* SECTION 4: CONFIGURACIÓN CONTABLE */}
              <div style={{ gridColumn: "1 / -1" }}>
                <SectionTitle
                  icon={Briefcase}
                  title="Configuración Contable / Tributaria"
                />
              </div>
              <div className="field">
                <label>Categoría Tributaria</label>
                <select
                  value={formData.taxCategory}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    setFormData({ ...formData, taxCategory: e.target.value })
                  }
                >
                  <option>1ra Categoría</option>
                  <option>2da Categoría</option>
                  <option>Exento</option>
                </select>
              </div>
              <div className="field">
                <label>Impuestos / Retenciones</label>
                <div style={{ display: "flex", gap: 12, marginTop: 8 }}>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      cursor: "pointer",
                      fontSize: 12,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={formData.ret3}
                      disabled={isReadOnly}
                      onChange={(e) =>
                        setFormData({ ...formData, ret3: e.target.checked })
                      }
                      style={{
                        width: "auto",
                        WebkitAppearance: "checkbox",
                        appearance: "checkbox",
                        padding: 0,
                      }}
                    />{" "}
                    Ret. 3%
                  </label>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      cursor: "pointer",
                      fontSize: 12,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={formData.ret13}
                      disabled={isReadOnly}
                      onChange={(e) =>
                        setFormData({ ...formData, ret13: e.target.checked })
                      }
                      style={{
                        width: "auto",
                        WebkitAppearance: "checkbox",
                        appearance: "checkbox",
                        padding: 0,
                      }}
                    />{" "}
                    Ret. 14.5%
                  </label>
                  <label
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 6,
                      cursor: "pointer",
                      fontSize: 12,
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={formData.hasIva}
                      disabled={isReadOnly}
                      onChange={(e) =>
                        setFormData({ ...formData, hasIva: e.target.checked })
                      }
                      style={{
                        width: "auto",
                        WebkitAppearance: "checkbox",
                        appearance: "checkbox",
                        padding: 0,
                      }}
                    />{" "}
                    Declara IVA
                  </label>
                </div>
              </div>

              {/* SECTION 5: ACTIVIDAD Y DIRECCION */}
              <div style={{ gridColumn: "1 / -1" }}>
                <SectionTitle icon={MapPin} title="Actividad Económica" />
              </div>
              <div className="field">
                <label>Dirección</label>
                <input
                  type="text"
                  value={formData.address}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    setFormData({ ...formData, address: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Fecha Inicio Actividades</label>
                <input
                  type="date"
                  value={formData.startDate}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    setFormData({ ...formData, startDate: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Giro / Actividad</label>
                <input
                  type="text"
                  value={formData.activity}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    setFormData({ ...formData, activity: e.target.value })
                  }
                />
              </div>
              <div className="field">
                <label>Código Actividad</label>
                <input
                  type="text"
                  value={formData.activityCode}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    setFormData({ ...formData, activityCode: e.target.value })
                  }
                />
              </div>

              {/* SECTION 6: PAGOS */}
              <div style={{ gridColumn: "1 / -1" }}>
                <SectionTitle icon={CreditCard} title="Condiciones de Pago" />
              </div>
              <div className="field">
                <label>Día de Pago (1-31)</label>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={formData.paymentDay}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      paymentDay: Number(e.target.value),
                    })
                  }
                />
              </div>
              <div className="field">
                <label>Mensualidad Base ($)</label>
                <input
                  type="number"
                  value={formData.monthlyFee}
                  disabled={isReadOnly}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      monthlyFee: Number(e.target.value),
                    })
                  }
                />
              </div>

              {error && (
                <div
                  style={{
                    gridColumn: "1 / -1",
                    color: "#ef4444",
                    fontSize: 13,
                    background: "rgba(239,68,68,0.1)",
                    padding: 12,
                    borderRadius: 8,
                    marginTop: 12,
                  }}
                >
                  {error}
                </div>
              )}

              <div
                style={{
                  gridColumn: "1 / -1",
                  marginTop: 32,
                  display: "flex",
                  gap: 12,
                }}
              >
                {isReadOnly ? (
                  <button
                    type="button"
                    onClick={onClose}
                    className="btn-secondary"
                    style={{ flex: 1, height: 50 }}
                  >
                    Cerrar
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        clientToEdit ? setIsReadOnly(true) : onClose()
                      }
                      className="btn-secondary"
                      style={{ flex: 1, height: 50 }}
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="btn-primary"
                      style={{
                        flex: 2,
                        height: 50,
                        background: "var(--emerald)",
                        fontSize: 16,
                        fontWeight: 700,
                      }}
                    >
                      {loading
                        ? "Guardando..."
                        : clientToEdit
                          ? "Actualizar Expediente"
                          : "Crear Registro de Cliente"}
                    </button>
                  </>
                )}
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
