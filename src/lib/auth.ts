import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'

const JWT_SECRET = process.env.JWT_SECRET || 'vendorbridge-secret-key-change-in-production'
const JWT_EXPIRES_IN = '7d'

export interface JWTPayload {
  userId: string
  email: string
  role: string
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12)
}

export async function comparePassword(password: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(password, hashedPassword)
}

export function generateToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN })
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload
  } catch {
    return null
  }
}

export const ROLES = {
  ADMIN: 'admin',
  PROCUREMENT_OFFICER: 'procurement_officer',
  VENDOR: 'vendor',
  MANAGER: 'manager',
} as const

export const ROLE_LABELS: Record<string, string> = {
  admin: 'Admin',
  procurement_officer: 'Procurement Officer',
  vendor: 'Vendor',
  manager: 'Manager',
}

export const ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: ['manage_users', 'manage_vendors', 'create_rfq', 'compare_quotations', 'generate_po', 'approve_reject', 'view_analytics', 'manage_all'],
  procurement_officer: ['create_rfq', 'compare_quotations', 'generate_po', 'view_vendors'],
  vendor: ['submit_quotations', 'track_rfq_status'],
  manager: ['approve_reject', 'view_analytics', 'view_reports'],
}
