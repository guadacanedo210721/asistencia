import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  LogOut, 
  Cpu, 
  LayoutDashboard, 
  Users, 
  Clock, 
  History, 
  Settings, 
  MapPin, 
  Activity, 
  Search, 
  ShieldCheck,
  CheckCircle2,
  Calendar,
  AlertTriangle,
  QrCode,
  Trash2,
  Save,
  Check
} from "lucide-react";
import { Employee, AttendanceRecord, UserRole, Schedule, Branch, SystemSettings } from "./types";
import LoginForm from "./components/LoginForm";
import EmployeePortal from "./components/EmployeePortal";
import AdminPanel from "./components/AdminPanel";
import QRScanner from "./components/QRScanner";
import EccoLogo from "./components/EccoLogo";

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<Employee | null>(null);
  
  // App state synchronized from API backends
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [attendances, setAttendances] = useState<AttendanceRecord[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [systemSettings, setSystemSettings] = useState<SystemSettings | null>(null);

  const [enterpriseName, setEnterpriseName] = useState("ECCOBIONICS");
  const [gracePeriod, setGracePeriod] = useState(15);
  const [webcamEnabled, setWebcamEnabled] = useState(true);
  const [livenessRequired, setLivenessRequired] = useState(true);

  useEffect(() => {
    if (systemSettings) {
      setEnterpriseName(systemSettings.enterpriseName);
      setGracePeriod(systemSettings.gracePeriodMinutes);
      setWebcamEnabled(systemSettings.allowWebcamVerification);
      setLivenessRequired(systemSettings.requireLiveness);
    }
  }, [systemSettings]);

  // Navigation tab for master admin panel
  const [activeMenu, setActiveMenu] = useState<"dashboard" | "personal" | "qr" | "settings">("dashboard");

  const [showConfigResetConfirm, setShowConfigResetConfirm] = useState(false);
  const [isConfigResetting, setIsConfigResetting] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState(false);

  const [boliviaTime, setBoliviaTime] = useState("");
  const [boliviaDate, setBoliviaDate] = useState("");

  // Live Bolivia Clock (UTC-4)
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const formatterTime = new Intl.DateTimeFormat("es-BO", {
        timeZone: "America/La_Paz",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      });
      const formatterDate = new Intl.DateTimeFormat("es-BO", {
        timeZone: "America/La_Paz",
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric"
      });
      setBoliviaTime(formatterTime.format(now));
      setBoliviaDate(formatterDate.format(now).toUpperCase());
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  // Fetch initial state when session is active
  useEffect(() => {
    if (token) {
      fetchData();
    }
  }, [token]);

  const fetchData = async () => {
    try {
      const [empRes, attRes, brRes, schRes, setRes] = await Promise.all([
        fetch("/api/employees"),
        fetch("/api/attendance"),
        fetch("/api/branches"),
        fetch("/api/schedules"),
        fetch("/api/settings")
      ]);

      if (empRes.ok) setEmployees(await empRes.json());
      if (attRes.ok) setAttendances(await attRes.json());
      if (brRes.ok) setBranches(await brRes.json());
      if (schRes.ok) setSchedules(await schRes.json());
      if (setRes.ok) setSystemSettings(await setRes.json());
    } catch (err) {
      console.error("Failed to compile database fetch registers:", err);
    }
  };

  const handleLoginSuccess = (employee: Employee, authToken: string) => {
    setUser(employee);
    setToken(authToken);
    // If logged-in user is normal Employee, switch their menu view directly to personal
    if (employee.role === UserRole.EMPLOYEE) {
      setActiveMenu("personal");
    } else {
      setActiveMenu("dashboard");
    }
  };

  const handleLogout = () => {
    setUser(null);
    setToken(null);
    setEmployees([]);
    setAttendances([]);
  };

  // State handlers to refresh client when admin actions happen
  const handleResetDatabase = async (options?: { clearAttendance?: boolean; clearEmployees?: boolean }) => {
    try {
      const res = await fetch("/api/database/empty", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options || { clearAttendance: true, clearEmployees: true })
      });
      if (res.ok) {
        await fetchData();
        return true;
      }
    } catch (err) {
      console.error("Error resetting database:", err);
    }
    return false;
  };

  const handleUpdateSettings = async (updated: Partial<SystemSettings>) => {
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated)
      });
      if (res.ok) {
        const data = await res.json();
        setSystemSettings(data.settings);
        return true;
      }
    } catch (err) {
      console.error("Error updating settings:", err);
    }
    return false;
  };

  const handleClearAllConfig = async () => {
    try {
      const res = await fetch("/api/settings/clear", { method: "POST" });
      if (res.ok) {
        await fetchData();
        return true;
      }
    } catch (err) {
      console.error("Error clearing all configurations:", err);
    }
    return false;
  };

  const handleDeleteSchedule = async (id: string) => {
    try {
      const res = await fetch(`/api/schedules/${id}`, { method: "DELETE" });
      if (res.ok) {
        await fetchData();
        return true;
      }
    } catch (err) {
      console.error("Error deleting schedule:", err);
    }
    return false;
  };

  const handleDeleteBranch = async (id: string) => {
    try {
      const res = await fetch(`/api/branches/${id}`, { method: "DELETE" });
      if (res.ok) {
        await fetchData();
        return true;
      }
    } catch (err) {
      console.error("Error deleting branch:", err);
    }
    return false;
  };

  const handleAddEmployee = (newEmp: Employee) => {
    setEmployees((prev) => [...prev, newEmp]);
  };

  const handleUpdateEmployee = (id: string, updated: Employee) => {
    setEmployees((prev) => prev.map(e => e.id === id ? updated : e));
    if (user && user.id === id) {
      setUser(updated); // Sync immediate profile changes
    }
  };

  const handleDeleteEmployee = (id: string) => {
    setEmployees((prev) => prev.filter(e => e.id !== id));
  };

  const handleAddAttendance = (record: AttendanceRecord) => {
    // Add or replace attendance record
    setAttendances((prev) => {
      const filtered = prev.filter(a => !(a.employeeId === record.employeeId && a.date === record.date));
      return [record, ...filtered];
    });
  };

  // Render Login state
  if (!token || !user) {
    return (
      <div className="min-h-screen bg-[#030508] relative overflow-hidden flex items-center justify-center p-4">
        {/* Decorative Grid SVG background */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#0c1424_1px,transparent_1px),linear-gradient(to_bottom,#0c1424_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-25"></div>
        <LoginForm onLoginSuccess={handleLoginSuccess} />
      </div>
    );
  }

  // Master Fullstack views (Admin, Supervisor, Employee)
  const isHRStaff = user.role === UserRole.ADMIN || user.role === UserRole.SUPERVISOR;

  return (
    <div className="min-h-screen bg-[#030508] text-slate-100 flex flex-col md:flex-row relative">
      {/* Dynamic ambient halo blur background */}
      <div className="absolute top-[10%] left-[20%] w-[35rem] h-[35rem] bg-cyan-900/5 rounded-full blur-[120px] pointer-events-none select-none"></div>
      <div className="absolute bottom-[10%] right-[10%] w-[35rem] h-[35rem] bg-indigo-900/5 rounded-full blur-[120px] pointer-events-none select-none"></div>

      {/* Futuristic Navigation Sidebar */}
      <aside className="w-full md:w-64 bg-[#060911] border-b md:border-b-0 md:border-r border-slate-900/80 p-5 shrink-0 flex flex-col justify-between relative z-10">
        <div className="space-y-8">
          {/* Main ECCOBIONICS Logo representation */}
          <div className="flex items-center space-x-3 select-none">
            <EccoLogo size="sm" showText={false} />
            <div>
              <span className="font-display font-bold text-lg text-white tracking-wider flex items-center">
                <span>ecco</span>
                <span className="text-cyan-400 font-medium">Bionics</span>
              </span>
              <span className="text-[9px] font-mono uppercase tracking-widest text-slate-500 block">Biometric Hub</span>
            </div>
          </div>

          {/* Navigation Items (Role security active) */}
          <nav className="space-y-1.5 font-mono text-xs uppercase tracking-wider">
            {isHRStaff && (
              <button
                onClick={() => setActiveMenu("dashboard")}
                className={`w-full py-3 px-4 rounded-xl text-left flex items-center space-x-3 transition-all ${
                  activeMenu === "dashboard"
                    ? "bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 glow-cyan font-bold"
                    : "border border-transparent text-slate-400 hover:text-white hover:bg-slate-900/40"
                }`}
              >
                <LayoutDashboard size={16} />
                <span>Consola Admin</span>
              </button>
            )}

            <button
              onClick={() => setActiveMenu("personal")}
              className={`w-full py-3 px-4 rounded-xl text-left flex items-center space-x-3 transition-all ${
                activeMenu === "personal"
                  ? "bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 glow-cyan font-bold"
                  : "border border-transparent text-slate-400 hover:text-white hover:bg-slate-900/40"
              }`}
            >
              <Cpu size={16} />
              <span>{isHRStaff ? "Ver Mi Portal" : "Marcación Biométrica"}</span>
            </button>

            <button
              onClick={() => setActiveMenu("qr")}
              className={`w-full py-3 px-4 rounded-xl text-left flex items-center space-x-3 transition-all ${
                activeMenu === "qr"
                  ? "bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 glow-cyan font-bold"
                  : "border border-transparent text-slate-400 hover:text-white hover:bg-slate-900/40"
              }`}
            >
              <QrCode size={16} />
              <span>Lector QR</span>
            </button>

            <button
              onClick={() => setActiveMenu("settings")}
              className={`w-full py-3 px-4 rounded-xl text-left flex items-center space-x-3 transition-all ${
                activeMenu === "settings"
                  ? "bg-cyan-500/10 border border-cyan-400/30 text-cyan-300 glow-cyan font-bold"
                  : "border border-transparent text-slate-400 hover:text-white hover:bg-slate-900/40"
              }`}
            >
              <Settings size={16} />
              <span>Configuración</span>
            </button>
          </nav>
        </div>

        {/* User Logged summary footer */}
        <div className="pt-6 border-t border-slate-900/80 mt-6 md:mt-0 font-mono text-xs text-left">
          <div className="flex items-center space-x-3 mb-4">
            <div className="w-8 h-8 rounded-full bg-cyan-950 font-display font-medium text-cyan-300 flex items-center justify-center border border-cyan-400/30 select-none">
              {user.name.split(" ").map(w => w[0]).join("")}
            </div>
            <div className="truncate flex-1">
              <p className="text-white font-sans text-xs font-semibold truncate leading-none">{user.name}</p>
              <span className="text-[10px] text-slate-500 truncate mt-0.5 block">{user.role}</span>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-rose-950/20 border border-slate-800 hover:border-rose-500/30 text-slate-400 hover:text-rose-400 transition-colors flex items-center justify-center space-x-2 text-[10px] font-bold uppercase tracking-widest cursor-pointer"
          >
            <LogOut size={13} />
            <span>CERRAR SESIÓN</span>
          </button>
        </div>
      </aside>

      {/* Main Container Viewport (Flex-1) */}
      <div className="flex-1 flex flex-col min-w-0 md:h-screen md:overflow-y-auto">
        {/* Premium Corporate Navbar/Header */}
        <header className="h-16 border-b border-slate-900/80 px-6 flex items-center justify-between z-10 bg-[#060911]/80 backdrop-blur-md sticky top-0">
          {/* Left search mock */}
          <div className="relative hidden md:block max-w-xs w-full">
            <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-500">
              <Search size={14} />
            </span>
            <input
              type="text"
              readOnly
              placeholder="Buscar personal o reportes..."
              className="w-full bg-slate-900 border border-slate-800 rounded-lg py-1 px-8 text-xs font-mono text-slate-400 focus:outline-none focus:border-cyan-400 select-none"
              onClick={() => alert("Función de búsqueda global rápida reservada para supervisor de sala.")}
            />
          </div>

          {/* Right timing widgets */}
          <div className="flex items-center space-x-4 ml-auto font-mono text-xs">
            {/* Live Bolivian Time Display */}
            <div className="text-right bg-slate-950/60 hover:bg-slate-950 px-3.5 py-1.5 rounded-lg border border-cyan-500/20 shadow-inner group transition-all relative">
              <div className="flex items-center justify-end space-x-1.5">
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping"></span>
                <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full absolute"></span>
                <span className="text-glow-cyan text-cyan-400 font-bold font-mono tracking-widest text-[11px] leading-none transition-all group-hover:text-cyan-300">
                  {boliviaTime || "Cargando..."}
                </span>
              </div>
              <span className="text-[9px] text-slate-400 block font-sans tracking-wide mt-0.5 whitespace-nowrap leading-none font-medium">
                {boliviaDate || "BOLIVIA (UTC-4)"}
              </span>
            </div>

            <div className="h-8 w-px bg-slate-900"></div>

            <div className="hidden sm:block text-right">
              <span className="text-cyan-500/85 font-semibold uppercase tracking-wider text-[10px] block">HQ - EL ALTO, BO</span>
              <p className="text-[9px] text-slate-500">CON SOLAR ACTIVO</p>
            </div>
            
            <div className="hidden sm:block h-8 w-px bg-slate-900"></div>

            <div className="text-right">
              <div className="font-semibold text-white uppercase text-[11px] font-sans leading-none">Soporte Técnico ECCO</div>
              <p className="text-[9px] text-cyan-400 font-mono tracking-widest mt-1">EB-SYS ONLINE</p>
            </div>
          </div>
        </header>

        {/* Master body router based on navigation selection */}
        <main className="p-6 md:p-8 flex-1 max-w-7xl w-full mx-auto pb-12">
          <AnimatePresence mode="wait">
            {/* 1. ADMIN DASHBOARD VIEW */}
            {activeMenu === "dashboard" && isHRStaff && (
              <motion.div
                key="dashboard-menu"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
              >
                <div className="mb-6 space-y-1">
                  <h1 className="text-2xl font-display font-medium text-white tracking-wider flex items-center space-x-2">
                    <ShieldCheck size={24} className="text-cyan-400" />
                    <span>Consola de Asistencia Biométrica</span>
                  </h1>
                  <p className="text-xs text-slate-400 max-w-3xl">
                    Monitorea la puntualidad, valida certificados de liveness mediante Gemini AI, registra nuevos patrones dactilares y exporta reportes de asistencia instantáneos.
                  </p>
                </div>

                <AdminPanel
                  initialEmployees={employees}
                  initialAttendances={attendances}
                  branches={branches}
                  schedules={schedules}
                  onAddEmployee={handleAddEmployee}
                  onUpdateEmployee={handleUpdateEmployee}
                  onDeleteEmployee={handleDeleteEmployee}
                  onResetDatabase={handleResetDatabase}
                />
              </motion.div>
            )}

            {/* 2. PERSONAL WORKER ACTIONS VIEW */}
            {activeMenu === "personal" && (
              <motion.div
                key="personal-menu"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
              >
                <div className="mb-6 space-y-1">
                  <h1 className="text-2xl font-display font-medium text-white tracking-wider flex items-center space-x-2">
                    <Cpu size={24} className="text-cyan-400 text-glow-cyan" />
                    <span>Portal de Colaborador ECCOBIONICS</span>
                  </h1>
                  <p className="text-xs text-slate-400">
                    Registra tus ingresos de turno y almuerzo de manera ágil usando tu rostro biométrico o escaneando el código QR seguro de sucursal.
                  </p>
                </div>

                 <EmployeePortal
                  employee={user}
                  attendances={attendances}
                  branches={branches}
                  schedules={schedules}
                  onAddAttendance={handleAddAttendance}
                />
              </motion.div>
            )}

            {/* 2.5. QR CODE READER VIEW */}
            {activeMenu === "qr" && (
              <motion.div
                key="qr-scanner-menu"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
              >
                <div className="mb-6 space-y-1">
                  <h1 className="text-2xl font-display font-medium text-white tracking-wider flex items-center space-x-2">
                    <QrCode size={24} className="text-cyan-400 text-glow-cyan" />
                    <span>Lector de Código QR Seguro</span>
                  </h1>
                  <p className="text-xs text-slate-400">
                    Soporte de lectura de credenciales y llaves de acceso dinámicas QR de ECCOBIONICS.
                  </p>
                </div>

                <QRScanner
                  employees={employees}
                  branches={branches}
                  onAttendanceSuccess={handleAddAttendance}
                />
              </motion.div>
            )}

            {/* 3. SETTINGS & DOCUMENTATION VIEW */}
            {activeMenu === "settings" && (
              <motion.div
                key="settings-menu"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.3 }}
                className="space-y-6 max-w-4xl text-slate-300 font-mono text-xs"
              >
                {/* Confirmation Reset Modal */}
                <AnimatePresence>
                  {showConfigResetConfirm && (
                    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-4">
                      <motion.div
                        initial={{ scale: 0.95, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        exit={{ scale: 0.95, opacity: 0 }}
                        className="glass-panel-heavy p-6 max-w-md w-full border border-rose-500/30 rounded-2xl shadow-2xl relative overflow-hidden bg-[#0a0709]"
                      >
                        {/* Top accent glow line */}
                        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-rose-500 to-transparent"></div>

                        <div className="flex items-center space-x-3 mb-4 text-rose-400">
                          <AlertTriangle size={24} className="animate-pulse text-rose-400" />
                          <h3 className="text-sm font-mono tracking-widest uppercase font-bold text-white">¿Vaciar Todo el Contenido de Configuración?</h3>
                        </div>

                        <p className="text-slate-300 text-xs font-sans leading-relaxed mb-6">
                          Esta acción eliminará <strong className="text-rose-400">todos los turnos y horarios</strong> de nómina, <strong className="text-rose-400">todas las sucursales</strong> registradas y restablecerá los parámetros generales de la empresa a sus valores iniciales. Esto no se puede deshacer.
                        </p>

                        <div className="flex space-x-3 font-mono text-[11px] font-bold">
                          <button
                            onClick={() => setShowConfigResetConfirm(false)}
                            disabled={isConfigResetting}
                            className="flex-1 py-1.5 px-3 border border-slate-800 text-slate-400 rounded-lg hover:bg-slate-900 transition-all select-none cursor-pointer"
                          >
                            CANCELAR
                          </button>
                          <button
                            onClick={async () => {
                              setIsConfigResetting(true);
                              await handleClearAllConfig();
                              setIsConfigResetting(false);
                              setShowConfigResetConfirm(false);
                            }}
                            disabled={isConfigResetting}
                            className="flex-1 py-1.5 px-3 bg-rose-600/25 border border-rose-500/50 text-rose-300 rounded-lg hover:bg-rose-650 hover:text-white transition-all shadow-[0_0_15px_rgba(239,68,68,0.1)] flex items-center justify-center space-x-1.5 select-none cursor-pointer"
                          >
                            {isConfigResetting ? (
                              <span className="animate-spin h-3.5 w-3.5 border-2 border-rose-300 border-t-transparent rounded-full"></span>
                            ) : (
                              <span>CONFIRMAR Y VACIAR</span>
                            )}
                          </button>
                        </div>
                      </motion.div>
                    </div>
                  )}
                </AnimatePresence>

                <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-slate-900 gap-4">
                  <div>
                    <h1 className="text-xl font-display font-medium text-white tracking-wider uppercase">
                      Configuración del Sistema
                    </h1>
                    <p className="text-xs font-sans text-slate-400 mt-1 font-normal">
                      Gestione los parámetros generales corporativos, turnos activos y sucursales georreferenciales.
                    </p>
                  </div>

                  <button
                    onClick={() => setShowConfigResetConfirm(true)}
                    className="py-1.5 px-3 border border-rose-500/30 text-rose-400 font-mono text-[10px] font-bold tracking-wider hover:bg-rose-500/10 transition-all flex items-center space-x-1.5 rounded-lg text-glow-rose cursor-pointer self-start md:self-auto select-none"
                  >
                    <Trash2 size={12} />
                    <span>ELIMINAR CONTENIDO CONFIGURACIÓN</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 leading-relaxed">
                  {/* Left Column: General parameters */}
                  <div className="lg:col-span-5 space-y-6">
                    <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                      <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-widest font-bold flex items-center space-x-2">
                        <Settings size={14} />
                        <span>Parámetros de la Empresa</span>
                      </h3>

                      <div className="space-y-4 font-sans text-xs">
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-slate-400 uppercase">Nombre de la Empresa</label>
                          <input
                            type="text"
                            value={enterpriseName}
                            onChange={(e) => setEnterpriseName(e.target.value)}
                            className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-white font-sans text-xs focus:outline-none focus:border-cyan-500"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-slate-400 uppercase">Tolerancia de Atraso (Minutos)</label>
                          <input
                            type="number"
                            value={gracePeriod}
                            onChange={(e) => setGracePeriod(Number(e.target.value))}
                            className="w-full bg-slate-950 border border-slate-800 rounded px-3 py-1.5 text-white font-mono text-xs focus:outline-none focus:border-cyan-500"
                          />
                        </div>

                        <div className="pt-2 space-y-3 font-mono text-[11px]">
                          <label className="flex items-center space-x-2.5 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={webcamEnabled}
                              onChange={(e) => setWebcamEnabled(e.target.checked)}
                              className="rounded border-slate-800 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-0 bg-[#070506] cursor-pointer"
                            />
                            <span className="text-slate-300">Habilitar Marcación Web</span>
                          </label>

                          <label className="flex items-center space-x-2.5 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={livenessRequired}
                              onChange={(e) => setLivenessRequired(e.target.checked)}
                              className="rounded border-slate-800 text-cyan-500 focus:ring-cyan-500 focus:ring-offset-0 bg-[#070506] cursor-pointer"
                            />
                            <span className="text-slate-300">Exigir Prueba de Vida (Liveness)</span>
                          </label>
                        </div>

                        <div className="pt-3 border-t border-slate-950 flex items-center justify-between">
                          {saveFeedback ? (
                            <span className="text-emerald-400 font-mono text-[10px] font-bold flex items-center space-x-1 animate-pulse">
                              <Check size={12} className="text-emerald-400" />
                              <span>¡GUARDADO!</span>
                            </span>
                          ) : (
                            <span></span>
                          )}

                          <button
                            onClick={async () => {
                              const success = await handleUpdateSettings({
                                enterpriseName,
                                gracePeriodMinutes: gracePeriod,
                                allowWebcamVerification: webcamEnabled,
                                requireLiveness: livenessRequired
                              });
                              if (success) {
                                setSaveFeedback(true);
                                setTimeout(() => setSaveFeedback(false), 3000);
                              }
                            }}
                            className="py-1.5 px-3 bg-cyan-600/20 border border-cyan-500/30 text-cyan-300 font-mono text-[10px] font-bold tracking-wider hover:bg-cyan-500/35 transition-all flex items-center space-x-1.5 rounded-lg select-none cursor-pointer"
                          >
                            <Save size={12} />
                            <span>GUARDAR CAMBIOS</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-900/40 border border-slate-900 space-y-2">
                      <h4 className="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Estado de Parámetros</h4>
                      <div className="space-y-1.5 font-mono text-[10px] text-slate-400">
                        <div className="flex justify-between items-center bg-slate-950/60 p-2 rounded">
                          <span>TURNOS CARGADOS:</span>
                          <span className="text-white font-bold">{schedules.length}</span>
                        </div>
                        <div className="flex justify-between items-center bg-slate-950/60 p-2 rounded">
                          <span>SUCURSALES ASOCIADAS:</span>
                          <span className="text-white font-bold">{branches.length}</span>
                        </div>
                        <div className="flex justify-between items-center bg-slate-950/60 p-2 rounded">
                          <span>IA BIOMÉTRICA RESPONSIVE:</span>
                          <span className={`${livenessRequired ? 'text-emerald-400' : 'text-amber-400'} font-bold`}>
                            {livenessRequired ? "ACTIVA / PRUEBA DE VIDA" : "INACTIVA S/ LIVENESS"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Active lists with delete triggers */}
                  <div className="lg:col-span-7 space-y-6">
                    {/* Schedules Section */}
                    <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 col-span-1">
                      <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-widest font-bold flex items-center space-x-2">
                        <Clock size={14} />
                        <span>Distribución de Turnos y Horarios</span>
                      </h3>

                      <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                        {schedules.length === 0 ? (
                          <div className="text-center py-6 border border-dashed border-slate-800 rounded-lg text-slate-500 font-mono text-[11px]">
                            Consola vacía. No hay turnos creados.
                          </div>
                        ) : (
                          schedules.map((sch) => (
                            <div
                              key={sch.id}
                              className="flex items-center justify-between p-2.5 bg-slate-950 rounded border border-slate-900 hover:border-slate-800 transition-colors"
                            >
                              <div className="font-mono text-[11px] space-y-0.5">
                                <p className="font-bold text-slate-200">{sch.name}</p>
                                <p className="text-[10px] text-slate-400">
                                  Límites: {sch.checkInTime} - {sch.checkOutTime} | Tolerancia: {sch.gracePeriodMinutes} min
                                </p>
                              </div>
                              <button
                                onClick={async () => {
                                  if (window.confirm(`¿Está seguro de que desea eliminar el turno: "${sch.name}"?`)) {
                                    await handleDeleteSchedule(sch.id);
                                  }
                                }}
                                className="p-1 px-1.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-455 hover:border-rose-500/30 transition-colors cursor-pointer select-none"
                                title="Eliminar Turno"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Branches Section */}
                    <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 col-span-1">
                      <h3 className="text-xs font-mono text-cyan-400 uppercase tracking-widest font-bold flex items-center space-x-2">
                        <MapPin size={14} />
                        <span>Puntos Biométricos (Geofencing GPS)</span>
                      </h3>

                      <div className="space-y-2 max-h-[180px] overflow-y-auto pr-1">
                        {branches.length === 0 ? (
                          <div className="text-center py-6 border border-dashed border-slate-800 rounded-lg text-slate-500 font-mono text-[11px]">
                            Consola vacía. No hay sucursales asociadas.
                          </div>
                        ) : (
                          branches.map((br) => (
                            <div
                              key={br.id}
                              className="flex items-center justify-between p-2.5 bg-slate-950 rounded border border-slate-900 hover:border-slate-800 transition-colors"
                            >
                              <div className="font-mono text-[11px] space-y-0.5 max-w-[80%]">
                                <p className="font-bold text-slate-200 truncate">{br.name}</p>
                                <p className="text-[10px] text-slate-400 truncate">{br.address}</p>
                                <p className="text-[9px] text-cyan-400">Radio: {br.radiusMeters} metros</p>
                              </div>
                              <button
                                onClick={async () => {
                                  if (window.confirm(`¿Está seguro de que desea eliminar la sucursal: "${br.name}"?`)) {
                                    await handleDeleteBranch(br.id);
                                  }
                                }}
                                className="p-1 px-1.5 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-455 hover:border-rose-500/30 transition-colors cursor-pointer select-none"
                                title="Eliminar Sucursal"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
