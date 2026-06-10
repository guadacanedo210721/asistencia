import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  QrCode, 
  Camera, 
  RefreshCw, 
  CheckCircle2, 
  AlertTriangle, 
  MapPin, 
  Cpu, 
  AlertCircle,
  Clock,
  Zap,
  Play
} from "lucide-react";
import { Html5Qrcode } from "html5-qrcode";
import { Employee, VerificationMethod } from "../types";

interface QRScannerProps {
  employees: Employee[];
  branches: any[];
  onAttendanceSuccess: (record: any) => void;
}

interface ActiveToken {
  token: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  expiresIn: number;
}

export default function QRScanner({ employees, branches, onAttendanceSuccess }: QRScannerProps) {
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id || "br-1");
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  
  // Real-time active tokens from the system
  const [activeTokens, setActiveTokens] = useState<ActiveToken[]>([]);
  const [isLoadingActive, setIsLoadingActive] = useState(false);
  const [recentScans, setRecentScans] = useState<any[]>([]);
  
  // Manual trigger dropdown employee selecting
  const [selectedEmpId, setSelectedEmpId] = useState(employees[0]?.id || "");
  
  // Terminal logs
  const [scanResult, setScanResult] = useState<{
    success: boolean;
    message: string;
    record?: any;
  } | null>(null);
  const [logs, setLogs] = useState<string[]>([
    "Terminal de Lectura QR ECCOBIONICS en línea.",
    "Aguardando lectura de tokens dinámicos..."
  ]);
  const [isProcessing, setIsProcessing] = useState(false);

  const qrCodeInstanceRef = useRef<Html5Qrcode | null>(null);
  const qrReaderId = "eccobionics-qr-viewport";

  const addLog = (msg: string) => {
    const formattedTime = new Date().toLocaleTimeString("es-ES", { timeZone: "America/La_Paz" });
    setLogs((prev) => [...prev, `[${formattedTime}] ${msg}`].slice(-6));
  };

  // Poll active tokens and recent attendance scans
  useEffect(() => {
    const fetchActiveData = async () => {
      try {
        const [tokensResp, attResp] = await Promise.all([
          fetch("/api/qr/active"),
          fetch("/api/attendance")
        ]);

        if (tokensResp.ok) {
          const data = await tokensResp.json();
          setActiveTokens(data);
        }

        if (attResp.ok) {
          const attData = await attResp.json();
          // Filter records verified with QR
          const qrRecords = attData
            .filter((rec: any) => rec.verificationMethod === "QR" && rec.checkIn)
            .slice(-5)
            .reverse();
          setRecentScans(qrRecords);
        }
      } catch (err) {
        console.error("Error polling active reader data:", err);
      }
    };

    fetchActiveData();
    const interval = setInterval(fetchActiveData, 3000);
    return () => clearInterval(interval);
  }, []);

  // Stop camera on unmount
  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  const startScanner = async () => {
    setCameraError(null);
    setScanResult(null);
    setIsCameraActive(false);
    addLog("Inicializando cámara para captura de código QR...");

    try {
      // Small timeout to ensure target container exists in DOM
      await new Promise((resolve) => setTimeout(resolve, 300));

      const html5QrCode = new Html5Qrcode(qrReaderId);
      qrCodeInstanceRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: "environment" }, // back camera preferred for readers
        {
          fps: 15,
          qrbox: (width, height) => {
            const size = Math.min(width, height) * 0.7;
            return { width: size, height: size };
          }
        },
        async (decodedText) => {
          // Success callback
          addLog(`¡CÓDIGO QR DETECTADO! Token: ${decodedText}`);
          stopScanner();
          await processQRCheckIn(decodedText);
        },
        () => {
          // Verbose log excluded for clean performance
        }
      );

      setIsCameraActive(true);
      addLog("Lente escáner activo. Presente el código frente a la cámara.");
    } catch (err: any) {
      console.error(err);
      setCameraError(err.message || "No se pudo acceder a la cámara o el ID no está disponible.");
      addLog("ERROR: Acceso denegado a cámara o restricción de sandbox.");
    }
  };

  const stopScanner = async () => {
    if (qrCodeInstanceRef.current) {
      try {
        if (qrCodeInstanceRef.current.isScanning) {
          await qrCodeInstanceRef.current.stop();
        }
      } catch (err) {
        console.error("Error stopping scanner:", err);
      }
      qrCodeInstanceRef.current = null;
    }
    setIsCameraActive(false);
    addLog("Lente escáner apagado.");
  };

  const processQRCheckIn = async (token: string, simulatedEmployeeId?: string) => {
    setIsProcessing(true);
    setScanResult(null);
    addLog("Enviando token al procesador central de seguridad...");

    try {
      const payload: any = {
        method: VerificationMethod.QR,
        qrToken: token,
        branchId: selectedBranchId
      };

      // In simulation mode, we might pass employeeId if we generated it instantly
      if (simulatedEmployeeId) {
        payload.employeeId = simulatedEmployeeId;
      }

      const response = await fetch("/api/attendance/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Falla al verificar código QR.");
      }

      setScanResult({
        success: true,
        message: `¡Marcación Exitosa! ${data.record.employeeName} registrado correctamente.`,
        record: data.record
      });

      setRecentScans((prev) => [data.record, ...prev].slice(0, 5));
      addLog(`RECONOCIMIENTO QR COMPLETO: ${data.record.employeeName} [PUNTUAL]`);
      onAttendanceSuccess(data.record);
    } catch (err: any) {
      console.error(err);
      setScanResult({
        success: false,
        message: err.message || "Código QR no válido o ya expirado."
      });
      addLog(`FALLA EN ESCANEO: ${err.message || "Error desconocido"}`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Simulate scanning of an active token
  const handleSimulateScan = async (activeToken: string) => {
    addLog(`Simulando escaneo físico de token: ${activeToken}`);
    await processQRCheckIn(activeToken);
  };

  // Simulate Instant Generation and Scan (Developer Bypass)
  const handleInstantBypass = async () => {
    if (!selectedEmpId) return;
    setIsProcessing(true);
    const empName = employees.find(e => e.id === selectedEmpId)?.name || "Colaborador";
    addLog(`Generando llave biométrica instantánea para ${empName}...`);

    try {
      // 1. Generate QR token
      const genRes = await fetch("/api/qr/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employeeId: selectedEmpId })
      });
      const genData = await genRes.json();
      if (!genRes.ok) throw new Error(genData.error || "Error al solicitar llave.");

      addLog(`Llave temporal generada: ${genData.token}`);
      addLog(`Enviando llave al lector en ${branches.find(b => b.id === selectedBranchId)?.name || "Sucursal"}...`);

      // 2. Submit checkin immediately
      await processQRCheckIn(genData.token, selectedEmpId);
    } catch (err: any) {
      console.error(err);
      addLog(`ERROR BYPASS: ${err.message}`);
      setScanResult({
        success: false,
        message: err.message || "Error en el bypass."
      });
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Visual Scanner Area (7 Cols) */}
      <div className="lg:col-span-7 glass-panel rounded-2xl p-6 border-cyan-400/10 flex flex-col justify-between">
        <div>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-mono text-cyan-400 flex items-center space-x-1.5 uppercase tracking-wider">
              <QrCode size={16} />
              <span>Lente de Escaneo QR en Vivo</span>
            </h3>
            <span className={`h-2.5 w-2.5 rounded-full ${isCameraActive ? "bg-emerald-400 animate-pulse glow-emerald" : "bg-red-500 animate-pulse"}`}></span>
          </div>

          {/* Config row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-4 font-sans text-xs">
            <div>
              <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1.5">
                Sucursal de Registro
              </label>
              <select
                value={selectedBranchId}
                onChange={(e) => setSelectedBranchId(e.target.value)}
                className="w-full bg-slate-900 border border-slate-800 text-slate-200 py-1.5 px-3 rounded-lg text-xs font-sans focus:outline-none focus:border-cyan-400"
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            
            <div className="flex items-end shadow-sm">
              {!isCameraActive ? (
                <button
                  onClick={startScanner}
                  className="w-full py-2 px-4 cursor-pointer rounded-lg bg-slate-900 border border-cyan-500/30 text-cyan-400 font-mono tracking-wider font-bold text-xs hover:bg-cyan-500/10 transition-colors flex items-center justify-center space-x-1.5 glow-cyan"
                >
                  <Play size={13} />
                  <span>ENCENDER LECTOR CAM</span>
                </button>
              ) : (
                <button
                  onClick={stopScanner}
                  className="w-full py-2 px-4 cursor-pointer rounded-lg bg-slate-900 border border-red-550/30 text-red-400 font-mono tracking-wider font-bold text-xs hover:bg-red-500/10 transition-colors flex items-center justify-center space-x-1.5"
                >
                  <RefreshCw size={13} />
                  <span>APAGAR LECTOR</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Live Reader Box */}
        <div className="relative aspect-video rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center min-h-[250px] mb-4">
          {isCameraActive && (
            <div className="absolute inset-x-0 top-0 bottom-0 pointer-events-none z-10">
              {/* Scanline laser */}
              <div className="absolute left-0 right-0 h-0.5 bg-cyan-400 shadow-[0_0_12px_#22d3ee] animate-scan"></div>
              {/* Corner brackets */}
              <div className="absolute top-6 left-6 w-5 h-5 border-t-2 border-l-2 border-cyan-400"></div>
              <div className="absolute top-6 right-6 w-5 h-5 border-t-2 border-r-2 border-cyan-400"></div>
              <div className="absolute bottom-6 left-6 w-5 h-5 border-b-2 border-l-2 border-cyan-400"></div>
              <div className="absolute bottom-6 right-6 w-5 h-5 border-b-2 border-r-2 border-cyan-400"></div>
              <div className="absolute bottom-4 left-6 p-1 rounded bg-slate-900/90 text-[9px] text-cyan-400 font-mono tracking-widest uppercase">
                QR SCANNER V1.0 // SUCURSAL DIRECTA
              </div>
            </div>
          )}

          {/* HTML5 QrCode target viewport element */}
          <div 
            id={qrReaderId} 
            className={`w-full h-full object-cover rounded-xl overflow-hidden [&_video]:object-cover [&_video]:w-full [&_video]:h-full ${isCameraActive ? "opacity-100" : "opacity-0 absolute -z-50"}`}
          ></div>

          {!isCameraActive && (
            <div className="text-center p-6 flex flex-col items-center justify-center relative z-0">
              <QrCode size={54} className="text-slate-700 mb-3 animate-[pulse_3s_infinite]" />
              {cameraError ? (
                <div className="mb-2 p-2 rounded bg-red-950/20 border border-red-900/40 text-[11px] text-red-450 max-w-xs">
                  {cameraError}
                </div>
              ) : (
                <p className="text-slate-450 text-xs max-w-sm">
                  Active la cámara para simular o realizar un escaneo directo de códigos QR dinámicos impresos u obtenidos del celular del empleado.
                </p>
              )}
              <span className="text-[10px] text-cyan-400 font-mono bg-cyan-950/20 border border-cyan-400/10 px-2.5 py-1 rounded-full mt-2 uppercase tracking-wide">
                Compatible con Celulares y Tablets
              </span>
            </div>
          )}
        </div>

        {/* Dynamic simulation bypass block for browser sandbox environment */}
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3 font-mono text-xs">
          <div className="flex items-center space-x-1 text-slate-400 uppercase tracking-wider font-bold">
            <Zap size={13} className="text-cyan-400" />
            <span>Consola de Simulación Rápida (Sandbox Bypass)</span>
          </div>
          <p className="text-slate-450 text-[11px] font-sans">
            Debido a restricciones de sandbox en previsualizaciones web de iframe, la cámara puede denegar el acceso. Utilice este bypass para marcar asistencia rápido.
          </p>

          <div className="flex gap-2">
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-800 text-slate-200 py-1.5 px-3 rounded text-xs focus:outline-none"
            >
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} ({e.employeeCode})
                </option>
              ))}
            </select>

            <button
              onClick={handleInstantBypass}
              disabled={isProcessing}
              className="px-4 py-1.5 rounded bg-cyan-400 text-slate-950 hover:bg-cyan-300 font-bold uppercase tracking-widest text-[10px] select-none shadow-md shadow-cyan-400/20"
            >
              MARCAR AL INSTANTE
            </button>
          </div>
        </div>
      </div>

      {/* active logs / active keys (5 Cols) */}
      <div className="lg:col-span-5 flex flex-col space-y-6">
        {/* Active QR Tokens in system */}
        <div className="glass-panel rounded-2xl p-5 border-cyan-400/10 min-h-[180px] flex flex-col justify-between">
          <div>
            <h4 className="text-xs font-mono text-slate-450 uppercase tracking-widest border-b border-slate-900 pb-2 mb-3 flex justify-between items-center">
              <span>Llaveros QR Activos (Red)</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950 font-bold text-cyan-300 animate-pulse">
                {activeTokens.length} ACTIVO(S)
              </span>
            </h4>

            {activeTokens.length === 0 ? (
              <div className="text-center p-6 border border-dashed border-slate-900 rounded-xl font-mono text-[11px] text-slate-500">
                Ninguno registrado.
                <p className="text-[9px] text-slate-600 mt-1 font-sans">
                  Genere un código QR desde el *Portal del Colaborador* para verlo aparecer aquí en vivo.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[180px] overflow-y-auto">
                {activeTokens.map((tok) => (
                  <div 
                    key={tok.token} 
                    className="p-2.5 rounded-lg bg-slate-950 border border-slate-900 flex justify-between items-center group hover:border-cyan-400/20 transition-all font-mono text-[11px]"
                  >
                    <div>
                      <p className="text-white font-sans font-semibold">{tok.employeeName}</p>
                      <p className="text-[9px] text-slate-500 mt-0.5">{tok.employeeCode} // Expira: {tok.expiresIn}s</p>
                    </div>
                    <button
                      onClick={() => handleSimulateScan(tok.token)}
                      className="text-[9px] font-bold px-2 py-1 rounded bg-cyan-400/10 border border-cyan-400/30 text-cyan-300 hover:bg-cyan-400 hover:text-slate-950 transition-colors uppercase"
                    >
                      Escanear
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="text-[10px] font-mono text-slate-500 border-t border-slate-900 pt-2 flex justify-between select-none">
            <span>SISTEMA DISTRIBUIDO</span>
            <span>AUTO_POLLING: 3S</span>
          </div>
        </div>

        {/* Live logs terminal and scan feedback */}
        <div className="glass-panel rounded-2xl p-5 border-cyan-400/10 flex-1 flex flex-col justify-between min-h-[220px]">
          <div>
            <h4 className="text-xs font-mono text-slate-400 uppercase tracking-widest border-b border-slate-900 pb-2 mb-3">
              Logs Operativos del Lector
            </h4>
            
            <div className="font-mono text-[10px] text-cyan-400 leading-relaxed space-y-1.5 min-h-[90px]">
              {logs.map((log, index) => (
                <div key={index} className="truncate select-none">
                  {log}
                </div>
              ))}
            </div>
          </div>

          {/* Scanned result alert banner */}
          <div className="mt-4 border-t border-slate-900 pt-3">
            <AnimatePresence mode="wait">
              {scanResult && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  className={`p-3 rounded-xl border ${
                    scanResult.success 
                      ? "bg-emerald-950/20 border-emerald-520/30 text-emerald-300"
                      : "bg-red-955/20 border-red-550/30 text-red-300"
                  } font-sans text-xs`}
                >
                  <div className="flex items-center space-x-2">
                    {scanResult.success ? (
                      <CheckCircle2 className="text-emerald-400 shrink-0" size={16} />
                    ) : (
                      <AlertTriangle className="text-red-400 shrink-0" size={16} />
                    )}
                    <span className="font-semibold">{scanResult.success ? "¡Marcación Exitosa!" : "Ingreso Denegado"}</span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300 font-mono leading-tight">{scanResult.message}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Recent Successful QR Scans Table */}
        <div className="glass-panel rounded-2xl p-5 border-cyan-400/10 flex flex-col justify-between">
          <div>
            <h4 className="text-xs font-mono text-slate-400 uppercase tracking-widest border-b border-slate-900 pb-2 mb-3 flex items-center justify-between">
              <span>Últimos 5 Escaneos QR Exitosos</span>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-950 font-bold text-emerald-400">
                REGISTROS RECIENTES
              </span>
            </h4>

            {recentScans.length === 0 ? (
              <div className="text-center py-6 border border-dashed border-slate-900 rounded-xl font-mono text-[11px] text-slate-500">
                Sin escaneos exitosos registrados hoy.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[10px]">
                  <thead>
                    <tr className="border-b border-slate-900 text-slate-500 select-none">
                      <th className="pb-1.5 font-bold uppercase">Colaborador</th>
                      <th className="pb-1.5 font-bold uppercase text-center">Hora</th>
                      <th className="pb-1.5 font-bold uppercase text-right">Sucursal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900/50">
                    {recentScans.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-950/40 transition-colors">
                        <td className="py-2">
                          <p className="font-sans font-semibold text-slate-200">{rec.employeeName}</p>
                          <p className="text-[9px] text-slate-500 font-mono">{rec.employeeCode} • {rec.department}</p>
                        </td>
                        <td className="py-2 text-center text-slate-200">
                          <span className="bg-emerald-950/30 border border-emerald-900/50 text-emerald-400 px-1.5 py-0.5 rounded font-bold">
                            {rec.checkIn || "REGISTRO"}
                          </span>
                        </td>
                        <td className="py-2 text-right">
                          <p className="truncate max-w-[100px] font-mono text-[9px] text-slate-400">{rec.branchName || "Sede Central"}</p>
                          <p className="text-[8px] text-emerald-400/80 font-mono font-bold">PUNTUAL</p>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
