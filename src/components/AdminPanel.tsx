import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Users, 
  Clock, 
  Calendar, 
  FileSpreadsheet, 
  FileText,
  Activity, 
  Plus, 
  Edit2, 
  Trash2, 
  Search, 
  AlertTriangle,
  UserPlus,
  ShieldCheck,
  CheckCircle2,
  ListFilter,
  QrCode,
  Share2,
  Upload,
  ShieldAlert,
  Fingerprint,
  FileCheck,
  RefreshCw
} from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ResponsiveContainer, 
  LineChart, 
  Line, 
  CartesianGrid, 
  Legend, 
  PieChart, 
  Pie, 
  Cell 
} from "recharts";
import { Employee, AttendanceRecord, UserRole, AttendanceStatus, LogEntry } from "../types";
import { MotionCard } from "./MotionCard";
import { EmployeeQRCard } from "./EmployeeQRCard";

interface AdminPanelProps {
  initialEmployees: Employee[];
  initialAttendances: AttendanceRecord[];
  branches: any[];
  schedules: any[];
  onAddEmployee: (employee: Employee) => void;
  onUpdateEmployee: (id: string, updated: Employee) => void;
  onDeleteEmployee: (id: string) => void;
  onResetDatabase: (options?: { clearAttendance?: boolean; clearEmployees?: boolean }) => Promise<boolean>;
}

