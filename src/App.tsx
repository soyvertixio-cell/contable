import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import Layout from "./components/Layout";
import Dashboard from "./components/Dashboard";
import AddPaymentForm from "./components/AddPaymentForm";
import Clients from "./components/Clients";
import ReportesPage from "./components/ReportesPage";
import type { Tab } from "./types/payment";
import "./index.css";

const pageVariants = {
  initial: { opacity: 0, y: 14 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.28 } },
  exit: { opacity: 0, y: -8, transition: { duration: 0.18 } },
};

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [formOpen, setFormOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  const handleNewPayment = () => setFormOpen(true);

  return (
    <Layout
      activeTab={activeTab}
      onTabChange={setActiveTab}
      onNewPayment={handleNewPayment}
      selectedMonth={selectedMonth}
      onMonthChange={setSelectedMonth}
    >
      <AnimatePresence mode="wait">
        {activeTab === "dashboard" && (
          <motion.div key="dashboard" {...pageVariants}>
            <Dashboard
              selectedMonth={selectedMonth}
              onNewPayment={handleNewPayment}
            />
          </motion.div>
        )}

        {activeTab === "clients" && (
          <motion.div key="clients" {...pageVariants}>
            <Clients />
          </motion.div>
        )}

        {activeTab === "paymentControl" && (
          <motion.div key="paymentControl" {...pageVariants}>
            <ReportesPage />
          </motion.div>
        )}

        {activeTab === "renta" && (
          <motion.div key="renta" {...pageVariants}>
            <ComingSoon label="Operación Renta" />
          </motion.div>
        )}

        {activeTab === "honorarios" && (
          <motion.div key="honorarios" {...pageVariants}>
            <ComingSoon label="Resumen de Honorarios" />
          </motion.div>
        )}

        {activeTab === "retired" && (
          <motion.div key="retired" {...pageVariants}>
            <ComingSoon label="Clientes Retirados" />
          </motion.div>
        )}

        {activeTab === "vouchers" && (
          <motion.div key="vouchers" {...pageVariants}>
            <ComingSoon label="Facturación" />
          </motion.div>
        )}

        {activeTab === "settings" && (
          <motion.div key="settings" {...pageVariants}>
            <ComingSoon label="Configuración" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Global slide-in form */}
      <AddPaymentForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        selectedMonth={selectedMonth}
      />
    </Layout>
  );
}

// ── Placeholder for unimplemented tabs ──────────────────────────────────────
function ComingSoon({ label }: { label: string }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "60vh",
        gap: 12,
        color: "var(--text-secondary)",
      }}
    >
      <svg
        width="40"
        height="40"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        viewBox="0 0 24 24"
        style={{ opacity: 0.4 }}
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 8v4M12 16h.01" />
      </svg>
      <p
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 18,
          fontWeight: 600,
          color: "var(--text-primary)",
        }}
      >
        {label}
      </p>
      <p style={{ fontSize: 13 }}>Vista en construcción</p>
    </div>
  );
}
