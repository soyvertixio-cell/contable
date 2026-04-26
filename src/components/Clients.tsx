import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  deleteDoc,
  doc,
} from "firebase/firestore";
import { db } from "../firebase";
import type { Client } from "../types/payment";
import AddClientForm from "./AddClientForm";
import { Plus, Eye, Search, Users, ExternalLink, Trash2 } from "lucide-react";

export default function Clients() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);

  useEffect(() => {
    const q = query(collection(db, "clients"), orderBy("name"));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const docs = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as Client)
          .filter((c) => c.status !== "retired");
        setClients(docs);
        setLoading(false);
      },
      (err) => {
        console.error("Error loading clients:", err);
        setLoading(false);
      },
    );
    return () => unsub();
  }, []);

  const filteredClients = clients.filter(
    (c) =>
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.rut.includes(searchTerm),
  );

  const handleEdit = (client: Client) => {
    setSelectedClient(client);
    setIsModalOpen(true);
  };

  const handleAddNew = () => {
    setSelectedClient(null);
    setIsModalOpen(true);
  };

  const handleDelete = async (clientId: string) => {
    const confirmDelete = window.confirm(
      "¿Eliminar esta empresa? Esta acción no se puede deshacer.",
    );
    if (!confirmDelete) return;
    try {
      await deleteDoc(doc(db, "clients", clientId));
    } catch (error) {
      console.error("Error eliminando cliente:", error);
      window.alert(
        "No se pudo eliminar el cliente. Revisa la consola para más detalles.",
      );
    }
  };

  return (
    <div style={{ paddingBottom: 60 }}>
      {/* Header section */}
      <div
        style={{
          marginBottom: 32,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div>
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 32,
              fontWeight: 800,
              letterSpacing: "-0.8px",
              marginBottom: 6,
            }}
          >
            Maestro de Clientes
          </h1>
          <p
            style={{
              color: "var(--text-secondary)",
              fontSize: 14,
              display: "flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Users size={16} /> {clients.length} Clientes activos en el sistema
          </p>
        </div>
        <button
          onClick={handleAddNew}
          className="btn-primary"
          style={{
            height: 44,
            padding: "0 20px",
            borderRadius: "var(--radius-lg)",
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 14,
            fontWeight: 700,
          }}
        >
          <Plus size={18} /> Nuevo Expediente
        </button>
      </div>

      <div style={{ display: "flex", gap: 16, marginBottom: 24 }}>
        <div style={{ position: "relative", flex: 1 }}>
          <Search
            size={18}
            style={{
              position: "absolute",
              left: 14,
              top: "50%",
              transform: "translateY(-50%)",
              color: "var(--text-tertiary)",
            }}
          />
          <input
            type="text"
            placeholder="Buscar por nombre o RUT..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              width: "100%",
              paddingLeft: 44,
              height: 44,
              borderRadius: 12,
              border: "1px solid var(--border)",
              background: "var(--bg-surface)",
              fontSize: 14,
            }}
          />
        </div>
      </div>

      <AddClientForm
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        clientToEdit={selectedClient}
      />

      {/* Table implementation */}
      <div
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
                CLIENTE / EMPRESA
              </th>
              <th
                style={{
                  padding: "16px 24px",
                  color: "var(--text-tertiary)",
                  fontWeight: 600,
                }}
              >
                RUT
              </th>
              <th
                style={{
                  padding: "16px 24px",
                  color: "var(--text-tertiary)",
                  fontWeight: 600,
                }}
              >
                TIPO / REP. LEGAL
              </th>
              <th
                style={{
                  padding: "16px 24px",
                  color: "var(--text-tertiary)",
                  fontWeight: 600,
                }}
              >
                PAGO
              </th>
              <th
                style={{
                  padding: "16px 24px",
                  color: "var(--text-tertiary)",
                  fontWeight: 600,
                  textAlign: "right",
                }}
              >
                ACCIONES
              </th>
            </tr>
          </thead>
          <tbody>
            <AnimatePresence>
              {filteredClients.map((client) => (
                <motion.tr
                  key={client.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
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
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 12 }}
                    >
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 8,
                          background: "rgba(255,255,255,0.05)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontWeight: 700,
                          color: "var(--emerald)",
                          fontSize: 14,
                        }}
                      >
                        {client.name.charAt(0)}
                      </div>
                      <div>
                        <div
                          style={{
                            fontWeight: 600,
                            color: "var(--text-primary)",
                          }}
                        >
                          {client.name}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: "var(--text-tertiary)",
                          }}
                        >
                          {client.address || "Sin dirección"}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td style={{ padding: "16px 24px", fontFamily: "monospace" }}>
                    {client.rut}
                  </td>
                  <td style={{ padding: "16px 24px" }}>
                    <div style={{ fontWeight: 500 }}>
                      {client.repName || "—"}
                    </div>
                    <div
                      style={{
                        fontSize: 11,
                        color: "var(--text-tertiary)",
                        display: "flex",
                        alignItems: "center",
                        gap: 4,
                      }}
                    >
                      <span
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background:
                            client.category === "sociedad"
                              ? "#3b82f6"
                              : "#10b981",
                        }}
                      />
                      {client.category === "sociedad" ? "Jurídica" : "Natural"}
                    </div>
                  </td>
                  <td style={{ padding: "16px 24px" }}>
                    <div style={{ fontWeight: 600 }}>
                      ${client.monthlyFee?.toLocaleString()}
                    </div>
                    <div
                      style={{ fontSize: 11, color: "var(--text-tertiary)" }}
                    >
                      Día {client.paymentDay}
                    </div>
                  </td>
                  <td style={{ padding: "16px 24px", textAlign: "right" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "flex-end",
                        gap: 8,
                      }}
                    >
                      <button
                        onClick={() => handleEdit(client)}
                        className="icon-btn"
                        title="Ver Expediente"
                      >
                        <Eye size={16} />
                      </button>
                      <button
                        onClick={() => handleDelete(client.id)}
                        className="icon-btn"
                        title="Eliminar Empresa"
                        style={{
                          background: "rgba(248,113,113,0.08)",
                          border: "1px solid rgba(248,113,113,0.2)",
                          borderRadius: 10,
                          padding: 10,
                        }}
                      >
                        <Trash2 size={16} color="#f87171" />
                      </button>
                      <button
                        className="icon-btn"
                        title="Copiar RUT y abrir SII"
                        onClick={async (e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          if (client.rut) {
                            try {
                              await navigator.clipboard.writeText(client.rut);
                            } catch (err) {
                              console.warn("No se pudo copiar el RUT", err);
                            }
                          }
                          window.open(
                            "https://zeusr.sii.cl//AUT2000/InicioAutenticacion/IngresoRutClave.html?https://misiir.sii.cl/cgi_misii/siihome.cgi",
                            "_blank"
                          );
                        }}
                        style={{
                          color: "#3b82f6",
                          borderColor: "#3b82f620",
                          background: "#3b82f610",
                        }}
                      >
                        <ExternalLink size={16} />
                      </button>
                    </div>
                  </td>
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>

        {filteredClients.length === 0 && !loading && (
          <div
            style={{
              padding: "60px 0",
              textAlign: "center",
              color: "var(--text-secondary)",
            }}
          >
            No se encontraron clientes para la búsqueda.
          </div>
        )}
      </div>
    </div>
  );
}