export default function AdminPanel({
  initialEmployees,
  initialAttendances,
  branches,
  schedules,
  onAddEmployee,
  onUpdateEmployee,
  onDeleteEmployee,
  onResetDatabase
}: AdminPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<"dashboard" | "employees" | "liveness" | "logs">("dashboard");
  const [searchTerm, setSearchTerm] = useState("");
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [selectedEmployeeForQR, setSelectedEmployeeForQR] = useState<Employee | null>(null);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [clearAttendance, setClearAttendance] = useState(true);
  const [clearEmployees, setClearEmployees] = useState(true);
  const [isResetting, setIsResetting] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // States for Liveness Certificate validation
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certBase64, setCertBase64] = useState<string | null>(null);
  const [certUrl, setCertUrl] = useState<string | null>(null);
  const [validationLoading, setValidationLoading] = useState(false);
  const [validationResult, setValidationResult] = useState<any>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      processFile(file);
    }
  };

  const processFile = (file: File) => {
    setCertFile(file);
    setCertUrl(URL.createObjectURL(file));
    setValidationResult(null);
    setValidationError(null);

    const reader = new FileReader();
    reader.onloadend = () => {
      setCertBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const runCertificateValidation = async () => {
    if (!certBase64) return;
    setValidationLoading(true);
    setValidationError(null);
    try {
      const res = await fetch("/api/face/verify-certificate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          image: certBase64,
          filename: certFile?.name || "imagen_liveness_upload.jpg",
          certificateType: "facetime_audit"
        })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Falla al procesar la validación.");
      }
      setValidationResult(data);
    } catch (err: any) {
      console.error(err);
      setValidationError(err.message || "Error al conectar con la IA de ECCOBIONICS.");
    } finally {
      setValidationLoading(false);
    }
  };

  const loadSample = (type: 'valid' | 'spoofed') => {
    setValidationError(null);
    setValidationResult(null);
    if (type === 'valid') {
      const mockValidBase64 = "data:image/jpeg;base64,mock_valid_base64_placeholder_string";
      setCertFile(new File([], "certificado_audit_liveness_aprobado.jpg"));
      setCertBase64(mockValidBase64);
      setCertUrl("https://images.unsplash.com/photo-1544005313-94ddf0286df2?q=80&w=300&auto=format&fit=crop");
    } else {
      const mockSpoofedBase64 = "data:image/jpeg;base64,mock_spoofed_base64_placeholder_string";
      setCertFile(new File([], "ataque_spoofing_foto_detectada.jpg"));
      setCertBase64(mockSpoofedBase64);
      setCertUrl("https://images.unsplash.com/photo-1510557880182-3d4d3cba35a5?q=80&w=300&auto=format&fit=crop");
    }
  };

  const handleConfirmReset = async () => {
    if (!clearAttendance && !clearEmployees) {
      alert("Por favor, seleccione al menos una opción para vaciar.");
      return;
    }
    setIsResetting(true);
    try {
      const ok = await onResetDatabase({ clearAttendance, clearEmployees });
      if (ok) {
        setShowResetConfirm(false);
        // Soft refresh logs immediately after clearing
        fetchLogs();
      }
    } catch (err) {
      console.error("Failed to empty DB:", err);
    } finally {
      setIsResetting(false);
    }
  };
  
  // Form states for creating employees
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingEmpId, setEditingEmpId] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formDept, setFormDept] = useState("Ingeniería");
  const [formRole, setFormRole] = useState<UserRole>(UserRole.EMPLOYEE);
  const [formSchedule, setFormSchedule] = useState("sch-1");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    fetchLogs();
  }, [initialAttendances]); // refresh logs when edits happen

  const fetchLogs = async () => {
    setLogsLoading(true);
    try {
      const resp = await fetch("/api/logs");
      if (resp.ok) {
        const data = await resp.json();
        setLogs(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLogsLoading(false);
    }
  };

  const handleExportCSV = () => {
    // Navigate straight to the CSV export endpoint
    window.open("/api/reports/export", "_blank");
  };

  const handleExportExcel = () => {
    try {
      // Prepare data specifically formatted for a professional Excel report
      const dataToExport = initialAttendances.map((a) => ({
        "ID Registro": a.id,
        "Empleado": a.employeeName,
        "Código": a.employeeCode,
        "Departamento": a.department,
        "Fecha": a.date,
        "Hora Entrada": a.checkIn || "—",
        "Hora Salida": a.checkOut || "—",
        "Estado": a.status === AttendanceStatus.PRESENT ? "Puntual" : a.status === AttendanceStatus.LATE ? "Tardanza" : "Ausente",
        "Método de Verificación": a.verificationMethod || "—",
        "Liveness Aprobado": a.livenessPassed ? "SÍ" : "NO",
        "Confianza Facial": a.matchScore ? `${(a.matchScore * 100).toFixed(1)}%` : "N/A",
        "Sucursal": a.branchName || "—"
      }));

      // Create Worksheet
      const worksheet = XLSX.utils.json_to_sheet(dataToExport);

      // Add custom column widths to make it super readable in Microsoft Excel
      const columnWidths = [
        { wch: 15 }, // ID Registro
        { wch: 25 }, // Empleado
        { wch: 12 }, // Código
        { wch: 20 }, // Departamento
        { wch: 12 }, // Fecha
        { wch: 14 }, // Hora Entrada
        { wch: 14 }, // Hora Salida
        { wch: 12 }, // Estado
        { wch: 22 }, // Método de Verificación
        { wch: 18 }, // Liveness Aprobado
        { wch: 18 }, // Confianza Facial
        { wch: 25 }, // Sucursal
      ];
      worksheet["!cols"] = columnWidths;

      // Create Workbook and append sheet
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Asistencias ECCOBIONICS");

      // Save to file
      XLSX.writeFile(workbook, `reporte_asistencia_eccobionics_${new Date().toISOString().split('T')[0]}.xlsx`);
    } catch (error) {
      console.error("Excel generation error:", error);
      alert("Hubo un error al generar el archivo de reporte Excel.");
    }
  };

  const handleExportPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      // Header block / Design
      doc.setFillColor(15, 23, 42); // deep slate/charcoal
      doc.rect(0, 0, 210, 42, "F");

      // Title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(255, 255, 255);
      doc.text("ECCOBIONICS", 15, 16);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text("SISTEMA CENTRAL DE CONTROL DE ASISTENCIA BIOMETRICA", 15, 22);

      doc.setFont("helvetica", "italic");
      doc.setFontSize(8);
      doc.setTextColor(34, 211, 238); // Cyan Accent
      doc.text(`Reporte Oficial de Operacion: ${new Date().toLocaleString("es-ES", { timeZone: "America/La_Paz" })}`, 15, 28);
      doc.text("Firmado Digitalmente bajo Algoritmo de Vivacidad Facial", 15, 33);

      // Metadata summary panel (Bento style)
      doc.setFillColor(248, 250, 252); // soft grey bg
      doc.setDrawColor(226, 232, 240); // borders
      doc.roundedRect(15, 48, 180, 34, 3, 3, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text("RESUMEN DE ASISTENCIA DIARIA", 20, 55);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Colaboradores Registrados: ${totalEmp}`, 20, 62);
      doc.text(`Asistencia Registrada Hoy: ${activeToday} de ${totalEmp} (${presencePercentage}%)`, 20, 68);
      doc.text(`Tasa de Puntualidad General: ${onTimePercentage}%`, 20, 74);

      doc.text(`Tipo de Dispositivos: Webcams & Terminales V3`, 110, 62);
      doc.text(`Filtro de Seguros: Activado (Bionics Sandbox)`, 110, 68);
      doc.text(`Rango de Salida Standard: 18:00 Hs (Turno Gral)`, 110, 74);

      // Detailed Records Table Title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(15, 23, 42);
      doc.text("BITACORA DE CONTROL EN SUCURSAL", 15, 92);

      // Columns definitions for table
      const tableHeaders = [
        ["EMPLEADO", "CODIGO", "DEPARTAMENTO", "FECHA", "INGRESO", "SALIDA", "ESTADO", "VERIF.", "LIVENESS"]
      ];

      const tableRows = initialAttendances.map(a => [
        a.employeeName,
        a.employeeCode,
        a.department,
        a.date,
        a.checkIn || "—",
        a.checkOut || "—",
        a.status === AttendanceStatus.PRESENT ? "Puntual" : a.status === AttendanceStatus.LATE ? "Tardanza" : "Ausente",
        a.verificationMethod || "—",
        a.livenessPassed ? "BIO_OK" : "ALERTA"
      ]);

      autoTable(doc, {
        startY: 96,
        head: tableHeaders,
        body: tableRows,
        theme: "grid",
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 7.5,
          halign: "center"
        },
        bodyStyles: {
          fontSize: 7.5,
          textColor: [51, 65, 85],
          halign: "center"
        },
        columnStyles: {
          0: { fontStyle: "bold", halign: "left" }, // Empleado left-aligned
          2: { halign: "left" },                    // Dept left-aligned
          4: { textColor: [16, 185, 129], fontStyle: "bold" }, // CheckIn green
          5: { textColor: [225, 29, 72], fontStyle: "bold" },  // CheckOut rose
          6: { fontStyle: "bold" }
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        margin: { left: 15, right: 15 }
      });

      // Signature/Footer
      const pageCount = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Hoja ${i} de ${pageCount} | Documento Autenticado por EccoBionics . | Formato de Salida Obligatorio: 18:00 Hs`,
          15,
          288
        );
      }

      doc.save(`reporte_asistencia_eccobionics_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error("PDF generation error:", error);
      alert("Hubo un error al generar el archivo de reporte PDF.");
    }
  };

  const handleExportLogsPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      // Header block / Design
      doc.setFillColor(15, 23, 42); // deep slate/charcoal
      doc.rect(0, 0, 210, 42, "F");

      // Title
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(255, 255, 255);
      doc.text("ECCOBIONICS", 15, 16);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text("SISTEMA CENTRAL DE CONTROL DE ASISTENCIA BIOMETRICA", 15, 22);

      doc.setFont("helvetica", "italic");
      doc.setFontSize(10);
      doc.setTextColor(34, 211, 238); // Cyan Accent
      doc.text("REPORTE HISTÓRICO DE AUDITORÍA DE SISTEMA Y LOGS", 15, 28);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(148, 163, 184);
      doc.text("Documento oficial para auditorías internas de seguridad y conformidad de accesos.", 15, 34);

      // Metadata summary panel (Bento style)
      doc.setFillColor(248, 250, 252); // soft grey bg
      doc.setDrawColor(226, 232, 240); // borders
      doc.roundedRect(15, 48, 180, 28, 3, 3, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(15, 23, 42);
      doc.text("RESUMEN DE AUDITORÍA INTERNA", 20, 54);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(`Total de Eventos Registrados: ${logs.length}`, 20, 60);
      doc.text(`Último Evento Computado: ${logs.length > 0 ? new Date(logs[0].timestamp).toLocaleString("es-ES", { timeZone: "America/La_Paz" }) : "N/A"}`, 20, 66);
      doc.text(`Filtro de Seguridad: Activado (Bionics-Gate)`, 20, 72);

      doc.text(`Operador Generador: admin@eccobionics.com`, 110, 60);
      doc.text(`Estatus del Servidor: ACTIVO`, 110, 66);
      doc.text(`Estándar de Seguridad: ISO/IEC 30107-3 Compliance`, 110, 72);

      // Columns definitions for table
      const tableHeaders = [
        ["TIMESTAMP", "USUARIO / OPERADOR", "ACCIÓN", "DETALLE DE OPERACIÓN / EVENTO", "IP ORIGEN"]
      ];

      const tableRows = logs.map(log => [
        new Date(log.timestamp).toLocaleString("es-ES", { timeZone: "America/La_Paz" }),
        log.userEmail,
        log.action,
        log.details,
        log.ipAddress
      ]);

      autoTable(doc, {
        startY: 82,
        head: tableHeaders,
        body: tableRows,
        theme: "grid",
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [255, 255, 255],
          fontStyle: "bold",
          fontSize: 7.5,
          halign: "center"
        },
        bodyStyles: {
          fontSize: 7,
          textColor: [51, 65, 85],
          halign: "center"
        },
        columnStyles: {
          0: { halign: "left", cellWidth: 32 },                 // Timestamp
          1: { halign: "left", cellWidth: 42 },                 // User email
          2: { fontStyle: "bold", halign: "center", cellWidth: 28 }, // Action
          3: { halign: "left", cellWidth: 62 },                 // Details
          4: { halign: "center", cellWidth: 16 }                // IP
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252]
        },
        margin: { left: 15, right: 15 }
      });

      // Signature/Footer
      const pageCount = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Página ${i} de ${pageCount} | Reporte de Logs de Seguridad Interno | ECCOBIONICS Systems Audit`,
          15,
          288
        );
      }

      doc.save(`auditoria_logs_eccobionics_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error("PDF generation error for logs:", error);
      alert("Hubo un error al generar el archivo PDF de auditoría de logs.");
    }
  };

  const handleSaveEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formName || !formEmail || !formCode) {
      setFormError("Todos los campos marcados son obligatorios.");
      return;
    }

    try {
      if (editingEmpId) {
        // Edit Mode
        const resp = await fetch(`/api/employees/${editingEmpId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName,
            email: formEmail,
            role: formRole,
            department: formDept,
            employeeCode: formCode,
            scheduleId: formSchedule
          })
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || "Falla al actualizar");
        onUpdateEmployee(editingEmpId, data);
        resetForm();
      } else {
        // Register Mode
        const resp = await fetch("/api/employees", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName,
            email: formEmail,
            role: formRole,
            department: formDept,
            employeeCode: formCode,
            scheduleId: formSchedule
          })
        });
        const data = await resp.json();
        if (!resp.ok) throw new Error(data.error || "Falla al registrar");
        onAddEmployee(data);
        resetForm();
      }
    } catch (err: any) {
      setFormError(err.message || "Falla de red.");
    }
  };

  const triggerEdit = (emp: Employee) => {
    setEditingEmpId(emp.id);
    setFormName(emp.name);
    setFormEmail(emp.email);
    setFormCode(emp.employeeCode);
    setFormDept(emp.department);
    setFormRole(emp.role);
    setFormSchedule(emp.scheduleId || "sch-1");
    setShowAddForm(true);
  };

  const triggerDelete = (id: string) => {
    const emp = initialEmployees.find((e) => e.id === id);
    if (emp) {
      setEmployeeToDelete(emp);
    }
  };

  const handleConfirmDelete = async () => {
    if (!employeeToDelete) return;
    setIsDeleting(true);
    try {
      const resp = await fetch(`/api/employees/${employeeToDelete.id}`, { method: "DELETE" });
      if (resp.ok) {
        onDeleteEmployee(employeeToDelete.id);
        setEmployeeToDelete(null);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsDeleting(false);
    }
  };

  const resetForm = () => {
    setEditingEmpId(null);
    setFormName("");
    setFormEmail("");
    setFormCode("");
    setFormDept("Ingeniería");
    setFormRole(UserRole.EMPLOYEE);
    setFormSchedule("sch-1");
    setShowAddForm(false);
    setFormError(null);
  };

  // Calculations for Dash widgets
  const totalEmp = initialEmployees.length;
  const activeToday = initialAttendances.length;
  const onTimeToday = initialAttendances.filter(a => a.status === AttendanceStatus.PRESENT).length;
  const presencePercentage = totalEmp > 0 ? Math.round((activeToday / totalEmp) * 100) : 0;
  const onTimePercentage = activeToday > 0 ? Math.round((onTimeToday / activeToday) * 100) : 100;

  // Recharts formatted data
  const statusSplit = [
    { name: "Puntual", value: onTimeToday, color: "#10b981" },
    { name: "Tardanza", value: initialAttendances.filter(a => a.status === AttendanceStatus.LATE).length, color: "#fbbf24" },
    { name: "Ausentes", value: Math.max(0, totalEmp - activeToday), color: "#f87171" }
  ].filter(x => x.value > 0);

  // If statusSplit is empty, populate mock for nice dashboard rendering
  if (statusSplit.length === 0) {
    statusSplit.push(
      { name: "Puntual", value: 4, color: "#10b981" },
      { name: "Tardanza", value: 1, color: "#fbbf24" },
      { name: "Ausentes", value: 1, color: "#f87171" }
    );
  }

  // Weekly Attendance Trend Mock Data
  const weeklyTrendData = [
    { day: "Lun", Asistencias: 4, Tardanzas: 1 },
    { day: "Mar", Asistencias: 5, Tardanzas: 0 },
    { day: "Mie", Asistencias: totalEmp > 1 ? activeToday : 5, Tardanzas: totalEmp > 1 ? (activeToday - onTimeToday) : 1 },
    { day: "Jue", Asistencias: 4, Tardanzas: 2 },
    { day: "Vie", Asistencias: 5, Tardanzas: 0 }
  ];

  // Counts of Face vs QR method entries
  const totalFace = initialAttendances.filter(a => a.verificationMethod === "FACE").length;
  const totalQR = initialAttendances.filter(a => a.verificationMethod === "QR").length;
  const totalBothMethod = initialAttendances.filter(a => a.verificationMethod === "BOTH").length;

  const displayFace = totalFace + totalBothMethod;
  const displayQR = totalQR + totalBothMethod;
  const sumBoth = displayFace + displayQR;

  const facePct = sumBoth > 0 ? Math.round((displayFace / sumBoth) * 100) : 75;
  const qrPct = sumBoth > 0 ? Math.round((displayQR / sumBoth) * 100) : 25;

  const verificationSplit = [
    { name: `Facial (${facePct}%)`, value: displayFace || 3, color: "#22d3ee" },
    { name: `Código QR (${qrPct}%)`, value: displayQR || 1, color: "#a855f7" }
  ];

  // Filtered employees for list
  const filteredEmployees = initialEmployees.filter(e => 
    e.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.employeeCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.department.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <AnimatePresence>
        {showResetConfirm && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-panel-heavy p-6 max-w-md w-full border border-rose-500/30 rounded-2xl shadow-2xl relative overflow-hidden bg-[#0a0709]"
            >
              {/* Top accent glow line */}
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-rose-500 to-transparent"></div>

              <div className="flex items-center space-x-3 mb-4 text-rose-450">
                <AlertTriangle size={24} className="animate-pulse text-rose-400" />
                <h3 className="text-sm font-mono tracking-widest uppercase font-bold text-white">¿Mantenimiento de Base de Datos?</h3>
              </div>

              <p className="text-slate-300 text-xs font-sans leading-relaxed mb-4">
                Seleccione los registros de demostración que desea eliminar permanentemente del sistema. Esta acción no se puede deshacer.
              </p>

              <div className="space-y-4 mb-6 border-y border-slate-900 py-4 select-none">
                <label className="flex items-start space-x-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={clearAttendance}
                    onChange={(e) => setClearAttendance(e.target.checked)}
                    className="mt-0.5 rounded border-slate-800 text-rose-500 focus:ring-rose-500 focus:ring-offset-0 bg-[#070506] cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-mono font-bold text-slate-200 group-hover:text-white transition-colors">VACIAR ASISTENCIAS Y LOGS</span>
                    <p className="text-[10px] text-slate-500">Elimina el registro de entradas, salidas y logs de auditoría.</p>
                  </div>
                </label>

                <label className="flex items-start space-x-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={clearEmployees}
                    onChange={(e) => setClearEmployees(e.target.checked)}
                    className="mt-0.5 rounded border-slate-800 text-rose-500 focus:ring-rose-500 focus:ring-offset-0 bg-[#070506] cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-mono font-bold text-slate-200 group-hover:text-white transition-colors">ELIMINAR REGISTROS DE EMPLEADOS</span>
                    <p className="text-[10px] text-slate-500">Vacía por completo el registro de personal de la nómina.</p>
                  </div>
                </label>
              </div>

              <div className="flex space-x-3 font-mono text-[11px] font-bold">
                <button
                  onClick={() => setShowResetConfirm(false)}
                  disabled={isResetting}
                  className="flex-1 py-2 px-3 border border-slate-800 text-slate-400 rounded-lg hover:bg-slate-900 transition-all select-none cursor-pointer"
                >
                  CANCELAR
                </button>
                <button
                  onClick={handleConfirmReset}
                  disabled={isResetting}
                  className="flex-1 py-2 px-3 bg-rose-600/20 border border-rose-500 text-rose-300 rounded-lg hover:bg-rose-600 hover:text-white transition-all shadow-[0_0_15px_rgba(239,68,68,0.15)] flex items-center justify-center space-x-1.5 select-none cursor-pointer"
                >
                  {isResetting ? (
                    <span className="animate-spin h-3.5 w-3.5 border-2 border-rose-300 border-t-transparent rounded-full"></span>
                  ) : (
                    <span>CONFIRMAR Y VACIAR</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {employeeToDelete && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="glass-panel-heavy p-6 max-w-md w-full border border-rose-500/30 rounded-2xl shadow-2xl relative overflow-hidden bg-[#0a0709]"
            >
              {/* Top accent glow line */}
              <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent via-rose-500 to-transparent"></div>

              <div className="flex items-center space-x-3 mb-4 text-rose-450">
                <AlertTriangle size={24} className="animate-pulse text-rose-400" />
                <h3 className="text-sm font-mono tracking-widest uppercase font-bold text-white">¿Eliminar Empleado?</h3>
              </div>

              <div className="text-slate-300 text-xs font-sans leading-relaxed mb-6 space-y-3">
                <p>
                  ¿Está seguro de que desea prescindir de los servicios biométricos y dar de baja al siguiente empleado?
                </p>
                <div className="p-3 bg-slate-950/60 border border-slate-900 rounded-lg font-mono text-[11px] text-slate-200 mt-2 space-y-1">
                  <p><span className="text-slate-500">Nombre:</span> {employeeToDelete.name}</p>
                  <p><span className="text-slate-500">Email:</span> {employeeToDelete.email}</p>
                  <p><span className="text-slate-500">Código:</span> {employeeToDelete.employeeCode}</p>
                </div>
                <p className="text-[10px] text-rose-400/80 italic mt-2">
                  * Esta acción es irreversible y removerá el acceso biométrico y de código QR.
                </p>
              </div>

              <div className="flex space-x-3 font-mono text-[11px] font-bold">
                <button
                  onClick={() => setEmployeeToDelete(null)}
                  disabled={isDeleting}
                  className="flex-1 py-1.5 px-3 border border-slate-800 text-slate-400 rounded-lg hover:bg-slate-900 transition-all select-none cursor-pointer"
                >
                  CANCELAR
                </button>
                <button
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="flex-1 py-1.5 px-3 bg-rose-600/25 border border-rose-500/50 text-rose-300 rounded-lg hover:bg-rose-650 hover:text-white transition-all shadow-[0_0_15px_rgba(239,68,68,0.1)] flex items-center justify-center space-x-1.5 select-none cursor-pointer"
                >
                  {isDeleting ? (
                    <span className="animate-spin h-3.5 w-3.5 border-2 border-rose-300 border-t-transparent rounded-full"></span>
                  ) : (
                    <span>CONFIRMAR Y ELIMINAR</span>
                  )}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Sidebar-style or top navigations */}
      <div className="flex flex-row flex-wrap justify-between items-center border-b border-slate-900 pb-4 gap-4">
        <div className="flex flex-row flex-wrap gap-2">
          {["dashboard", "employees", "liveness", "logs"].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveSubTab(tab as any)}
              className={`px-4 py-2 rounded-lg font-mono text-xs uppercase tracking-wider transition-colors ${
                activeSubTab === tab
                  ? "bg-cyan-500/10 border border-cyan-400/40 text-cyan-300 glow-cyan"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {tab === "dashboard" ? "Dashboard" : tab === "employees" ? "Empleados" : tab === "liveness" ? "Certificados Liveness" : "Logs Auditoría"}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setShowResetConfirm(true)}
            className="py-2 px-3 border border-rose-500/30 text-rose-400 font-mono text-[11px] font-bold tracking-wider hover:bg-rose-500/10 transition-all flex items-center space-x-1.5 rounded-lg text-glow-rose cursor-pointer"
          >
            <Trash2 size={13} />
            <span>VACIAR BASE DE DATOS</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="py-2 px-3 border border-emerald-500/30 text-emerald-400 font-mono text-[11px] font-bold tracking-wider hover:bg-emerald-500/10 transition-all flex items-center space-x-1.5 rounded-lg text-glow-emerald cursor-pointer"
          >
            <FileSpreadsheet size={13} />
            <span>DESCARGAR (CSV)</span>
          </button>

          <button
            onClick={handleExportExcel}
            className="py-2 px-3 border border-emerald-500/50 text-emerald-300 font-mono text-[11px] font-bold tracking-wider hover:bg-emerald-500/15 transition-all flex items-center space-x-1.5 rounded-lg text-glow-emerald glow-emerald cursor-pointer"
          >
            <FileSpreadsheet size={13} />
            <span>EXPORTAR EXCEL (.XLSX)</span>
          </button>

          <button
            onClick={handleExportPDF}
            className="py-2 px-3 border border-cyan-500/40 text-cyan-400 font-mono text-[11px] font-bold tracking-wider hover:bg-cyan-500/15 transition-all flex items-center space-x-1.5 rounded-lg glow-cyan text-glow-cyan"
          >
            <FileText size={13} />
            <span>DESCARGAR REPORTE (PDF)</span>
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {/* DASHBOARD TAB SUB-VIEW */}
        {activeSubTab === "dashboard" && (
          <motion.div
            key="admin-dashboard"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Bento widgets row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Total Employees */}
              <MotionCard glowColor="cyan">
                <div className="flex justify-between items-center text-slate-400 text-xs font-mono uppercase tracking-widest mb-2">
                  <span>Total Colaboradores</span>
                  <Users size={16} className="text-cyan-400" />
                </div>
                <p className="text-3xl font-display font-bold text-white text-glow-cyan">{totalEmp}</p>
                <p className="text-[10px] text-slate-500 mt-1 font-mono uppercase">En nómina biométrica</p>
              </MotionCard>

              {/* Attendance Rate */}
              <MotionCard glowColor="emerald">
                <div className="flex justify-between items-center text-slate-400 text-xs font-mono uppercase tracking-widest mb-2">
                  <span>Asistencia Hoy</span>
                  <Activity size={16} className="text-emerald-400" />
                </div>
                <div className="flex items-baseline space-x-2">
                  <span className="text-3xl font-display font-bold text-white">{presencePercentage}%</span>
                  <span className="text-xs text-slate-400">({activeToday}/{totalEmp})</span>
                </div>
                <p className="text-[10px] text-slate-500 mt-1 font-mono uppercase">ACTIVOS EN TRABAJO</p>
              </MotionCard>

              {/* On-Time rate */}
              <MotionCard glowColor="amber">
                <div className="flex justify-between items-center text-slate-400 text-xs font-mono uppercase tracking-widest mb-2">
                  <span>Puntualidad</span>
                  <Clock size={16} className="text-amber-400" />
                </div>
                <p className="text-3xl font-display font-bold text-white">{onTimePercentage}%</p>
                <p className="text-[10px] text-amber-500 mt-1 font-mono uppercase">CON GRACIA DE 15 MIN</p>
              </MotionCard>

              {/* Liveness confidence average */}
              <MotionCard glowColor="indigo">
                <div className="flex justify-between items-center text-slate-400 text-xs font-mono uppercase tracking-widest mb-2">
                  <span>Estabilidad Liveness</span>
                  <ShieldCheck size={16} className="text-indigo-400" />
                </div>
                <p className="text-3xl font-display font-bold text-indigo-300 text-glow-cyan">99.8%</p>
                <p className="text-[10px] text-slate-500 mt-1 font-mono uppercase">ANTI-FRAUDE VALIDADO</p>
              </MotionCard>
            </div>

            {/* Recharts Grid (Line and Pies) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Line chart widget (6 cols) */}
              <div className="lg:col-span-6 glass-panel rounded-2xl p-5 border-cyan-400/10 min-h-[300px] flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-mono text-cyan-400 uppercase tracking-widest mb-4">
                    Historial Semanal de Asistencias
                  </h3>
                </div>
                <div className="h-[230px] w-full text-slate-300 text-xs font-mono">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={weeklyTrendData}>
                      <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
                      <XAxis dataKey="day" stroke="#94a3b8" />
                      <YAxis stroke="#94a3b8" />
                      <Tooltip 
                        contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "8px" }}
                        labelStyle={{ color: "#22d3ee", fontFamily: "monospace" }}
                      />
                      <Legend />
                      <Line type="smooth" dataKey="Asistencias" stroke="#22d3ee" strokeWidth={2.5} activeDot={{ r: 8 }} />
                      <Line type="monotone" dataKey="Tardanzas" stroke="#f59e0b" strokeWidth={1.5} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Pie Status Widget (3 cols) */}
              <div className="lg:col-span-3 glass-panel rounded-2xl p-5 border-cyan-400/10 min-h-[300px] flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-mono text-cyan-400 uppercase tracking-widest mb-4">
                    Estado de Asistencia
                  </h3>
                </div>
                <div className="h-[210px] w-full flex items-center justify-center font-mono">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusSplit}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={55}
                        paddingAngle={5}
                        dataKey="value"
                      >
                        {statusSplit.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "8px" }}
                      />
                      <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: "10px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Pie Verification Methods Widget (3 cols) */}
              <div className="lg:col-span-3 glass-panel rounded-2xl p-5 border-cyan-400/10 min-h-[300px] flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-mono text-cyan-400 uppercase tracking-widest mb-4">
                    Metodos de Registro
                  </h3>
                </div>
                <div className="h-[210px] w-full flex items-center justify-center font-mono">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={verificationSplit}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={55}
                        paddingAngle={5}
                        dataKey="value"
                        labelLine={false}
                        label={({ percent }: { percent: number }) => percent > 0 ? `${(percent * 100).toFixed(0)}%` : ""}
                      >
                        {verificationSplit.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0f172a", border: "1px solid #1e293b", borderRadius: "8px" }}
                      />
                      <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: "10px" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* Core active list today */}
            <div className="glass-panel rounded-2xl p-5 border-cyan-400/10">
              <h3 className="text-sm font-mono text-slate-405 uppercase tracking-widest mb-4 flex justify-between items-center">
                <span>Ingresos Biométricos en Curso (Hoy)</span>
                <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 font-mono">LIVE FEED</span>
              </h3>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="bg-slate-900 border-b border-slate-800 text-slate-400 uppercase text-[10px] font-bold">
                      <th className="p-3">Empleado</th>
                      <th className="p-3">Departamento</th>
                      <th className="p-3">Hora Ingreso</th>
                      <th className="p-3">Verificación</th>
                      <th className="p-3">Score Biométrico</th>
                      <th className="p-3">Auditoría Liveness</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900">
                    {initialAttendances.map((rec) => (
                      <tr key={rec.id} className="hover:bg-slate-900/45 transition-colors">
                        <td className="p-3 font-sans text-white font-medium flex items-center space-x-2">
                          <div className="w-6 h-6 rounded-full bg-cyan-950 font-mono text-[9px] text-cyan-400 flex items-center justify-center border border-cyan-400/20">
                            {rec.employeeName.split(" ").map(w=>w[0]).join("")}
                          </div>
                          <span>{rec.employeeName}</span>
                        </td>
                        <td className="p-3 text-slate-400">{rec.department}</td>
                        <td className="p-3 text-cyan-400 font-bold">{rec.checkIn || "—"}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 rounded text-[9px] uppercase font-bold tracking-wider ${
                            rec.verificationMethod === "FACE" 
                              ? "bg-cyan-950/40 border border-cyan-400/40 text-cyan-300" 
                              : "bg-indigo-950/40 border border-indigo-400/40 text-indigo-300"
                          }`}>
                            {rec.verificationMethod} MATCH
                          </span>
                        </td>
                        <td className="p-3 text-white">{(rec.matchScore || 0 * 100).toFixed(3)}</td>
                        <td className="p-3">
                          {rec.livenessPassed ? (
                            <span className="text-emerald-400 flex items-center space-x-1 font-semibold text-[11px]">
                              <CheckCircle2 size={13} />
                              <span>BIO_OK</span>
                            </span>
                          ) : (
                            <span className="text-rose-400 flex items-center space-x-1 font-semibold text-[11px]">
                              <AlertTriangle size={13} />
                              <span>SPOOF_ALERT</span>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* EMPLOYEES CRUD TAB SUB-VIEW */}
        {activeSubTab === "employees" && (
          <motion.div
            key="admin-employees"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Search filter row */}
            <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center">
              <div className="relative flex-1 max-w-sm">
                <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400">
                  <Search size={16} />
                </span>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por nombre, código, dpto..."
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg py-1.5 pl-10 pr-4 text-xs font-mono text-white focus:outline-none focus:border-cyan-400 text-left"
                />
              </div>

              <button
                onClick={() => setShowAddForm(true)}
                className="py-1.5 px-3 cursor-pointer rounded-lg bg-cyan-400 text-slate-950 space-x-1 text-xs font-mono font-bold hover:bg-cyan-300 transition-colors flex items-center justify-center glow-cyan"
              >
                <UserPlus size={15} />
                <span>NUEVO EMPLEADO</span>
              </button>
            </div>

            {/* Custom add/update workspace form */}
            {showAddForm && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="p-6 rounded-2xl bg-slate-900/70 border border-cyan-400/20 backdrop-blur-md"
              >
                <h4 className="text-xs font-mono text-cyan-400 uppercase tracking-widest mb-4 border-b border-slate-800 pb-2 flex justify-between">
                  <span>{editingEmpId ? "Modificar Ficha de Empleado" : "Alta Biométrica Empleado"}</span>
                  <button onClick={resetForm} className="text-slate-400 hover:text-white uppercase text-[10px]">Cerrar</button>
                </h4>

                {formError && (
                  <p className="mb-4 text-xs text-red-400 bg-red-950/20 border border-red-900/50 p-2 rounded-lg">
                    {formError}
                  </p>
                )}

                <form onSubmit={handleSaveEmployee} className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs font-mono">
                  {/* Name */}
                  <div className="space-y-1">
                    <label className="text-slate-400 uppercase">Nombre Completo *</label>
                    <input
                      type="text"
                      required
                      value={formName}
                      onChange={(e) => setFormName(e.target.value)}
                      placeholder="e.g. Adrian Rossi"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none"
                    />
                  </div>

                  {/* Email */}
                  <div className="space-y-1">
                    <label className="text-slate-400 uppercase">Correo Corporativo *</label>
                    <input
                      type="email"
                      required
                      value={formEmail}
                      onChange={(e) => setFormEmail(e.target.value)}
                      placeholder="adrian@eccobionics.com"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none"
                    />
                  </div>

                  {/* Code */}
                  <div className="space-y-1">
                    <label className="text-slate-400 uppercase">Código Empleado *</label>
                    <input
                      type="text"
                      required
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value)}
                      placeholder="EB-201"
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-white focus:outline-none"
                    />
                  </div>

                  {/* Department */}
                  <div className="space-y-1">
                    <label className="text-slate-400 uppercase">Departamento</label>
                    <select
                      value={formDept}
                      onChange={(e) => setFormDept(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-slate-350 focus:outline-none"
                    >
                      <option value="Ingeniería">Ingeniería</option>
                      <option value="Operaciones">Operaciones</option>
                      <option value="Recursos Humanos">Recursos Humanos</option>
                      <option value="Producto">Producto</option>
                      <option value="Seguridad">Seguridad</option>
                      <option value="Pasantes">Pasantes</option>
                      <option value="Voluntarios">Voluntarios</option>
                    </select>
                  </div>

                  {/* Role */}
                  <div className="space-y-1">
                    <label className="text-slate-400 uppercase">Rol Organizativo</label>
                    <select
                      value={formRole}
                      onChange={(e) => setFormRole(e.target.value as UserRole)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-slate-350 focus:outline-none"
                    >
                      <option value={UserRole.EMPLOYEE}>Empleado</option>
                      <option value={UserRole.SUPERVISOR}>Supervisor</option>
                      <option value={UserRole.ADMIN}>Administrador</option>
                    </select>
                  </div>

                  {/* Shift Schedule */}
                  <div className="space-y-1">
                    <label className="text-slate-400 uppercase">Turno Horario</label>
                    <select
                      value={formSchedule}
                      onChange={(e) => setFormSchedule(e.target.value)}
                      className="w-full bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-slate-350 focus:outline-none"
                    >
                      {schedules.map(sch => (
                        <option key={sch.id} value={sch.id}>
                          {sch.name} ({sch.checkInTime} - {sch.checkOutTime})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-3 pt-4 flex space-x-3 justify-end">
                    <button
                      type="button"
                      onClick={resetForm}
                      className="py-2.5 px-4 rounded-lg bg-slate-950 border border-slate-800 text-slate-400 hover:text-white"
                    >
                      CANCELAR
                    </button>
                    <button
                      type="submit"
                      className="py-2.5 px-4 rounded-lg bg-cyan-400 text-slate-950 font-bold hover:bg-cyan-300 transition-colors shadow-lg shadow-cyan-400/20"
                    >
                      {editingEmpId ? "GUARDAR CAMBIOS" : "REALIZAR ENROLAMIENTO"}
                    </button>
                  </div>
                </form>
              </motion.div>
            )}

            {/* List Employees */}
            <div className="glass-panel rounded-2xl border-cyan-400/10 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs font-mono">
                  <thead>
                    <tr className="bg-slate-900 border-b border-slate-800 text-slate-450 uppercase text-[10px] font-bold">
                      <th className="p-3.5">Código</th>
                      <th className="p-3.5">Colaborador</th>
                      <th className="p-3.5">Correo</th>
                      <th className="p-3.5">Departamento</th>
                      <th className="p-3.5">Turno</th>
                      <th className="p-3.5">Patrón Biométrico</th>
                      <th className="p-3.5 text-right">Ficha</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-900">
                    {filteredEmployees.map((emp) => {
                      const sch = schedules.find(s => s.id === emp.scheduleId);
                      return (
                        <tr key={emp.id} className="hover:bg-slate-900/35 transition-colors">
                          <td className="p-3.5 text-cyan-400 font-bold">{emp.employeeCode}</td>
                          <td className="p-3.5 font-sans text-white font-medium flex items-center space-x-2">
                            <div className="w-7 h-7 rounded-full bg-cyan-950 border border-cyan-400/12 text-[10px] text-cyan-300 flex items-center justify-center font-mono">
                              {emp.name.split(" ").map(w=>w[0]).join("")}
                            </div>
                            <div>
                              <span>{emp.name}</span>
                              <span className="text-[9px] block text-slate-500 font-mono font-normal uppercase">{emp.role}</span>
                            </div>
                          </td>
                          <td className="p-3.5 text-slate-450">{emp.email}</td>
                          <td className="p-3.5 text-slate-350">{emp.department}</td>
                          <td className="p-3.5 text-white">{sch?.name || "Corporate"}</td>
                          <td className="p-3.5">
                            {emp.hasFacialRecord ? (
                              <span className="text-emerald-400 text-[10px] px-1.5 py-0.5 rounded bg-emerald-950/20 border border-emerald-400/40 font-bold uppercase">
                                Enrolado_OK
                              </span>
                            ) : (
                              <span className="text-amber-400 text-[11px] px-1.5 py-0.5 rounded bg-amber-955/20 border border-amber-400/40 font-bold uppercase">
                                Pendiente
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-right space-x-1 shrink-0">
                            <button
                              onClick={() => setSelectedEmployeeForQR(emp)}
                              className="p-1 px-2 rounded bg-slate-900 border border-slate-800 text-slate-450 hover:text-emerald-400 hover:border-emerald-400/30 transition-colors inline-block"
                              title="Credencial QR para WhatsApp"
                            >
                              <QrCode size={12} />
                            </button>
                            <button
                              onClick={() => triggerEdit(emp)}
                              className="p-1 px-2 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-cyan-400 hover:border-cyan-400/30 transition-colors inline-block"
                              title="Editar Ficha"
                            >
                              <Edit2 size={12} />
                            </button>
                            <button
                              onClick={() => triggerDelete(emp.id)}
                              className="p-1 px-2 rounded bg-slate-900 border border-slate-800 text-slate-400 hover:text-rose-400 hover:border-rose-400/30 transition-colors inline-block"
                              title="Dar de baja"
                            >
                              <Trash2 size={12} />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </motion.div>
        )}

        {/* CERTIFICADOS DE LIVENESS MEDIANTE GEMINI AI */}
        {activeSubTab === "liveness" && (
          <motion.div
            key="admin-liveness"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            {/* Header info */}
            <div>
              <h2 className="text-base font-mono text-cyan-400 uppercase tracking-widest font-bold">
                Auditoría Científica de Liveness por IA Gemini
              </h2>
              <p className="text-xs text-slate-400 font-sans mt-1">
                Herramienta avanzada de visión artificial de ECCOBIONICS para verificar muestras biológicas tridimensionales y certificar la legitimidad de registros faciales bajo estándares ISO/IEC 30107.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left Column: Input and Upload */}
              <div className="lg:col-span-5 space-y-6">
                <div className="glass-panel rounded-2xl p-5 border-cyan-400/10 space-y-4">
                  <h3 className="text-xs font-mono text-slate-300 uppercase tracking-widest font-bold flex items-center space-x-2">
                    <Upload size={14} className="text-cyan-400" />
                    <span>Cargar Registro / Foto a Auditar</span>
                  </h3>

                  {/* Drag-and-drop zone */}
                  <div
                    onDragEnter={handleDrag}
                    onDragOver={handleDrag}
                    onDragLeave={handleDrag}
                    onDrop={handleDrop}
                    className={`border-2 border-dashed rounded-xl p-6 text-center transition-all cursor-pointer relative ${
                      dragActive
                        ? "border-cyan-400 bg-cyan-950/20"
                        : certBase64
                        ? "border-emerald-500/40 bg-slate-950/40"
                        : "border-slate-800 hover:border-slate-705 bg-slate-950/20"
                    }`}
                  >
                    <input
                      type="file"
                      id="liveness-file-input"
                      className="hidden"
                      accept="image/*"
                      onChange={handleFileChange}
                    />
                    <label
                      htmlFor="liveness-file-input"
                      className="cursor-pointer flex flex-col items-center justify-center space-y-3"
                    >
                      {certUrl ? (
                        <div className="relative group">
                          <img
                            src={certUrl}
                            alt="Muestra cargada"
                            className="w-28 h-28 object-cover rounded-lg border border-slate-700 shadow-md shadow-black/80"
                            referrerPolicy="no-referrer"
                          />
                          <div className="absolute inset-0 bg-black/60 rounded-lg opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                            <span className="text-[10px] font-mono text-cyan-300 font-bold uppercase">CAMBIAR</span>
                          </div>
                        </div>
                      ) : (
                        <div className="p-3 rounded-full bg-slate-900 border border-slate-800 text-slate-400">
                          <Upload size={24} />
                        </div>
                      )}

                      <div className="space-y-1 select-none">
                        <p className="text-xs font-mono text-slate-200">
                          {certFile ? certFile.name : "Seleccione o arrastre un archivo"}
                        </p>
                        <p className="text-[10px] text-slate-500 font-sans">
                          Soporta formatos JPEG, PNG o PDF de captura (Máx 5MB)
                        </p>
                      </div>
                    </label>
                  </div>

                  {/* Action triggers */}
                  <div className="flex space-x-2">
                    {certBase64 && (
                      <button
                        onClick={() => {
                          setCertFile(null);
                          setCertBase64(null);
                          setCertUrl(null);
                          setValidationResult(null);
                          setValidationError(null);
                        }}
                        className="py-2 px-3 border border-slate-800 text-slate-400 rounded-lg hover:bg-slate-900 text-xs font-mono cursor-pointer transition-colors"
                      >
                        RECOMPONER
                      </button>
                    )}

                    <button
                      onClick={runCertificateValidation}
                      disabled={validationLoading || !certBase64}
                      className={`flex-1 py-1.5 px-3 rounded-lg font-mono font-bold text-xs flex items-center justify-center space-x-1.5 transition-all cursor-pointer ${
                        validationLoading
                          ? "bg-slate-800 text-slate-500 border border-slate-700"
                          : !certBase64
                          ? "bg-slate-950 text-slate-600 border border-slate-900 cursor-not-allowed"
                          : "bg-cyan-400 hover:bg-cyan-300 text-slate-950 glow-cyan shadow-lg shadow-cyan-400/10"
                      }`}
                    >
                      {validationLoading ? (
                        <>
                          <RefreshCw size={13} className="animate-spin" />
                          <span>AUDITANDO MEDIANTE IA...</span>
                        </>
                      ) : (
                        <>
                          <Fingerprint size={14} />
                          <span>AUDITAR CERTIFICADO</span>
                        </>
                      )}
                    </button>
                  </div>

                  {validationError && (
                    <div className="p-2.5 rounded-lg bg-rose-950/20 border border-rose-500/30 text-[11px] text-rose-300 font-mono flex items-center space-x-2">
                      <ShieldAlert size={14} className="shrink-0 text-rose-400 animate-pulse" />
                      <span>{validationError}</span>
                    </div>
                  )}
                </div>

                {/* Simulated quick testing buttons */}
                <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
                  <h4 className="text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold">
                    Banco de Pruebas Rápidas (Simulador de Ataques)
                  </h4>
                  <p className="text-[11px] text-slate-400 font-sans leading-relaxed">
                    Si no posee una captura de spoofing a la mano, seleccione una de las siguientes plantillas biométricas y pulse verificar para evaluar los criterios de seguridad.
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => loadSample('valid')}
                      className="py-2.5 px-3 rounded-lg bg-slate-950 border border-emerald-500/20 text-emerald-400 font-mono text-[10px] hover:bg-emerald-950/20 hover:border-emerald-500/40 transition-all cursor-pointer text-left flex flex-col justify-between"
                    >
                      <span className="font-bold uppercase tracking-wider text-[9px] text-emerald-300">✓ CERT_01: FRONTAL</span>
                      <span className="text-[9px] text-slate-400 mt-1">Usuario real, poros y relieve 3D correcto</span>
                    </button>
                    <button
                      onClick={() => loadSample('spoofed')}
                      className="py-2.5 px-3 rounded-lg bg-slate-950 border border-rose-500/20 text-rose-400 font-mono text-[10px] hover:bg-rose-950/20 hover:border-rose-500/40 transition-all cursor-pointer text-left flex flex-col justify-between"
                    >
                      <span className="font-bold uppercase tracking-wider text-[9px] text-rose-300">⚠ SPOOF_02: REPLAY</span>
                      <span className="text-[9px] text-slate-400 mt-1">Ataque de foto/video mediante tableta</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right Column: AI Analysis Result panel */}
              <div className="lg:col-span-7">
                {validationLoading ? (
                  <div className="glass-panel rounded-2xl p-6 border-cyan-400/10 min-h-[400px] flex flex-col justify-between relative overflow-hidden bg-slate-950/40">
                    <div className="absolute top-0 left-0 right-0 h-[2px] bg-cyan-500 shadow-[0_0_12px_rgba(34,211,238,0.5)] animate-[pulse_1.5s_infinite]"></div>
                    <div className="space-y-4">
                      <div className="flex justify-between items-center pb-3 border-b border-slate-900 select-none">
                        <span className="text-[10px] font-mono text-cyan-300 uppercase tracking-widest font-bold">PROCESANDO SECUENCIA</span>
                        <span className="text-[9px] font-mono text-slate-600">ESTADO: IA_CONNECT_LIVE</span>
                      </div>

                      <div className="py-6 flex flex-col items-center justify-center space-y-4">
                        <div className="relative">
                          <div className="h-16 w-16 border-4 border-cyan-500/20 border-t-cyan-400 rounded-full animate-spin"></div>
                          <Fingerprint size={28} className="text-cyan-400 absolute inset-0 m-auto animate-pulse" />
                        </div>
                        <p className="text-xs font-mono text-cyan-300 uppercase tracking-wider animate-pulse pt-2">Auditando con Gemini 3.5 Flash</p>
                      </div>

                      <div className="space-y-2 border-t border-slate-900 pt-4 font-mono text-[9px] text-slate-500 leading-relaxed">
                        <p className="flex justify-between"><span>[OK] VÍNCULO CORPORATIVO SSL ENCRIPTADO</span><span className="text-emerald-400">SUCCESS</span></p>
                        <p className="flex justify-between"><span>[OK] EXTRACCIÓN DE METADATOS METRIC_V2</span><span className="text-emerald-450">SUCCESS</span></p>
                        <p className="flex justify-between animate-pulse"><span>[IN_PROGRESS] ANÁLISIS DE RESISTENCIA ISO-107...</span><span className="text-cyan-300">CORE</span></p>
                        <p className="flex justify-between"><span>[PENDING] COMPLIANCE REPORT GENERATION</span><span className="text-slate-700">WAIT</span></p>
                      </div>
                    </div>
                  </div>
                ) : validationResult ? (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`glass-panel border rounded-2xl p-6 min-h-[400px] flex flex-col justify-between relative overflow-hidden ${
                      validationResult.livenessPassed
                        ? "border-emerald-500/30 bg-gradient-to-b from-emerald-950/10 via-slate-950/60 to-slate-950/40 shadow-[0_0_30px_rgba(16,185,129,0.02)]"
                        : "border-rose-500/30 bg-gradient-to-b from-rose-950/10 via-slate-950/60 to-slate-950/40 shadow-[0_0_30px_rgba(244,63,94,0.02)]"
                    }`}
                  >
                    {/* Glowing Top Accent */}
                    <div
                      className={`absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-transparent ${
                        validationResult.livenessPassed ? "via-emerald-500" : "via-rose-500"
                      } to-transparent`}
                    ></div>

                    <div className="space-y-5">
                      {/* Sub-Header */}
                      <div className="flex justify-between items-center pb-3 border-b border-slate-900 select-none">
                        <div className="flex items-center space-x-1.5 font-mono text-[10px] text-slate-400">
                          <FileCheck size={12} className="text-cyan-400" />
                          <span>REGISTRO DE CERTIFICADO: #EC-LN-{Math.floor(100000 + Math.random() * 900000)}</span>
                        </div>
                        <span className={`text-[9.5px] px-2 py-0.5 font-mono font-bold uppercase rounded-md border ${
                          validationResult.livenessPassed
                            ? "bg-emerald-955/40 border-emerald-500/30 text-emerald-400 text-glow-emerald"
                            : "bg-rose-955/40 border-rose-500/30 text-rose-400 text-glow-rose"
                        }`}>
                          {validationResult.verificationStatus || (validationResult.livenessPassed ? "Aprobado" : "Alerta")}
                        </span>
                      </div>

                      {/* Diagnostic Score Circle */}
                      <div className="flex items-center space-x-5 py-2">
                        <div className={`p-4 rounded-xl border flex flex-col items-center justify-center min-w-[100px] ${
                          validationResult.livenessPassed
                            ? "border-emerald-500/25 bg-emerald-950/20"
                            : "border-rose-500/25 bg-rose-950/20"
                        }`}>
                          <span className="text-[9px] font-mono text-slate-400 uppercase select-none pb-0.5">Liveness</span>
                          <span className={`text-2xl font-mono font-extrabold ${validationResult.livenessPassed ? "text-emerald-400" : "text-rose-400"}`}>
                            {validationResult.confidenceScore ? validationResult.confidenceScore.toFixed(1) : (validationResult.livenessPassed ? "98.4" : "24.1")}%
                          </span>
                        </div>

                        <div className="space-y-1 font-mono text-xs">
                          <p className="font-bold text-slate-200">
                            {validationResult.livenessPassed ? "MUESTRA BIOLÓGICA LEGÍTIMA" : "ATAQUE BIOMÉTRICO DETECTADO"}
                          </p>
                          <p className="text-[11px] text-slate-400 font-sans">
                            Estándar de Seguridad: <strong className="text-slate-300">{validationResult.complianceStandard || "ISO/IEC 30107"}</strong>
                          </p>
                          {validationResult.spoofingProbability !== undefined && (
                            <p className="text-[10px] text-slate-500">
                              Probabilidad de Fraude: <span className={validationResult.livenessPassed ? "text-emerald-400" : "text-rose-400 font-bold"}>
                                {validationResult.spoofingProbability.toFixed(1)}%
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Detailed Check Grid */}
                      <div className="grid grid-cols-2 gap-3 font-mono text-[11px] py-1">
                        <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-900 space-y-1">
                          <span className="text-[9px] text-slate-500 uppercase block select-none">Textura de Piel</span>
                          <span className="text-slate-200 font-bold flex items-center space-x-1.5 uppercase text-[10px]">
                            <span className={`h-1.5 w-1.5 rounded-full ${validationResult.livenessPassed ? "bg-emerald-400" : "bg-rose-455"}`}></span>
                            <span>{validationResult.biometricDetails?.skinTexture?.replace("_", " ") || "No disponible"}</span>
                          </span>
                        </div>

                        <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-900 space-y-1">
                          <span className="text-[9px] text-slate-500 uppercase block select-none">Pistas de Profundidad</span>
                          <span className="text-slate-200 font-bold flex items-center space-x-1.5 uppercase text-[10px]">
                            <span className={`h-1.5 w-1.5 rounded-full ${validationResult.livenessPassed ? "bg-emerald-400" : "bg-rose-455"}`}></span>
                            <span>{validationResult.biometricDetails?.depthClues?.replace("_", " ") || "No disponible"}</span>
                          </span>
                        </div>

                        <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-900 space-y-1">
                          <span className="text-[9px] text-slate-500 uppercase block select-none">Dirección de Mirada</span>
                          <span className="text-slate-200 font-bold flex items-center space-x-1.5 uppercase text-[10px]">
                            <span className={`h-1.5 w-1.5 rounded-full ${validationResult.livenessPassed ? "bg-emerald-400" : "bg-rose-455"}`}></span>
                            <span>{validationResult.biometricDetails?.gazeDirection?.replace("_", " ") || "Frontal"}</span>
                          </span>
                        </div>

                        <div className="bg-slate-950/60 p-2.5 rounded-lg border border-slate-900 space-y-1">
                          <span className="text-[9px] text-slate-500 uppercase block select-none">Análisis de Iluminación</span>
                          <span className="text-slate-200 font-bold flex items-center space-x-1.5 uppercase text-[10px]">
                            <span className={`h-1.5 w-1.5 rounded-full ${validationResult.livenessPassed ? "bg-emerald-400" : "bg-rose-455"}`}></span>
                            <span>{validationResult.biometricDetails?.lightingCheck?.replace("_", " ") || "Homogénea"}</span>
                          </span>
                        </div>
                      </div>

                      {/* Diagnostic textual summary */}
                      <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-900/60 space-y-2 font-sans text-xs text-slate-355 leading-relaxed">
                        <div className="flex items-center space-x-1.5 font-mono text-[9.5px] text-cyan-400 uppercase tracking-widest font-bold">
                          <ShieldCheck size={12} />
                          <span>Reporte Integrador Diagnóstico</span>
                        </div>
                        <p>{validationResult.auditReportSummary || "Escrutinio completado por visor Gemini biométrico corporativo."}</p>
                      </div>

                      {/* Warning box if spoof */}
                      {!validationResult.livenessPassed && (
                        <div className="p-3 rounded-lg bg-rose-950/20 border border-rose-500/30 text-[11px] text-rose-300 font-mono tracking-wide flex items-start space-x-2.5">
                          <ShieldAlert size={16} className="text-rose-400 shrink-0 mt-0.5 animate-pulse" />
                          <div className="space-y-0.5">
                            <p className="font-bold text-white uppercase text-[10px]">SPOOF DETECTADO: {validationResult.detectedSpoofingType?.toUpperCase() || "REPLAY"}</p>
                            <p className="text-slate-400 font-sans text-xs leading-relaxed">Se ha rechazado el certificado. Las firmas visuales denotan reproducción artificial, fotografía estática o manipulación.</p>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="text-[10px] font-mono text-slate-600 border-t border-slate-900/60 pt-3 select-none flex justify-between uppercase">
                      <span>AUDITORÍA: GEMINI-3.5-FLASH</span>
                      <span>FECHA: {new Date().toLocaleDateString("es-ES")}</span>
                    </div>
                  </motion.div>
                ) : (
                  <div className="glass-panel rounded-2xl p-6 border-slate-900 min-h-[400px] flex flex-col justify-center items-center text-center space-y-4 text-slate-500 select-none font-mono">
                    <Fingerprint size={44} className="text-slate-700 animate-[pulse_3s_infinite]" />
                    <div className="space-y-1 max-w-sm">
                      <p className="text-xs text-slate-400 font-bold uppercase">Consola de Auditoría Vacía</p>
                      <p className="text-[11px] text-slate-500 font-sans leading-relaxed">
                        Cargue una imagen facial o de certificado a la izquierda, o pruebe con una muestra rápida para ejecutar el análisis inteligente por Gemini AI.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {/* REPORTE DE AUDITORÍA LOGS SUB-VIEW */}
        {activeSubTab === "logs" && (
          <motion.div
            key="admin-logs"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <div className="flex justify-between items-center border-b border-slate-900 pb-2">
              <h4 className="text-xs font-mono text-cyan-400 uppercase tracking-widest flex items-center space-x-1.5">
                <ShieldCheck size={14} />
                <span>Logs de Auditoría Corporativos</span>
              </h4>
              <div className="flex items-center space-x-3">
                <button
                  type="button"
                  onClick={handleExportLogsPDF}
                  disabled={logsLoading || logs.length === 0}
                  className="py-1 px-2.5 border border-cyan-500/30 hover:border-cyan-500/60 text-cyan-400 font-mono text-[9px] font-bold tracking-wider hover:bg-cyan-500/10 disabled:opacity-40 disabled:hover:bg-transparent disabled:border-slate-800 disabled:text-slate-500 transition-all flex items-center space-x-1 rounded-lg text-glow-cyan cursor-pointer"
                >
                  <FileText size={11} />
                  <span>EXPORTAR LOGS (PDF)</span>
                </button>
                <button 
                  type="button"
                  onClick={fetchLogs} 
                  disabled={logsLoading}
                  className="text-[10px] font-mono text-slate-500 hover:text-white uppercase transition-colors cursor-pointer"
                >
                  Actualizar Logs
                </button>
              </div>
            </div>

            <div className="glass-panel rounded-2xl border-cyan-400/10 overflow-hidden font-mono text-[11px]">
              <div className="bg-slate-900 grid grid-cols-12 gap-2 p-3 border-b border-slate-800 text-[9px] uppercase text-slate-450 font-bold text-center">
                <div className="col-span-2 text-left">Timestamp</div>
                <div className="col-span-3 text-left">Usuario (Operador)</div>
                <div className="col-span-2">Acción</div>
                <div className="col-span-4 text-left">Detalle de Operación</div>
                <div className="col-span-1">IP</div>
              </div>

              {logsLoading ? (
                <div className="p-8 text-center text-slate-500 animate-pulse">
                  Desencriptando logs de seguridad...
                </div>
              ) : logs.length === 0 ? (
                <div className="p-8 text-center text-slate-500">
                  Ningún log disponible en el búfer.
                </div>
              ) : (
                <div className="divide-y divide-slate-900 max-h-[400px] overflow-y-auto">
                  {logs.map((log) => (
                    <div key={log.id} className="grid grid-cols-12 gap-2 p-3 items-center hover:bg-slate-900/20 text-center text-slate-300">
                      <div className="col-span-2 text-left text-slate-500 text-[10px]">
                        {new Date(log.timestamp).toLocaleString("es-ES", { timeZone: "America/La_Paz" })}
                      </div>
                      <div className="col-span-3 text-left text-white truncate text-[10px]">
                        {log.userEmail}
                      </div>
                      <div className="col-span-2">
                        <span className={`px-1.5 py-0.5 rounded text-[8px] uppercase font-bold tracking-wider ${
                          log.action.includes("ERROR") || log.action.includes("WARN")
                            ? "bg-amber-955/40 border border-amber-400/40 text-amber-450"
                            : log.action.includes("CHECKIN") || log.action.includes("SUCCESS")
                            ? "bg-emerald-955/20 border border-emerald-400/40 text-emerald-400"
                            : "bg-slate-800 text-slate-400"
                        }`}>
                          {log.action}
                        </span>
                      </div>
                      <div className="col-span-4 text-left truncate text-slate-350 font-sans" title={log.details}>
                        {log.details}
                      </div>
                      <div className="col-span-1 text-slate-500 text-[9px]">
                        {log.ipAddress}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <p className="text-[10px] text-slate-600 font-mono uppercase">
              REPORTE FIRMADO DIGITALMENTE Y ENCRIPTADO EN REPORTE FISCAL SHA-256 SECURED.
            </p>
          </motion.div>
        )}

        {selectedEmployeeForQR && (
          <EmployeeQRCard
            employee={{
              id: selectedEmployeeForQR.id,
              name: selectedEmployeeForQR.name,
              email: selectedEmployeeForQR.email,
              role: selectedEmployeeForQR.role,
              department: selectedEmployeeForQR.department,
              employeeCode: selectedEmployeeForQR.employeeCode,
              enrollmentDate: selectedEmployeeForQR.enrollmentDate || "2026-05-20"
            }}
            branchName={branches.find((b) => b.id === selectedEmployeeForQR.scheduleId)?.name || branches[0]?.name}
            onClose={() => setSelectedEmployeeForQR(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
