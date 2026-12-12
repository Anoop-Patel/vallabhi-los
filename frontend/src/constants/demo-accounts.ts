import type { Role } from '@/types/enums'

/**
 * Seeded demo accounts (docs/api-contract.md §8). The backend seed creates the
 * same users, so the quick-login panel works against mocks and the real API.
 */
export const DEMO_ACCOUNTS: ReadonlyArray<{ role: Role; email: string; password: string; name: string; description: string }> = [
  { role: 'CUSTOMER', email: 'customer@example.com', password: 'Customer@123', name: 'Ravi Kumar', description: 'Has an application waiting for documents' },
  { role: 'CUSTOMER', email: 'neha@example.com', password: 'Customer@123', name: 'Neha Gupta', description: 'No open application, can apply' },
  { role: 'OPS', email: 'ops@vallabhi.in', password: 'Ops@1234', name: 'Priya Sharma', description: 'Reviews applications and documents' },
  { role: 'CREDIT', email: 'credit@vallabhi.in', password: 'Credit@123', name: 'Amit Verma', description: 'Approves or rejects applications' },
  { role: 'ADMIN', email: 'admin@vallabhi.in', password: 'Admin@123', name: 'Kavita Rao', description: 'Manages users, sees everything' },
]
