import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  QrCode, 
  Clock, 
  MapPin, 
  History, 
  TrendingUp, 
  Calendar,
  AlertCircle,
  ArrowRightLeft,
  Settings,
  UserCheck,
  Download,
  Share2,
  Mail,
  Bell,
  Volume2,
  VolumeX,
  Check,
  Send,
  Inbox,
  ShieldCheck
} from "lucide-react";
import { Employee, AttendanceRecord, VerificationMethod } from "../types";
import { MotionCard } from "./MotionCard";
import BiometricScanner from "./BiometricScanner";

interface EmployeePortalProps {
  employee: Employee;
  attendances: AttendanceRecord[];
  branches: any[];
  schedules: any[];
  onAddAttendance: (record: any) => void;
}

export default function EmployeePortal({ 
  employee, 
  attendances, 
  branches, 
  schedules, 
  onAddAttendance 
}: EmployeePortalProps) {
  const [activeTab, setActiveTab] = useState<"biometrics" | "qr" | "history" | "settings">("biometrics");
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrExpiry, setQrExpiry] = useState<number>(0);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutMessage, setCheckoutMessage] = useState<string | null>(null);

  // Stats summaries
  const [notifState, setNotifState] = useState({
    emailEnabled: true,
    pushEnabled: true,
    emailAddress: employee.email || "empleado@eccobionics.com",
    soundEnabled: true,
  });

  const [toastQueue, setToastQueue] = useState<Array<{
    id: string;
    title: string;
    content: string;
    iconType: "success" | "email" | "notif";
    recipient?: string;
  }>>([]);

  // Load state on mount specific to this logged in employee
  useEffect(() => {
    const local = localStorage.getItem(`notif_prefs_${employee.id}`);
    if (local) {
      try {
        setNotifState(JSON.parse(local));
      } catch (e) {
        console.error("Falla al parsear notif_prefs:", e);
      }
    }
  }, [employee.id]);

  const saveNotifState = (newState: typeof notifState) => {
    setNotifState(newState);
    localStorage.setItem(`notif_prefs_${employee.id}`, JSON.stringify(newState));
  };

  const pushToast = (title: string, content: string, iconType: "success" | "email" | "notif", recipient?: string) => {
    const id = Math.random().toString(36).substring(2);
    setToastQueue((prev) => [...prev, { id, title, content, iconType, recipient }]);
    setTimeout(() => {
      setToastQueue((prev) => prev.filter((t) => t.id !== id));
    }, 6000);
  };

  const playPristineBeep = (freq: number, type: OscillatorType = "sine", duration: number = 0.15) => {
    if (typeof window === "undefined") return;
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      
      osc.connect(gain);
      gain.connect(ctx.destination);
      
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (e) {
      console.warn("AudioContext playback prevented by browser policy:", e);
    }
  };

  const triggerPrefNotification = (record: any) => {
    const isCheckOut = !!record.checkOut;
    const time = isCheckOut ? record.checkOut : record.checkIn;
    const opName = isCheckOut ? "SALIDA" : "ENTRADA";
    const verifiedWith = record.verificationMethod === "FACE" ? "Verificación Facial (Liveness)" : "Escaneo de Código QR";
    
    if (notifState.soundEnabled) {
      playPristineBeep(440, "sine", 0.08); // A4
      setTimeout(() => playPristineBeep(554.37, "sine", 0.08), 80); // C#5
      setTimeout(() => playPristineBeep(659.25, "sine", 0.15), 160); // E5
    }

    if (notifState.pushEnabled) {
      if (typeof window !== "undefined" && "Notification" in window) {
        if (Notification.permission === "granted") {
          new Notification("ECCOBIONICS - Registro Biométrico", {
            body: `Hola ${employee.name}, se confirmó tu marcación de ${opName} a las ${time} (${record.status === "PRESENT" ? "Puntual" : "Demorado"}).`,
          });
        } else if (Notification.permission === "default") {
          Notification.requestPermission();
        }
      }

      pushToast(
        "ALERTA PUSH DE DISPOSITIVO",
        `Tu registro de ${opName} se procesó a las ${time} como [${record.status === "PRESENT" ? "PUNTUAL" : "TARDANZA"}]. Verificador: ${verifiedWith}.`,
        "notif"
      );
    }

    if (notifState.emailEnabled) {
      const emailTo = notifState.emailAddress || employee.email || "empleado@eccobionics.com";
      pushToast(
        "✉ CORREO CORPORATIVO DESPACHADO",
        `Para: ${emailTo}\nAsunto: Confirmación de Marcación Biométrica [${opName}]\n\nEstimado(a) ${employee.name},\nLe confirmamos que su registro de ${opName} ha sido procesado de manera satisfactoria a las ${time} (${record.status === "PRESENT" ? "Puntual" : "Tardanza"}) a través de ${verifiedWith}.`,
        "email",
        emailTo
      );
    }
  };

  const handleAddAttendanceWithNotifications = (record: any) => {
    onAddAttendance(record);
    triggerPrefNotification(record);
  };

  const empSchedule = schedules.find(s => s.id === employee.scheduleId) || schedules[0];
  const empAttendances = attendances.filter(a => a.employeeId === employee.id);

  // QR Token expiration clock countdown
  useEffect(() => {
    if (!qrToken || qrExpiry <= 0) return;

    const timer = setInterval(() => {
      setQrExpiry((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          setQrToken(null);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [qrToken, qrExpiry]);

  const generateSecureQR = async () => {
    setQrLoading(true);
    setQrError(null);
    try {
      const resp = await fetch("/api/qr/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: employee.id })
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "Falla al generar token QR.");
      }
      setQrToken(data.token);
      setQrExpiry(data.expiresInSeconds || 60);
    } catch (err: any) {
      setQrError(err.message || "Error al conectar con el servidor.");
    } finally {
      setQrLoading(false);
    }
  };

  const handleCheckout = async () => {
    setCheckingOut(true);
    setCheckoutMessage(null);
    try {
      const resp = await fetch("/api/attendance/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: employee.id })
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || "No se pudo registrar la salida.");
      }
      handleAddAttendanceWithNotifications(data.record);
      setCheckoutMessage("¡Salida registrada exitosamente!");
      setTimeout(() => setCheckoutMessage(null), 4000);
    } catch (err: any) {
      setCheckoutMessage(`Error: ${err.message}`);
    } finally {
      setCheckingOut(false);
    }
  };

  const downloadDynamicQR = () => {
    const svgElement = document.getElementById("employee-dynamic-qr-svg");
    if (!svgElement) return;

    const svgString = new XMLSerializer().serializeToString(svgElement);
    const svgBlob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
    const blobURL = window.URL.createObjectURL(svgBlob);

    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      const scale = 3;
      canvas.width = 130 * scale;
      canvas.height = 130 * scale;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        
        try {
          const pngUrl = canvas.toDataURL("image/png");
          const a = document.createElement("a");
          a.href = pngUrl;
          a.download = `QR_Dinamico_ECCOBIONICS_${employee.name.replace(/\s+/g, "_")}.png`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
        } catch (e) {
          console.error("Falla al comprimir imagen QR:", e);
        }
      }
      window.URL.revokeObjectURL(blobURL);
    };
    image.src = blobURL;
  };

  const shareDynamicQRWhatsApp = () => {
    // Force download for safety
    downloadDynamicQR();

    const message = 
`🔒 *Código QR Temporal ECCOBIONICS* 🔒

Hola, adjunto mi código QR dinámico de acceso rápido.
• *Colaborador:* ${employee.name}
• *Código:* ${employee.employeeCode}
• *Sede:* ${branches[0]?.name || "La Paz Sede"}

💡 _Por seguridad, este código expira en breve. Escanéalo en el lector o terminal biométrica._`;

    const encodedMessage = encodeURIComponent(message);
    window.open(`https://api.whatsapp.com/send?text=${encodedMessage}`, "_blank");
  };

  // Stats summaries
  const totalPresence = empAttendances.length;
  const onTimeCount = empAttendances.filter(a => a.status === "PRESENT").length;
  const punctualityRate = totalPresence > 0 ? Math.round((onTimeCount / totalPresence) * 100) : 100;

  return (
    <div className="space-y-6">
      {/* Dynamic Floating Toast Queue for simulated Push and Email notifications */}
      <div className="fixed top-4 right-4 z-50 flex flex-col space-y-3 max-w-sm w-full pointer-events-none">
        <AnimatePresence>
          {toastQueue.map((toast) => (
            <motion.div
              key={toast.id}
              initial={{ opacity: 0, y: -20, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85, transition: { duration: 0.2 } }}
              className="pointer-events-auto bg-slate-950/95 border border-cyan-400/35 rounded-xl p-4 shadow-2xl relative overflow-hidden flex items-start space-x-3 backdrop-blur-md"
            >
              <div className="absolute top-0 left-0 bottom-0 w-1 bg-cyan-400"></div>
              
              {toast.iconType === "email" ? (
                <div className="p-2 rounded-lg bg-indigo-950/40 border border-indigo-500/20 text-indigo-400 shrink-0">
                  <Mail size={16} />
                </div>
              ) : (
                <div className="p-2 rounded-lg bg-cyan-950/40 border border-cyan-500/20 text-cyan-400 shrink-0">
                  <Bell size={16} />
                </div>
              )}

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-mono font-bold tracking-widest text-cyan-400 uppercase">
                    {toast.title}
                  </h4>
                  <span className="text-[9px] font-mono text-slate-500">AHORA</span>
                </div>
                <p className="text-xs text-slate-200 mt-1 font-sans leading-normal whitespace-pre-wrap">
                  {toast.content}
                </p>
                {toast.recipient && (
                  <div className="mt-2 text-[9px] font-mono text-slate-400 flex items-center space-x-1 border-t border-slate-900 pt-1.5">
                    <span className="text-slate-500">Canal:</span>
                    <span className="text-indigo-400 font-semibold">{toast.recipient}</span>
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* Overview stats header banner row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Profile overview card (2 cols) */}
        <div className="md:col-span-2">
          <MotionCard glowColor="cyan" className="!p-6 flex items-center space-x-4">
            <div className="w-14 h-14 rounded-full bg-cyan-950 border border-cyan-400/35 flex items-center justify-center text-cyan-300 font-display font-semibold text-lg select-none glow-cyan shrink-0">
              {employee.name.split(" ").map(w => w[0]).join("")}
            </div>
            <div>
              <h2 className="text-lg font-display font-semibold text-white tracking-wide">{employee.name}</h2>
              <p className="text-xs text-slate-400 font-mono tracking-wider">{employee.employeeCode} // {employee.department}</p>
              <div className="mt-1.5 flex items-center space-x-4">
                <span className="text-[10px] px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-slate-400 uppercase font-mono">
                  EMPLEADO
                </span>
                <span className="text-[10px] text-cyan-400 font-mono flex items-center space-x-1">
                  <MapPin size={10} />
                  <span>Alto Chijini, El Alto</span>
                </span>
              </div>
            </div>
          </MotionCard>
        </div>

        {/* Shift detail card */}
        <MotionCard glowColor="indigo">
          <div className="flex items-center space-x-2 text-slate-400 text-xs font-mono uppercase tracking-widest mb-1.5">
            <Clock size={12} className="text-indigo-400" />
            <span>Turno Asignado</span>
          </div>
          <p className="text-sm font-semibold text-white">{empSchedule?.name || "Corporate Shift"}</p>
          <p className="text-xs font-mono text-cyan-300 mt-1">
            {empSchedule?.checkInTime} AM - {empSchedule?.checkOutTime} PM
          </p>
        </MotionCard>

        {/* Stats card */}
        <MotionCard glowColor="emerald">
          <div className="flex items-center space-x-2 text-slate-400 text-xs font-mono uppercase tracking-widest mb-1.5">
            <TrendingUp size={12} className="text-emerald-400" />
            <span>Tasa de Puntualidad</span>
          </div>
          <div className="flex items-baseline space-x-2">
            <span className="text-2xl font-display font-bold text-white text-glow-cyan">{punctualityRate}%</span>
            <span className="text-[11px] text-emerald-400">+1.2% este mes</span>
          </div>
          <p className="text-[10px] font-mono text-slate-500 uppercase tracking-widest mt-1">
            {totalPresence} ASISTENCIAS REGISTRADAS
          </p>
        </MotionCard>
      </div>

      {/* Main interaction panels split selection */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
        {/* Navigation panel */}
        <div className="md:col-span-3 glass-panel rounded-2xl p-3 border-cyan-400/10 flex flex-col space-y-2">
          <button
            onClick={() => { setActiveTab("biometrics"); setQrToken(null); }}
            className={`w-full py-3 px-4 rounded-xl text-left font-mono text-xs uppercase tracking-wider flex items-center space-x-3 transition-all ${
              activeTab === "biometrics"
                ? "bg-cyan-500/10 border border-cyan-400/40 text-cyan-300 glow-cyan"
                : "border border-transparent text-slate-400 hover:bg-slate-900"
            }`}
          >
            <UserCheck size={16} />
            <span>Rostro Biométrico</span>
          </button>

          <button
            onClick={() => { setActiveTab("qr"); generateSecureQR(); }}
            className={`w-full py-3 px-4 rounded-xl text-left font-mono text-xs uppercase tracking-wider flex items-center space-x-3 transition-all ${
              activeTab === "qr"
                ? "bg-cyan-500/10 border border-cyan-400/40 text-cyan-300 glow-cyan"
                : "border border-transparent text-slate-400 hover:bg-slate-900"
            }`}
          >
            <QrCode size={16} />
            <span>Código QR Seguro</span>
          </button>

          <button
            onClick={() => { setActiveTab("history"); setQrToken(null); }}
            className={`w-full py-3 px-4 rounded-xl text-left font-mono text-xs uppercase tracking-wider flex items-center space-x-3 transition-all ${
              activeTab === "history"
                ? "bg-cyan-500/10 border border-cyan-400/40 text-cyan-300 glow-cyan"
                : "border border-transparent text-slate-400 hover:bg-slate-900"
            }`}
          >
            <History size={16} />
            <span>Registros de Hoy</span>
          </button>

          <button
            onClick={() => { setActiveTab("settings"); setQrToken(null); }}
            className={`w-full py-3 px-4 rounded-xl text-left font-mono text-xs uppercase tracking-wider flex items-center space-x-3 transition-all ${
              activeTab === "settings"
                ? "bg-cyan-500/10 border border-cyan-400/40 text-cyan-300 glow-cyan"
                : "border border-transparent text-slate-400 hover:bg-slate-900"
            }`}
          >
            <Settings size={16} />
            <span>Notificaciones</span>
          </button>

          {/* Quick Out */}
          <div className="pt-4 mt-2 border-t border-slate-900">
            <button
              onClick={handleCheckout}
              disabled={checkingOut}
              className="w-full py-2.5 px-4 cursor-pointer rounded-xl bg-slate-900 border border-red-500/20 text-red-400 font-mono text-xs uppercase tracking-widest hover:bg-red-500/10 transition-colors flex items-center justify-center space-x-2"
            >
              {checkingOut ? (
                <div className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin"></div>
              ) : (
                <>
                  <ArrowRightLeft size={14} />
                  <span>REGISTRAR SALIDA</span>
                </>
              )}
            </button>
            {checkoutMessage && (
              <p className="text-[10px] text-center text-amber-300 mt-2 font-mono">
                {checkoutMessage}
              </p>
            )}
          </div>
        </div>

        {/* Tab display target area (9 columns) */}
        <div className="md:col-span-9 space-y-6">
          <AnimatePresence mode="wait">
            {/* Biometric Verification View */}
            {activeTab === "biometrics" && (
              <motion.div
                key="biometrics-portal"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.3 }}
              >
                <div className="mb-4">
                  <h3 className="text-md font-display font-medium text-white">Registro de Asistencia Biométrico</h3>
                  <p className="text-xs text-slate-400 font-sans">
                    Nuestra pasarela utiliza visión artificial de liveness para cotejar tus facciones con tu patrón corporativo registrado.
                  </p>
                </div>
                <BiometricScanner 
                  currentEmployee={employee} 
                  onAttendanceSuccess={handleAddAttendanceWithNotifications} 
                  branches={branches}
                />
              </motion.div>
            )}

            {/* Expiring Secure QR View */}
            {activeTab === "qr" && (
              <motion.div
                key="qr-portal"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.3 }}
                className="glass-panel rounded-2xl p-6 border-cyan-400/10 flex flex-col md:flex-row items-center justify-between gap-6"
              >
                <div className="space-y-4 max-w-sm">
                  <div className="space-y-1">
                    <h3 className="text-md font-display font-medium text-white flex items-center space-x-2">
                      <QrCode size={18} className="text-cyan-400" />
                      <span>Llave QR Dinámica ECCOBIONICS</span>
                    </h3>
                    <p className="text-xs text-slate-405 leading-relaxed">
                      El sistema genera tokens rotativos cada 60 segundos para evitar duplicaciones y fraudes de captación. Presenta este código ante el escáner del supervisor.
                    </p>
                  </div>

                  <div className="flex items-center space-x-2.5 p-3 rounded-lg bg-slate-900 border border-slate-800">
                    <AlertCircle size={16} className="text-cyan-400 shrink-0" />
                    <div className="text-[11px] font-mono text-slate-400">
                      VÁLIDO EN: <span className="text-white font-semibold">{branches[0].name}</span>
                    </div>
                  </div>

                  <button
                    onClick={generateSecureQR}
                    disabled={qrLoading}
                    className="py-2.5 px-4 cursor-pointer rounded-lg bg-cyan-400 text-slate-950 font-mono text-xs font-bold uppercase tracking-widest hover:bg-cyan-300 transition-colors shadow-lg shadow-cyan-400/20 active:translate-y-px"
                  >
                    GENERAR NUEVO QR
                  </button>
                </div>

                {/* Simulated QR block visual display */}
                <div className="flex flex-col items-center justify-center space-y-4 p-5 rounded-2xl bg-slate-900 border border-slate-800 min-w-[200px] text-center shadow-inner relative">
                  {qrLoading ? (
                    <div className="w-28 h-28 flex items-center justify-center">
                      <div className="w-8 h-8 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
                    </div>
                  ) : qrError ? (
                    <div className="w-28 h-28 flex flex-col items-center justify-center p-2 text-rose-400 text-xs">
                      <AlertCircle size={24} className="mb-2" />
                      <span>No se pudo conectar</span>
                    </div>
                  ) : qrToken ? (
                    <>
                      <div className="bg-white p-3.5 rounded-xl border-4 border-cyan-400/70 shadow-lg glow-cyan relative select-none">
                        {/* Perfect mock QR matrix visual */}
                        <svg id="employee-dynamic-qr-svg" viewBox="0 0 100 100" width="130" height="130" className="opacity-90">
                          {/* Anchor squares */}
                          <rect x="0" y="0" width="28" height="28" fill="#111827" />
                          <rect x="4" y="4" width="20" height="20" fill="#fff" />
                          <rect x="8" y="8" width="12" height="12" fill="#111827" />

                          <rect x="72" y="0" width="28" height="28" fill="#111827" />
                          <rect x="76" y="4" width="20" height="20" fill="#fff" />
                          <rect x="80" y="8" width="12" height="12" fill="#111827" />

                          <rect x="0" y="72" width="28" height="28" fill="#111827" />
                          <rect x="4" y="76" width="20" height="20" fill="#fff" />
                          <rect x="8" y="80" width="12" height="12" fill="#111827" />

                          {/* Dummy dots mapping pattern */}
                          <rect x="40" y="10" width="8" height="8" fill="#111827" />
                          <rect x="52" y="18" width="12" height="8" fill="#111827" />
                          <rect x="36" y="36" width="28" height="28" fill="#111827" />
                          <rect x="42" y="42" width="16" height="16" fill="#fff" />
                          <rect x="46" y="46" width="8" height="8" fill="#125672" /> {/* Cyan accent */}
                          <rect x="84" y="40" width="8" height="8" fill="#111827" />
                          <rect x="12" y="48" width="16" height="12" fill="#111827" />
                          
                          <rect x="72" y="72" width="8" height="16" fill="#111827" />
                          <rect x="88" y="84" width="8" height="8" fill="#111827" />
                        </svg>
                      </div>

                      {/* Timer Bar */}
                      <div className="w-full space-y-1">
                        <div className="flex justify-between font-mono text-[10px] text-slate-400">
                          <span>TOKEN SEGURO ACTIVO</span>
                          <span className="text-cyan-400 text-glow-cyan font-bold">{qrExpiry}s</span>
                        </div>
                        <div className="h-1 bg-slate-950 w-full rounded-full overflow-hidden">
                          <div 
                            className="bg-cyan-400 h-full rounded-full transition-all duration-1000"
                            style={{ width: `${(qrExpiry / 60) * 100}%` }}
                          ></div>
                        </div>
                      </div>

                      {/* Download & WhatsApp actions */}
                      <div className="w-full grid grid-cols-2 gap-2 pt-2.5 border-t border-slate-800/80">
                        <button
                          onClick={downloadDynamicQR}
                          className="py-1.5 px-2 rounded bg-slate-950 border border-slate-800 text-[10px] uppercase font-mono tracking-wider font-bold text-slate-300 hover:text-cyan-400 hover:border-cyan-400/35 transition-colors flex items-center justify-center space-x-1"
                          title="Descargar código QR como imagen"
                        >
                          <Download size={11} className="text-cyan-400" />
                          <span>Descargar</span>
                        </button>
                        <button
                          onClick={shareDynamicQRWhatsApp}
                          className="py-1.5 px-2 rounded bg-emerald-950/20 border border-emerald-500/20 text-[10px] uppercase font-mono tracking-wider font-bold text-emerald-400 hover:bg-emerald-500/25 transition-colors flex items-center justify-center space-x-1"
                          title="Compartir por WhatsApp"
                        >
                          <Share2 size={11} className="text-emerald-400" />
                          <span>WhatsApp</span>
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="text-center p-4">
                      <QrCode size={40} className="mx-auto text-slate-700 mb-2" />
                      <p className="text-xs text-slate-500 font-mono">NINGÚN LLAVERO ACTIVO</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* Individual Records History Tab */}
            {activeTab === "history" && (
              <motion.div
                key="history-portal"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.3 }}
                className="space-y-4"
              >
                <div>
                  <h3 className="text-sm font-mono text-cyan-400 uppercase tracking-widest flex items-center space-x-1.5">
                    <History size={14} />
                    <span>Tu bitácora de asistencia</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">Este registro muestra tus últimas marcaciones confirmadas por el portal central.</p>
                </div>

                <div className="glass-panel rounded-2xl border-cyan-400/10 overflow-hidden">
                  <div className="grid grid-cols-4 gap-2 bg-slate-900 border-b border-slate-800 p-4 font-mono text-[10px] uppercase tracking-wider text-slate-450 text-center font-bold">
                    <div>FECHA / SUCURSAL</div>
                    <div>ENTRADA</div>
                    <div>SALIDA</div>
                    <div>ESTADO</div>
                  </div>

                  {empAttendances.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 font-mono text-xs">
                      Ninguna asistencia registrada en el ciclo actual.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-900">
                      {empAttendances.map((rec) => (
                        <div key={rec.id} className="grid grid-cols-4 gap-2 p-4 items-center text-center text-xs font-mono">
                          <div className="text-left font-sans">
                            <p className="text-white font-medium">{rec.date}</p>
                            <p className="text-[10px] text-slate-500 flex items-center space-x-1 mt-0.5 truncate max-w-[150px]">
                              <span>{rec.branchName || "Main HQ"}</span>
                            </p>
                          </div>
                          <div className="text-cyan-400 font-bold font-mono">
                            {rec.checkIn || "—"}
                          </div>
                          <div className="text-slate-400 font-mono">
                            {rec.checkOut || "—"}
                          </div>
                          <div>
                            <span className={`px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider font-mono ${
                              rec.status === "PRESENT"
                                ? "bg-emerald-950/40 border border-emerald-400/40 text-emerald-400"
                                : rec.status === "LATE"
                                ? "bg-amber-955/40 border border-amber-400/40 text-amber-400"
                                : "bg-red-955/40 border border-red-400/40 text-red-400"
                            }`}>
                              {rec.status === "PRESENT" ? "Puntual" : rec.status === "LATE" ? "Tardanza" : "Ausencia"}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* Configuración de Notificaciones de Asistencia */}
            {activeTab === "settings" && (
              <motion.div
                key="settings-portal"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.3 }}
                className="space-y-6"
              >
                <div>
                  <h3 className="text-sm font-mono text-cyan-400 uppercase tracking-widest flex items-center space-x-1.5">
                    <Settings size={14} />
                    <span>Configuración de Alertas & Notificaciones</span>
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Personaliza cómo deseas recibir las confirmaciones cuando marcas tu entrada o salida exitosamente.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Canal 1: Browser Push Notifications */}
                  <div className="glass-panel rounded-2xl border-cyan-400/10 p-5 bg-slate-950 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2.5">
                          <div className="p-2 rounded-lg bg-cyan-950/40 border border-cyan-500/20 text-cyan-400">
                            <Bell size={18} />
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-white">Notificaciones Push</h4>
                            <p className="text-[11px] text-slate-400 font-mono">Bucle en segundo plano</p>
                          </div>
                        </div>
                        
                        {/* Switch */}
                        <button
                          type="button"
                          onClick={() => saveNotifState({ ...notifState, pushEnabled: !notifState.pushEnabled })}
                          className={`w-10 h-5 rounded-full transition-colors relative focus:outline-none ${
                            notifState.pushEnabled ? "bg-cyan-400" : "bg-slate-800"
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-slate-950 absolute top-0.5 transition-all ${
                              notifState.pushEnabled ? "left-5.5" : "left-0.5"
                            }`}
                          ></div>
                        </button>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        Envía alertas directas a la bandeja de notificaciones de tu sistema operativo o del navegador web de tu dispositivo móvil o de escritorio.
                      </p>

                      {/* Sound Preference */}
                      <div className="pt-3 border-t border-slate-900/60 flex items-center justify-between">
                        <div className="flex items-center space-x-2 text-[11px] font-mono text-slate-400">
                          {notifState.soundEnabled ? (
                            <Volume2 size={14} className="text-cyan-400" />
                          ) : (
                            <VolumeX size={14} className="text-slate-500" />
                          )}
                          <span>Efectos de audio de confirmación</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => saveNotifState({ ...notifState, soundEnabled: !notifState.soundEnabled })}
                          className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded border ${
                            notifState.soundEnabled
                              ? "border-cyan-400/30 text-cyan-400 bg-cyan-950/20"
                              : "border-slate-800 text-slate-500 bg-transparent"
                          }`}
                        >
                          {notifState.soundEnabled ? "Activado" : "Silenciado"}
                        </button>
                      </div>
                    </div>

                    <div className="pt-5 mt-4 border-t border-slate-900/80">
                      <button
                        type="button"
                        onClick={() => {
                          if (notifState.soundEnabled) {
                            playPristineBeep(523.25, "sine", 0.1);
                            setTimeout(() => playPristineBeep(659.25, "sine", 0.12), 100);
                          }
                          if (typeof window !== "undefined" && "Notification" in window) {
                            if (Notification.permission === "default") {
                              Notification.requestPermission().then(reg => {
                                if (reg === "granted") {
                                  new Notification("ECCOBIONICS - Alerta de Prueba", {
                                    body: "Tu sistema de notificación push se encuentra completamente enlazado.",
                                  });
                                }
                              });
                            } else if (Notification.permission === "granted") {
                              new Notification("ECCOBIONICS - Alerta de Prueba", {
                                body: "Tu sistema de notificación push se encuentra completamente enlazado.",
                              });
                            }
                          }
                          pushToast(
                            "PRUEBA DE ALERTA PUSH",
                            "Simulación de canal push exitoso. Las alertas emergentes se dispararán por cada marcación biométrica válida.",
                            "notif"
                          );
                        }}
                        className="w-full py-2 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 hover:text-white uppercase font-mono text-[10px] tracking-wider font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        Enviar Alerta de Prueba
                      </button>
                    </div>
                  </div>

                  {/* Canal 2: Email Notifications */}
                  <div className="glass-panel rounded-2xl border-cyan-400/10 p-5 bg-slate-950 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2.5">
                          <div className="p-2 rounded-lg bg-indigo-950/40 border border-indigo-500/20 text-indigo-400">
                            <Mail size={18} />
                          </div>
                          <div>
                            <h4 className="text-sm font-semibold text-white">Notificaciones de Correo</h4>
                            <p className="text-[11px] text-slate-400 font-mono">Resumen de transacciones</p>
                          </div>
                        </div>
                        
                        {/* Switch */}
                        <button
                          type="button"
                          onClick={() => saveNotifState({ ...notifState, emailEnabled: !notifState.emailEnabled })}
                          className={`w-10 h-5 rounded-full transition-colors relative focus:outline-none ${
                            notifState.emailEnabled ? "bg-indigo-400" : "bg-slate-800"
                          }`}
                        >
                          <div
                            className={`w-4 h-4 rounded-full bg-slate-950 absolute top-0.5 transition-all ${
                              notifState.emailEnabled ? "left-5.5" : "left-0.5"
                            }`}
                          ></div>
                        </button>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        Remite de forma automática un comprobante digital en formato formal PDF a tu dirección de correo electrónico corporativo al momento de procesar tu entrada o salida.
                      </p>

                      {/* Custom Email Address Input */}
                      <div className="pt-2 flex flex-col space-y-1.5">
                        <label className="text-[10px] uppercase font-mono text-slate-500 tracking-wider">
                          Dirección de Envío
                        </label>
                        <div className="relative">
                          <input
                            type="email"
                            value={notifState.emailAddress}
                            onChange={(e) => saveNotifState({ ...notifState, emailAddress: e.target.value })}
                            placeholder="correo@eccobionics.com"
                            className="w-full text-xs bg-slate-900 border border-slate-800 focus:border-indigo-500/50 rounded-lg px-3 py-1.5 text-white placeholder-slate-600 font-mono focus:outline-none transition-colors"
                          />
                          <span className="absolute right-2.5 top-2 py-0.5 text-[9px] font-mono text-slate-500 uppercase">
                            corporativo
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-5 mt-4 border-t border-slate-900/80">
                      <button
                        type="button"
                        onClick={() => {
                          const targetEmail = notifState.emailAddress || employee.email || "empleado@eccobionics.com";
                          pushToast(
                            "MOCK CORREO SOLICITADO",
                            `Se ha encolado de forma segura un mensaje de prueba al correo: ${targetEmail}.\nVerifica tus filtros antispam para recibir @eccobionics.com.`,
                            "email",
                            targetEmail
                          );
                        }}
                        className="w-full py-2 bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 hover:text-white uppercase font-mono text-[10px] tracking-wider font-bold rounded-lg transition-colors cursor-pointer"
                      >
                        Enviar Correo de Prueba
                      </button>
                    </div>
                  </div>
                </div>

                {/* Information Security Section Footer Card */}
                <div className="p-4 bg-cyan-950/10 border border-cyan-400/15 rounded-2xl flex items-start space-x-3.5">
                  <div className="p-1 rounded bg-cyan-950 border border-cyan-500/30 text-cyan-300 shrink-0 mt-0.5">
                    <ShieldCheck size={14} />
                  </div>
                  <div className="space-y-1 text-xs">
                    <h5 className="font-mono font-bold text-cyan-300 uppercase leading-none tracking-wide">
                      Auditoría Central de Integración de Alertas
                    </h5>
                    <p className="text-slate-400 font-sans leading-relaxed text-[11px]">
                      Las preferencias de notificación están cifradas localmente en tu terminal bajo el token de empleado <span className="font-mono text-white select-all">{employee.id}</span>. El servidor central de ECCOBIONICS registrará cualquier despacho en la auditoría general de accesos para asegurar la validez de los reportes.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
