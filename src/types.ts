export enum UserRole {
  ADMIN = "ADMIN",
  SUPERVISOR = "SUPERVISOR",
  EMPLOYEE = "EMPLOYEE"
}

export enum AttendanceStatus {
  PRESENT = "PRESENT",
  LATE = "LATE",
  ABSENT = "ABSENT",
  JUSTIFIED = "JUSTIFIED"
}

export enum VerificationMethod {
  FACE = "FACE",
  QR = "QR",
  BOTH = "BOTH"
}

export interface Employee {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  employeeCode: string;
  avatarUrl?: string;
  qrToken?: string;
  qrTokenExpiry?: string;
  hasFacialRecord: boolean;
  enrollmentDate: string;
  active: boolean;
  scheduleId?: string;
}

export interface Branch {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radiusMeters: number; // For geofencing
}

export interface Schedule {
  id: string;
  name: string;
  checkInTime: string; // "HH:MM" format (e.g. "09:00")
  checkOutTime: string; // "HH:MM" format (e.g. "18:00")
  gracePeriodMinutes: number; // e.g. 15 mins late allowance
}

export interface AttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  date: string; // "YYYY-MM-DD"
  checkIn?: string; // "HH:MM:SS"
  checkOut?: string; // "HH:MM:SS"
  status: AttendanceStatus;
  verificationMethod: VerificationMethod;
  livenessPassed: boolean;
  matchScore?: number;
  deviceInfo?: string;
  branchName?: string;
  faceThumbnail?: string; // Base64
}

export interface QRToken {
  token: string;
  employeeId: string;
  createdAt: string;
  expiresAt: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  userEmail: string;
  action: string;
  details: string;
  ipAddress: string;
}

export interface SystemSettings {
  enterpriseName: string;
  gracePeriodMinutes: number;
  allowWebcamVerification: boolean;
  requireLiveness: boolean;
}
