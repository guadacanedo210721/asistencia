import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { User, Lock, Eye, EyeOff, ShieldCheck, Cpu, X, Key, HelpCircle } from "lucide-react";
import { UserRole } from "../types";
import EccoLogo from "./EccoLogo";

interface LoginFormProps {
  onLoginSuccess: (employee: any, token: string) => void;
}

export default function LoginForm({ onLoginSuccess }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<UserRole | "">(UserRole.EMPLOYEE);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showResetModal, setShowResetModal] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    // Dynamic credentials assistance guide
    let submitEmail = email.trim();
    if (!submitEmail) {
      if (role === UserRole.ADMIN) {
        submitEmail = "admin@eccobionics.com";
      } else if (role === UserRole.SUPERVISOR) {
        submitEmail = "supervisor@eccobionics.com";
      } else {
        submitEmail = "adrian@eccobionics.com"; // default demo worker
      }
    }

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: submitEmail,
          password: password || "demo123" // auto filler helper
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Error de inicio de sesión");
      }

      onLoginSuccess(data.employee, data.token);
    } catch (err: any) {
      setError(err.message || "No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  };

  // Helper to load quick accounts for testing
  const quickAccess = (selectedRole: UserRole) => {
    setRole(selectedRole);
    if (selectedRole === UserRole.ADMIN) {
      setEmail("admin@eccobionics.com");
      setPassword("password123");
    } else if (selectedRole === UserRole.SUPERVISOR) {
      setEmail("supervisor@eccobionics.com");
      setPassword("password123");
    } else {
      setEmail("adrian@eccobionics.com");
      setPassword("password123");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="w-full max-w-md mx-auto"
    >
      {/* Brand logo */}
      <div className="text-center mb-6">
        <motion.div 
          className="inline-flex flex-col items-center justify-center mb-2"
          animate={{ y: [0, -3, 0] }}
          transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
        >
          <EccoLogo size="lg" showTagline={false} />
        </motion.div>
        <p className="text-[10px] text-slate-500 font-mono tracking-widest uppercase mt-3">Portal de Control de Acceso Biométrico</p>
      </div>

      <div className="glass-panel-heavy rounded-2xl p-8 shadow-2xl border-cyan-400/20 relative overflow-hidden backdrop-blur-xl">
        {/* Glow ambient background decoration */}
        <div className="absolute -top-10 -right-10 w-32 h-32 bg-cyan-500/10 rounded-full blur-2xl"></div>
        <div className="absolute -bottom-10 -left-10 w-32 h-32 bg-indigo-500/10 rounded-full blur-2xl"></div>

        <h2 className="text-xl font-display font-medium text-white mb-6 text-center border-b border-slate-800 pb-4">
          Control de Acceso Seguro
        </h2>

        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="mb-4 p-3 bg-red-950/50 border border-red-500/40 text-red-200 text-sm rounded-lg"
          >
            {error}
          </motion.div>
        )}

        {/* Custom role selector */}
        <div className="mb-6">
          <label className="block text-xs uppercase tracking-wider font-mono text-slate-400 mb-2">
            Seleccionar Rol de Acceso
          </label>
          <div className="grid grid-cols-3 gap-2">
            {[UserRole.EMPLOYEE, UserRole.SUPERVISOR, UserRole.ADMIN].map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => quickAccess(r)}
                className={`py-2 px-1 text-xs rounded-lg transition-all font-mono font-medium border ${
                  role === r
                    ? "bg-cyan-500/20 border-cyan-400 text-cyan-300 glow-cyan"
                    : "bg-slate-900/60 border-slate-800 text-slate-400 hover:border-slate-700"
                }`}
              >
                {r === UserRole.ADMIN ? "Admin" : r === UserRole.SUPERVISOR ? "Supervisor" : "Empleado"}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-wider font-mono text-slate-450 mb-1">
              Correo Electrónico
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <User size={16} />
              </span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={role === UserRole.ADMIN ? "admin@eccobionics.com" : "ejemplo@eccobionics.com"}
                className="w-full bg-slate-900 border border-slate-800 rounded-lg py-2.5 pl-10 pr-4 text-sm text-white focus:outline-none focus:border-cyan-400 transition-colors"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-xs uppercase tracking-wider font-mono text-slate-450">
                Contraseña
              </label>
              <button 
                type="button" 
                onClick={() => setShowResetModal(true)} 
                className="text-xs text-cyan-400 hover:underline bg-transparent border-0 cursor-pointer focus:outline-none"
              >
                ¿Olvidaste tu contraseña?
              </button>
            </div>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                <Lock size={16} />
              </span>
              <input
                type={showPassword ? "text" : "password"}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-900 border border-slate-800 rounded-lg py-2.5 pl-10 pr-10 text-sm text-white focus:outline-none focus:border-cyan-400 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-white"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-2 pt-2 text-xs text-slate-400">
            <input type="checkbox" id="mfa" defaultChecked className="rounded accent-cyan-400 bg-slate-900 border-slate-800" />
            <label htmlFor="mfa" className="cursor-pointer">
              Recordar este dispositivo (Sesión persistente biométrica)
            </label>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-6 py-3 cursor-pointer bg-cyan-400 text-slate-950 rounded-lg font-mono font-bold tracking-wider hover:bg-cyan-300 transition-colors shadow-lg shadow-cyan-400/20 active:translate-y-px disabled:opacity-50 flex items-center justify-center space-x-2"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <ShieldCheck size={18} />
                <span>INICIAR SESIÓN</span>
              </>
            )}
          </button>
        </form>
      </div>

      <div className="text-center mt-6 text-xs text-slate-500 font-mono">
        <p className="flex items-center justify-center space-x-1">
          <Cpu size={12} className="text-cyan-500" />
          <span>Powered by ECCOBIONICS AI Biometrics v4.2</span>
        </p>
      </div>

      {/* RENDER DYNAMIC RECOVERY MODAL */}
      <AnimatePresence>
        {showResetModal && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-slate-950 border border-cyan-400/30 rounded-2xl w-full max-w-md p-6 relative overflow-hidden shadow-2xl"
            >
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-cyan-400"></div>
              
              <div className="flex justify-between items-center mb-4 pb-2 border-b border-slate-900">
                <h3 className="text-sm font-mono text-cyan-400 font-bold uppercase tracking-wider flex items-center space-x-2">
                  <HelpCircle size={16} />
                  <span>Soporte de Credenciales</span>
                </h3>
                <button
                  onClick={() => setShowResetModal(false)}
                  className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-900 transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <p className="text-slate-300 font-sans leading-relaxed">
                  Dado que has configurado la base de datos de <strong>ECCOBIONICS</strong> en estado <strong>nuevo / vacío de fábrica</strong> para la entrega oficial:
                </p>

                <div className="p-3 bg-cyan-950/20 border border-cyan-500/20 rounded-xl space-y-1 text-[11px] font-mono">
                  <p className="text-cyan-300 font-bold uppercase tracking-widest text-[10px] pb-1">⚙ Autenticación Dinámica:</p>
                  <p className="text-slate-400">★ No hay contraseñas fijas. Puede usar cualquier clave, por ejemplo: <strong className="text-white">password123</strong> o <strong className="text-white">demo123</strong>.</p>
                  <p className="text-slate-400">★ Los perfiles marcados a continuación se aprovisionarán automáticamente al intentar iniciar sesión.</p>
                </div>

                <div className="space-y-2.5">
                  <p className="text-[10px] font-mono uppercase text-slate-500 tracking-wider">Cuentas Maestras Disponibles:</p>
                  
                  {/* Master Admin Info */}
                  <button
                    type="button"
                    onClick={() => {
                      setEmail("admin@eccobionics.com");
                      setPassword("password123");
                      setRole(UserRole.ADMIN);
                      setShowResetModal(false);
                    }}
                    className="w-full text-left p-2.5 bg-slate-900 rounded-lg hover:bg-cyan-500/10 border border-slate-800 hover:border-cyan-500/40 transition-all font-mono flex justify-between items-center"
                  >
                    <div>
                      <span className="text-[10.5px] font-bold text-white block">Israel Admin (Administrador)</span>
                      <span className="text-[10px] text-slate-400">admin@eccobionics.com</span>
                    </div>
                    <span className="text-[9px] font-bold text-cyan-400 uppercase border border-cyan-400/30 px-1.5 py-0.5 rounded">Usar</span>
                  </button>

                  {/* Supervisor Info */}
                  <button
                    type="button"
                    onClick={() => {
                      setEmail("supervisor@eccobionics.com");
                      setPassword("password123");
                      setRole(UserRole.SUPERVISOR);
                      setShowResetModal(false);
                    }}
                    className="w-full text-left p-2.5 bg-slate-900 rounded-lg hover:bg-cyan-500/10 border border-slate-800 hover:border-cyan-500/40 transition-all font-mono flex justify-between items-center"
                  >
                    <div>
                      <span className="text-[10.5px] font-bold text-white block">Supervisor General</span>
                      <span className="text-[10px] text-slate-400">supervisor@eccobionics.com</span>
                    </div>
                    <span className="text-[9px] font-bold text-cyan-400 uppercase border border-cyan-400/30 px-1.5 py-0.5 rounded">Usar</span>
                  </button>

                  {/* Employee Info */}
                  <button
                    type="button"
                    onClick={() => {
                      setEmail("adrian@eccobionics.com");
                      setPassword("password123");
                      setRole(UserRole.EMPLOYEE);
                      setShowResetModal(false);
                    }}
                    className="w-full text-left p-2.5 bg-slate-900 rounded-lg hover:bg-cyan-500/10 border border-slate-800 hover:border-cyan-500/40 transition-all font-mono flex justify-between items-center"
                  >
                    <div>
                      <span className="text-[10.5px] font-bold text-white block">Empleado Demo</span>
                      <span className="text-[10px] text-slate-400">adrian@eccobionics.com</span>
                    </div>
                    <span className="text-[9px] font-bold text-cyan-400 uppercase border border-cyan-400/30 px-1.5 py-0.5 rounded">Usar</span>
                  </button>
                </div>

                <div className="pt-2 border-t border-slate-900 flex justify-between items-center">
                  <span className="text-[9px] font-mono text-slate-650">ECCOBIONICS SECURITY DEPT.</span>
                  <button
                    type="button"
                    onClick={() => setShowResetModal(false)}
                    className="py-1.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-mono text-xs font-bold transition-all"
                  >
                    ENTENDIDO
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
