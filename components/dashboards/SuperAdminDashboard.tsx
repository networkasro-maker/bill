import React, { useState, useRef, useEffect } from 'react';
import { User, Role, InternetPackage, IspProfile, WhatsAppTemplate, AccountStatus, ActivityLog, BankAccount } from '../../types';
import Modal from '../Modal';
import { UploadIcon, DownloadIcon, PencilIcon, TrashIcon, PlusCircleIcon } from '../icons';
import { supabase } from '../../lib/supabaseClient';

declare var XLSX: any;

interface ManagementDashboardProps {
  user: User;
  activeView?: string;
  users: User[];
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  packages: InternetPackage[];
  setPackages: React.Dispatch<React.SetStateAction<InternetPackage[]>>;
  activityLogs: ActivityLog[];
  addActivityLog: (action: string, user: User) => void;
  ispProfile: IspProfile;
  setIspProfile: React.Dispatch<React.SetStateAction<IspProfile | null>>;
  waTemplates: WhatsAppTemplate[];
  setWaTemplates: React.Dispatch<React.SetStateAction<WhatsAppTemplate[]>>;
}

const ManagementDashboard: React.FC<ManagementDashboardProps> = ({ 
  user, activeView, users, setUsers, packages, setPackages, activityLogs, addActivityLog,
  ispProfile, setIspProfile, waTemplates, setWaTemplates
}) => {
  
  const [isUserModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [userFormData, setUserFormData] = useState<{ name: string; email: string; password?: string; role: Role }>({ name: '', email: '', role: Role.SALES });
  
  const [isPackageModalOpen, setPackageModalOpen] = useState(false);
  const [editingPackage, setEditingPackage] = useState<InternetPackage | null>(null);

  const [profileForm, setProfileForm] = useState(ispProfile);
  useEffect(() => { setProfileForm(ispProfile) }, [ispProfile]);
  
  const [isBankAccountModalOpen, setBankAccountModalOpen] = useState(false);
  const [editingBankAccount, setEditingBankAccount] = useState<{ bank: BankAccount; index: number } | null>(null);
  const [bankAccountFormData, setBankAccountFormData] = useState<Omit<BankAccount, 'id'>>({ bankName: '', accountNumber: '', accountName: '' });
  
  const [isWaTemplateModalOpen, setWaTemplateModalOpen] = useState(false);
  const [editingWaTemplate, setEditingWaTemplate] = useState<WhatsAppTemplate | null>(null);
  const [waTemplateFormData, setWaTemplateFormData] = useState<Omit<WhatsAppTemplate, 'id'>>({ name: '', template: '' });

  const handleToggleUserStatus = async (targetUser: User) => {
    if (user.role === Role.ADMIN && targetUser.role === Role.ADMIN) {
        alert("Aksi tidak diizinkan.");
        return;
    }
    const newStatus = targetUser.status === AccountStatus.ACTIVE ? AccountStatus.FROZEN : AccountStatus.ACTIVE;
    const { data, error } = await supabase.from('users').update({ status: newStatus }).eq('id', targetUser.id).select().single();

    if (error) {
        alert(`Gagal memperbarui status: ${error.message}`);
        return;
    }
    if (data) {
        setUsers(users.map(u => (u.id === targetUser.id ? data as User : u)));
        const actionLog = `${newStatus === AccountStatus.FROZEN ? 'Membekukan' : 'Mengaktifkan'} pengguna: ${targetUser.name}`;
        addActivityLog(actionLog, user);
    }
  };
  
  const openAddUserModal = () => {
    setEditingUser(null);
    const defaultRole = user.role === Role.SUPER_ADMIN ? Role.ADMIN : Role.SALES;
    setUserFormData({ name: '', email: '', password: '', role: defaultRole });
    setUserModalOpen(true);
  };

  const openEditUserModal = async (userToEdit: User) => {
    setEditingUser(userToEdit);
    // Fetch the email from the auth schema for the user
    // This is an admin action and should ideally be a Supabase function for security.
    // We will simulate this by assuming the username is the email for now.
    // In a real app, you'd have a secure way to get this.
    setUserFormData({ ...userToEdit, email: `Email for ${userToEdit.name}` }); // Placeholder
    setUserModalOpen(true);
  };
  
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingUser) { // Editing existing user
        if (!userFormData.name || !userFormData.role) {
            alert("Nama dan role wajib diisi.");
            return;
        }
        if (user.role === Role.ADMIN && editingUser.role === Role.ADMIN) {
          alert("Admin tidak dapat mengedit data Admin lain.");
          return;
        }
        const { data, error } = await supabase.from('users').update({ name: userFormData.name, role: userFormData.role }).eq('id', editingUser.id).select().single();

        if (error) { alert(`Gagal memperbarui pengguna: ${error.message}`); return; }
        if (data) {
            setUsers(users.map(u => (u.id === editingUser.id ? data as User : u)));
            addActivityLog(`Memperbarui pengguna: ${userFormData.name}`, user);
        }

    } else { // Adding new user
        if (!userFormData.name || !userFormData.email || !userFormData.password) {
            alert("Nama, email, dan password wajib diisi untuk pengguna baru.");
            return;
        }
        // 1. Create auth user
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email: userFormData.email,
            password: userFormData.password
        });
        if (authError) { alert(`Gagal mendaftarkan pengguna: ${authError.message}`); return; }
        if (!authData.user) { alert('Gagal mendaftarkan pengguna, tidak ada user yang dikembalikan.'); return; }
        
        // 2. Create profile in 'users' table
        const profileToInsert = {
            id: authData.user.id,
            name: userFormData.name,
            role: userFormData.role,
            status: AccountStatus.ACTIVE,
        };
        const { data: profileData, error: profileError } = await supabase.from('users').insert(profileToInsert).select().single();

        if (profileError) { alert(`Gagal menyimpan profil pengguna: ${profileError.message}`); return; }
        if (profileData) {
            setUsers([...users, profileData as User]);
            addActivityLog(`Menambahkan pengguna baru: ${userFormData.name}`, user);
        }
    }
    setUserModalOpen(false);
  };

  const handleSavePackage = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const name = formData.get('name') as string;
    const price = Number(formData.get('price'));

    if (!name || isNaN(price) || price <= 0) {
        alert("Nama dan harga paket valid wajib diisi.");
        return;
    }

    if (editingPackage) {
        const { data, error } = await supabase.from('packages').update({ name, price }).eq('id', editingPackage.id).select().single();
        if (error) { alert(`Gagal: ${error.message}`); return; }
        if (data) {
            setPackages(packages.map(p => (p.id === editingPackage.id ? data as InternetPackage : p)));
            addActivityLog(`Memperbarui paket: ${name}`, user);
        }
    } else {
        const { data, error } = await supabase.from('packages').insert({ name, price }).select().single();
        if (error) { alert(`Gagal: ${error.message}`); return; }
        if (data) {
            setPackages([...packages, data as InternetPackage]);
            addActivityLog(`Menambahkan paket baru: ${name}`, user);
        }
    }
    setPackageModalOpen(false);
    setEditingPackage(null);
  };

   const handleDeletePackage = async (packageId: string) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus paket ini?")) {
        const { error } = await supabase.from('packages').delete().eq('id', packageId);
        if(error) { alert(`Gagal menghapus: ${error.message}`); return; }
        
        setPackages(packages.filter(p => p.id !== packageId));
        addActivityLog(`Menghapus paket ID: ${packageId.substring(0,8)}`, user);
    }
  };

  const handleSaveIspProfile = async (e: React.FormEvent) => {
      e.preventDefault();
      const { bankAccounts, ...profileData } = profileForm;
      const { error } = await supabase.from('isp_profile').update(profileData).eq('id', profileForm.id);
      if(error) { alert(`Gagal menyimpan: ${error.message}`); return; }
      setIspProfile(profileForm);
      addActivityLog('Memperbarui profil ISP', user); 
      alert("Profil ISP berhasil disimpan!");
  };

  const handleSaveBankAccount = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!bankAccountFormData.bankName || !bankAccountFormData.accountNumber || !bankAccountFormData.accountName) {
          alert("Semua field rekening bank wajib diisi.");
          return;
      }
      
      const newBankAccounts = [...(ispProfile?.bankAccounts || [])];
      if (editingBankAccount) { // Update
          const bankToUpdate = { ...editingBankAccount.bank, ...bankAccountFormData };
          const { error } = await supabase.from('bank_accounts').update({ bank_name: bankToUpdate.bankName, account_number: bankToUpdate.accountNumber, account_name: bankToUpdate.accountName }).eq('id', bankToUpdate.id!);
          if(error) { alert(`Gagal: ${error.message}`); return; }
          newBankAccounts[editingBankAccount.index] = bankToUpdate;
      } else { // Insert
          const { data, error } = await supabase.from('bank_accounts').insert({ bank_name: bankAccountFormData.bankName, account_number: bankAccountFormData.accountNumber, account_name: bankAccountFormData.accountName, profile_id: ispProfile.id }).select().single();
          if(error) { alert(`Gagal: ${error.message}`); return; }
          if(data) newBankAccounts.push(data as BankAccount);
      }
      setIspProfile({...ispProfile, bankAccounts: newBankAccounts } as IspProfile);
      setBankAccountModalOpen(false);
  };

  const handleDeleteBankAccount = async (bankId: string, index: number) => {
      if (window.confirm("Anda yakin ingin menghapus rekening bank ini?")) {
          const { error } = await supabase.from('bank_accounts').delete().eq('id', bankId);
          if (error) { alert(`Gagal menghapus: ${error.message}`); return; }
          const newBankAccounts = ispProfile.bankAccounts.filter((_, i) => i !== index);
          setIspProfile({...ispProfile, bankAccounts: newBankAccounts });
      }
  };

  // ... other functions ...

  return (
    <div className="space-y-6">
      {/* ... renderContent will call the right component ... */}
      <h1 className="text-3xl font-bold text-white">Super Admin Dashboard</h1>
       <div className="bg-slate-800 rounded-lg p-6">
        <h2 className="text-2xl font-bold text-white mb-4">Kelola Pengguna</h2>
        <div className="flex justify-end mb-4">
             <button onClick={openAddUserModal} className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg">
                Tambah Akun
            </button>
        </div>
        <div className="overflow-x-auto">
              <table className="w-full text-sm text-left text-slate-300">
                <thead className="text-xs text-slate-400 uppercase bg-slate-700/50">
                  <tr>
                    <th scope="col" className="px-6 py-3">Nama</th>
                    <th scope="col" className="px-6 py-3">Role</th>
                    <th scope="col" className="px-6 py-3">Status</th>
                    <th scope="col" className="px-6 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {users.filter(u => u.role !== Role.CUSTOMER).map(u => (
                        <tr key={u.id} className="bg-slate-800 border-b border-slate-700 hover:bg-slate-700/50">
                          <td className="px-6 py-4 font-medium text-white">{u.name}</td>
                          <td className="px-6 py-4">{u.role}</td>
                          <td className="px-6 py-4">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${u.status === AccountStatus.ACTIVE ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                              {u.status}
                            </span>
                          </td>
                          <td className="px-6 py-4 text-right space-x-4">
                            <button onClick={() => openEditUserModal(u)} className="font-medium text-blue-400 hover:underline">Edit</button>
                            <button onClick={() => handleToggleUserStatus(u)} className={`font-medium ${u.status === AccountStatus.ACTIVE ? 'text-red-500 hover:underline' : 'text-green-500 hover:underline'}`}>
                                {u.status === AccountStatus.ACTIVE ? 'Bekukan' : 'Aktifkan'}
                            </button>
                          </td>
                        </tr>
                  ))}
                </tbody>
              </table>
        </div>
       </div>

       {/* Other management sections */}

      <Modal isOpen={isUserModalOpen} onClose={() => { setUserModalOpen(false); setEditingUser(null); }} title={editingUser ? 'Edit Pengguna' : 'Tambah Akun Baru'}>
         <form onSubmit={handleSaveUser} className="space-y-4">
            <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Nama Lengkap</label>
                <input type="text" value={userFormData.name} onChange={e => setUserFormData({...userFormData, name: e.target.value})} className="w-full bg-slate-700 border border-slate-600 rounded-lg p-2 text-white" required />
            </div>
            <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Email (untuk login)</label>
                <input type="email" value={userFormData.email} onChange={e => setUserFormData({...userFormData, email: e.target.value})} className="w-full bg-slate-700 border border-slate-600 rounded-lg p-2 text-white" required disabled={!!editingUser} />
            </div>
            {!editingUser && <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Password</label>
                <input type="password" value={userFormData.password || ''} onChange={e => setUserFormData({...userFormData, password: e.target.value})} className="w-full bg-slate-700 border border-slate-600 rounded-lg p-2 text-white" required={!editingUser}/>
            </div>}
             <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Role</label>
                <select value={userFormData.role} onChange={e => setUserFormData({...userFormData, role: e.target.value as Role})} className="w-full bg-slate-700 border border-slate-600 rounded-lg p-2 text-white">
                    {user.role === Role.SUPER_ADMIN && <option value={Role.ADMIN}>Admin</option>}
                    <option value={Role.SALES}>Sales</option>
                </select>
            </div>
            <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setUserModalOpen(false)} className="bg-slate-600 text-white font-bold py-2 px-4 rounded-lg">Batal</button>
                <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg">Simpan</button>
            </div>
        </form>
      </Modal>

      <Modal isOpen={isPackageModalOpen} onClose={() => setPackageModalOpen(false)} title={editingPackage ? "Edit Paket Internet" : "Tambah Paket Baru"}>
         <form onSubmit={handleSavePackage} className="space-y-4">
            <div>
                <label htmlFor="name" className="block text-sm font-medium text-slate-300 mb-1">Nama Paket</label>
                <input type="text" name="name" id="name" defaultValue={editingPackage?.name || ''} className="w-full bg-slate-700 border border-slate-600 rounded-lg p-2 text-white" required />
            </div>
            <div>
                <label htmlFor="price" className="block text-sm font-medium text-slate-300 mb-1">Harga (Rp)</label>
                <input type="number" name="price" id="price" defaultValue={editingPackage?.price || ''} className="w-full bg-slate-700 border border-slate-600 rounded-lg p-2 text-white" required />
            </div>
            <div className="pt-4 flex justify-end gap-3">
                <button type="button" onClick={() => setPackageModalOpen(false)} className="bg-slate-600 text-white font-bold py-2 px-4 rounded-lg">Batal</button>
                <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg">Simpan</button>
            </div>
        </form>
      </Modal>

    </div>
  );
};

export default ManagementDashboard;