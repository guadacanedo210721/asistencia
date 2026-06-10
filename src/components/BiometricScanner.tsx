import React, { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Camera, RefreshCw, CheckCircle2, AlertTriangle, Play, ShieldAlert, Cpu } from "lucide-react";
import { Employee, VerificationMethod } from "../types";

interface BiometricScannerProps {
  currentEmployee: Employee;
  onAttendanceSuccess: (record: any) => void;
  branches: any[];
}

export default function BiometricScanner({ currentEmployee, onAttendanceSuccess, branches }: BiometricScannerProps) {
  const [streamActive, setStreamActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<any>(null);
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id || "br-1");
  const [terminalLogs, setTerminalLogs] = useState<string[]>([
    "Núcleo Biométrico ECCOBIONICS inicializado.",
    "Aguardando conexión con transmisión de cámara..."
  ]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Clear stream on unmount
  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const addLog = (msg: string) => {
    const formattedTime = new Date().toLocaleTimeString("es-ES", { timeZone: "America/La_Paz" });
    setTerminalLogs((prev) => [...prev, `[${formattedTime}] ${msg}`].slice(-6));
  };

  const startCamera = async () => {
    setCameraError(null);
    setScanResult(null);
    addLog("Solicitando acceso a cámara de vídeo...");
    
    try {
      if (streamRef.current) {
        stopCamera();
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: { ideal: 480 },
          height: { ideal: 480 },
          facingMode: "user" 
        },
        audio: false
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute("playsinline", "true");
        await videoRef.current.play();
      }
      setStreamActive(true);
      addLog("Transmisión facial vinculada a 24 FPS.");
    } catch (err: any) {
      console.error("Camera capture error:", err);
      setCameraError(err.message || "Acceso a cámara denegado. Permiso requerido.");
      addLog("ERROR: Acceso a cámara denegado o bloqueado por sandbox.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStreamActive(false);
    addLog("Transmisión de cámara finalizada.");
  };

  const captureAndVerify = async () => {
    if (!streamActive || scanning) return;
    
    setScanning(true);
    setScanResult(null);
    addLog("Capturando matriz visual de alta definición...");

    try {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (!video || !canvas) throw new Error("Referencia de visor ausente.");

      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("No se pudo construir un contexto 2D.");

      // Set canvas size matching natural video input
      canvas.width = video.videoWidth || 480;
      canvas.height = video.videoHeight || 480;
      
      // Draw frame to canvas
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const base64Image = canvas.toDataURL("image/jpeg", 0.85);

      addLog("Enviando paquete facial al Servidor de IA ECCOBIONICS...");
      addLog("Invocando modelo biométrico Gemini Pro Flash...");

      // Call verification api
      const response = await fetch("/api/face/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: base64Image,
          employeeId: currentEmployee.id
        })
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Falla del backend biométrico.");
      }

      setScanResult(data);

      if (data.success && data.livenessPassed) {
        addLog(`Coincidencia: ${(data.matchConfidence * 100).toFixed(1)}%`);
        addLog("Rostro validado. Análisis de vivacidad (Liveness) aprobado.");
        addLog("Guardando registro formal de entrada...");

        // Save formal attendance checkin
        const checkinRes = await fetch("/api/attendance/checkin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            employeeId: currentEmployee.id,
            method: VerificationMethod.FACE,
            faceImage: base64Image,
            branchId: selectedBranchId,
            matchScore: data.matchConfidence,
            livenessPassed: data.livenessPassed
          })
        });

        const checkinData = await checkinRes.json();
        if (checkinRes.ok) {
          addLog("ASISTENCIA REGISTRADA CON ÉXITO.");
          onAttendanceSuccess(checkinData.record);
        } else {
          throw new Error(checkinData.error || "Falla al registrar asistencia.");
        }
      } else {
        addLog(`Alerta de coincidencia baja: ${((data.matchConfidence || 0) * 105).toFixed(1)}%`);
        addLog(`ADVERTENCIA DE FRAUDE: ${data.spoofingType || "Anomalía no identificada"}`);
      }
    } catch (err: any) {
      console.error(err);
      addLog(`ERROR DE RECONOCIMIENTO: ${err.message || "Error desconocido"}`);
    } finally {
      setScanning(false);
    }
  };

  // Safe manual demo snapshot bypass when webcam isn't physically available or in blocked sandbox
  const handleSimulatedEnroll = async () => {
    setScanning(true);
    setScanResult(null);
    addLog("Generando verificación mediante simulación facial...");

    try {
      // Simulate slow facial parsing
      await new Promise((resolve) => setTimeout(resolve, 1800));

      const mockData = {
        success: true,
        livenessPassed: true,
        spoofingType: "none",
        matchConfidence: 0.982,
        detectedExpression: "neutral",
        detectedAgeGroup: "25-35",
        analysisSummary: "Simulación de verificación biométrica ECCOBIONICS exitosa. Rostro estable clasificado como vivo. Coincidencia óptima."
      };
      setScanResult(mockData);

      const checkinRes = await fetch("/api/attendance/checkin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employeeId: currentEmployee.id,
          method: VerificationMethod.FACE,
          branchId: selectedBranchId,
          matchScore: 0.982,
          livenessPassed: true
        })
      });

      const checkinData = await checkinRes.json();
      if (checkinRes.ok) {
        addLog("SIMULACIÓN EXITOSA. ASISTENCIA GUARDADA.");
        onAttendanceSuccess(checkinData.record);
      } else {
        throw new Error(checkinData.error || "Error de simulación");
      }
    } catch (err: any) {
      addLog(`ERROR SIM: ${err.message}`);
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
      {/* Simulation/Camera Viewport Card (7 cols) */}
      <div className="md:col-span-7 glass-panel rounded-2xl p-6 border-cyan-400/10 flex flex-col justify-between">
        <div>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-sm font-mono text-cyan-400 flex items-center space-x-1 uppercase tracking-wider">
              <Cpu size={14} />
              <span>Cámara Biométrica ECCOBIONICS</span>
            </h3>
            <span className={`h-2.5 w-2.5 rounded-full ${streamActive ? "bg-emerald-400 animate-pulse glow-emerald" : "bg-red-500 animate-pulse"}`}></span>
          </div>

          {/* Branch Picker */}
          <div className="mb-4">
            <label className="block text-xs font-mono text-slate-400 uppercase tracking-widest mb-1">
              Sucursal / Punto de Registro
            </label>
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              className="w-full bg-slate-900 border border-slate-800 text-slate-200 py-1.5 px-3 rounded-lg text-sm focus:outline-none focus:border-cyan-400 font-sans"
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} (Radio: {b.radiusMeters}m)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Dynamic camera box */}
        <div className="relative aspect-video rounded-xl bg-slate-950 border border-slate-800 overflow-hidden flex items-center justify-center min-h-[240px]">
          {/* Animated Matrix scanning overlays */}
          {streamActive && (
            <>
              {/* Custom Laser Line */}
              <div className="absolute left-0 right-0 h-0.5 bg-cyan-400 shadow-[0_0_12px_#22d3ee] z-20 animate-scan pointer-events-none"></div>
              {/* Targeting HUD overlay */}
              <div className="absolute inset-8 border border-cyan-400/20 rounded-full flex items-center justify-center z-15 pointer-events-none">
                <div className="w-1/2 h-1/2 border border-dashed border-cyan-300/40 rounded-full animate-[spin_20s_linear_infinite]"></div>
              </div>
              <div className="absolute top-4 left-4 p-1 rounded bg-slate-900/80 text-[10px] text-cyan-400 font-mono tracking-widest z-10 select-none">
                CAM_01 // SECURE_SSL_LINK
              </div>
            </>
          )}

          {/* Real Video Component */}
          <video
            ref={videoRef}
            className={`w-full h-full object-cover rounded-xl ${streamActive ? "opacity-100" : "opacity-0 absolute -z-40"}`}
            muted
          ></video>

          {/* Hidden Snapshot Canvas */}
          <canvas ref={canvasRef} className="hidden"></canvas>

          {/* Static placeholders */}
          {!streamActive && (
            <div className="text-center p-6 flex flex-col items-center justify-center">
              <Camera size={48} className="text-slate-600 mb-4 animate-[pulse_2s_infinite]" />
              {cameraError ? (
                <div className="mb-4">
                  <p className="text-xs text-red-400 bg-red-950/20 border border-red-900/50 p-2.5 rounded-lg max-w-sm">
                    {cameraError}
                  </p>
                  <p className="text-[11px] text-slate-450 mt-1">
                    Puedes continuar usando el botón **Simular Verificación** abajo para emular una foto.
                  </p>
                </div>
              ) : (
                <p className="text-slate-450 text-xs mb-4">
                  Inicia la cámara biométrica para capturar tu rostro en tiempo real y validar liveness.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Action triggers */}
        <div className="grid grid-cols-2 gap-3 mt-4">
          {!streamActive ? (
            <button
              onClick={startCamera}
              className="py-2.5 px-4 cursor-pointer rounded-lg bg-slate-900 border border-cyan-500/30 text-cyan-400 space-x-2 text-sm font-mono tracking-wider hover:bg-cyan-500/10 transition-colors flex items-center justify-center glow-cyan"
            >
              <Play size={16} />
              <span>ENCENDER CÁMARA</span>
            </button>
          ) : (
            <button
              onClick={stopCamera}
              className="py-2.5 px-4 cursor-pointer rounded-lg bg-slate-900 border border-red-500/30 text-red-400 space-x-2 text-sm font-mono hover:bg-red-500/10 transition-colors flex items-center justify-center"
            >
              <RefreshCw size={16} />
              <span>APAGAR CÁMARA</span>
            </button>
          )}

          <button
            onClick={streamActive ? captureAndVerify : handleSimulatedEnroll}
            disabled={scanning}
            className={`py-2.5 px-4 cursor-pointer rounded-lg font-mono font-bold text-sm text-slate-950 flex items-center justify-center space-x-2 transition-colors ${
              scanning
                ? "bg-slate-800 text-slate-500 border border-slate-705"
                : "bg-cyan-400 hover:bg-cyan-300 shadow-lg shadow-cyan-400/20"
            }`}
          >
            {scanning ? (
              <div className="w-4 h-4 border-2 border-slate-500 border-t-transparent rounded-full animate-spin"></div>
            ) : (
              <>
                <Camera size={16} />
                <span>{streamActive ? "REGISTRAR ROSTRO" : "SIMULAR VERIFICAR"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Terminal Systems Logger & Gemini Audit Output Panel (5 cols) */}
      <div className="md:col-span-5 flex flex-col space-y-6">
        {/* Terminal Logs */}
        <div className="glass-panel rounded-2xl p-5 border-cyan-400/10 flex-1 flex flex-col justify-between min-h-[160px]">
          <div>
            <h4 className="text-xs font-mono text-slate-400 mb-3 border-b border-slate-900 pb-2 uppercase tracking-widest">
              Biometric Engine Logs
            </h4>
            <div className="font-mono text-[10px] text-cyan-300 leading-relaxed space-y-1.5 selection:bg-cyan-500 selection:text-slate-950">
              {terminalLogs.map((log, index) => (
                <div key={index} className="truncate">
                  {log}
                </div>
              ))}
            </div>
          </div>
          <div className="text-[10px] font-mono text-slate-600 uppercase border-t border-slate-900 pt-2 select-none flex justify-between">
            <span>BAUD_RATE: 115200</span>
            <span>MEM: OPTIMAL</span>
          </div>
        </div>

        {/* Gemini Biometric Analysis Display Card */}
        <div className="glass-panel rounded-2xl p-5 border-cyan-400/10 min-h-[190px]">
          <h4 className="text-xs font-mono text-slate-400 mb-3 uppercase tracking-widest flex items-center justify-between">
            <span>Análisis Biométrico Gemini IA</span>
            <span className="text-[9px] px-1.5 py-0.5 rounded bg-cyan-950 border border-cyan-400/30 text-cyan-300 animate-pulse">LIVE</span>
          </h4>

          <AnimatePresence mode="wait">
            {scanResult ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="space-y-3"
              >
                {/* Metrics */}
                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                    <p className="text-slate-450 uppercase text-[9px]">Liveness Test</p>
                    {scanResult.livenessPassed ? (
                      <p className="text-emerald-400 font-semibold flex items-center space-x-1">
                        <CheckCircle2 size={13} />
                        <span>Aprobado</span>
                      </p>
                    ) : (
                      <p className="text-rose-400 font-semibold flex items-center space-x-1">
                        <ShieldAlert size={13} />
                        <span>Rechazado</span>
                      </p>
                    )}
                  </div>

                  <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                    <p className="text-slate-450 uppercase text-[9px]">Score Coincidencia</p>
                    <p className={`font-semibold ${scanResult.success ? "text-cyan-400 text-glow-cyan" : "text-amber-400"}`}>
                      {scanResult.matchConfidence ? (scanResult.matchConfidence * 100).toFixed(1) : "0.0"}%
                    </p>
                  </div>
                </div>

                {/* Face analytics summary */}
                <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 font-sans text-xs text-slate-300 leading-relaxed">
                  <div className="flex items-center space-x-1 font-mono text-[9px] text-cyan-400 uppercase tracking-widest mb-1.5">
                    <CheckCircle2 size={11} />
                    <span>Descripción de rostros</span>
                  </div>
                  <p>{scanResult.analysisSummary || "Análisis validado."}</p>
                  
                  {scanResult.detectedExpression && (
                    <div className="mt-2 pt-1.5 border-t border-slate-800/80 flex justify-between font-mono text-[10px] text-slate-400">
                      <span>EXPRESIÓN: {scanResult.detectedExpression.toUpperCase()}</span>
                      <span>GRUPO DE EDAD: {scanResult.detectedAgeGroup || "N/A"}</span>
                    </div>
                  )}
                </div>

                {scanResult.spoofingType && scanResult.spoofingType !== "none" && (
                  <div className="p-2 rounded bg-amber-950/40 border border-amber-600/40 text-[11px] text-amber-200 flex items-center space-x-2 font-mono">
                    <AlertTriangle size={14} className="text-amber-400 shrink-0" />
                    <span>Detección de fraude: {scanResult.spoofingType.toUpperCase()}</span>
                  </div>
                )}
              </motion.div>
            ) : (
              <div className="h-[120px] flex flex-col items-center justify-center border border-dashed border-slate-800 rounded-xl">
                <p className="text-slate-500 font-mono text-center text-xs p-4">
                  Alinea tu rostro frente a la cámara y pulsa "REGISTRAR ROSTRO".
                  <br />
                  <span className="text-[10px] text-slate-500 animate-pulse block mt-2">
                    Aguardando captura...
                  </span>
                </p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
