export enum Role {
  SUPER_ADMIN = 'Super Admin',
  ADMIN = 'Admin',
  SALES = 'Sales',
  CUSTOMER = 'Pelanggan'
}

export enum CustomerStatus {
  ACTIVE = 'Aktif',
  ISOLATED = 'Isolir'
}

export enum PaymentStatus {
  PAID = 'Lunas',
  UNPAID = 'Belum Bayar',
  VERIFYING = 'Verifikasi'
}

export enum AccountStatus {
  ACTIVE = 'Aktif',
  FROZEN = 'Dibekukan',
}

export enum ModemLightStatus {
    RED = 'Lampu Merah (Loss)',
    GREEN = 'Lampu Hijau (Normal)',
    OFF = 'Semua Lampu Mati'
}

export interface User {
  id: string; // This will be a UUID from Supabase auth
  role: Role;
  name: string;
  profilePicture?: string;
  status: AccountStatus;
}

export interface InternetPackage {
  id: string; // UUID
  name: string;
  price: number;
  createdAt: string;
}

export interface Customer {
  id: string; // UUID
  name: string;
  address: string;
  phone?: string;
  dueDate: string; // ISO string date
  packageId: string;
  salesId: string;
  housePhotoUrl?: string;
  location?: { lat: number; lng: number };
  status: CustomerStatus;
  paymentStatus: PaymentStatus;
  userId?: string; // The auth.users.id for this customer
  createdAt: string;
}

export interface IssueReport {
    id: string; // UUID
    customerId: string;
    modemVideoUrl?: string;
    modemLightStatus: ModemLightStatus;
    description: string;
    reportedAt: string; // ISO string date
}

export interface BankAccount {
    id?: string; // UUID
    bankName: string; 
    accountNumber: string; 
    accountName: string;
}
export interface IspProfile {
    id: number;
    name: string;
    logoUrl: string;
    address: string;
    contact: string;
    bankAccounts: BankAccount[];
}

export interface WhatsAppTemplate {
    id: string; // UUID
    name: string;
    template: string;
}

export interface ActivityLog {
    id: string;
    userId: string;
    userName: string;
    userRole: Role;
    action: string;
    timestamp: string; // ISO string date
}