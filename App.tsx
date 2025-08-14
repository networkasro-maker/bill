import React, { useState, useEffect } from 'react';
import { User, Role, InternetPackage, ActivityLog, Customer, IspProfile, WhatsAppTemplate, AccountStatus } from './types';
import Login from './components/Login';
import Layout from './components/Layout';
import AdminDashboard from './components/dashboards/AdminDashboard';
import ManagementDashboard from './components/dashboards/SuperAdminDashboard';
import WhatsAppNotificationCenter from './components/dashboards/WhatsAppNotificationCenter';
import CustomerDashboard from './components/dashboards/CustomerDashboard';
import { supabase, fetchUserProfile } from './lib/supabaseClient';

const App: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [packages, setPackages] = useState<InternetPackage[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [ispProfile, setIspProfile] = useState<IspProfile | null>(null);
  const [waTemplates, setWaTemplates] = useState<WhatsAppTemplate[]>([]);
  
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeView, setActiveView] = useState('dashboard');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const getSession = async () => {
        const { data: { session } } = await supabase.auth.getSession();
        if (session) {
            const profile = await fetchUserProfile(session.user.id);
            setCurrentUser(profile);
        }
        // Fetch ISP profile even for login screen
        const { data: profileData } = await supabase.from('isp_profile').select('*, bank_accounts(*)').single();
        if(profileData) setIspProfile(profileData as IspProfile);

        setLoading(false);
    };
    
    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (session) {
            const profile = await fetchUserProfile(session.user.id);
            setCurrentUser(profile);
            setActiveView('dashboard');
        } else {
            setCurrentUser(null);
        }
        setLoading(false);
    });

    return () => {
        authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (currentUser) {
      fetchData();
    }
  }, [currentUser]);

  const fetchData = async () => {
    setLoading(true);
    const [packagesRes, customersRes, usersRes, logsRes, templatesRes] = await Promise.all([
        supabase.from('packages').select('*'),
        supabase.from('customers').select('*'),
        supabase.from('users').select('*'),
        supabase.from('activity_logs').select('*').limit(100).order('timestamp', { ascending: false }),
        supabase.from('whatsapp_templates').select('*')
    ]);
    
    if (packagesRes.data) setPackages(packagesRes.data as any);
    if (customersRes.data) setCustomers(customersRes.data as any);
    if (usersRes.data) setUsers(usersRes.data);
    if (logsRes.data) setActivityLogs(logsRes.data as any);
    if (templatesRes.data) setWaTemplates(templatesRes.data);
    setLoading(false);
  };
  
  const handleLogout = async () => {
    await supabase.auth.signOut();
    setCurrentUser(null);
  };
  
  const addActivityLog = async (action: string, user: User) => {
    const newLog = {
        user_id: user.id,
        user_name: user.name,
        user_role: user.role,
        action
    };
    const { data, error } = await supabase.from('activity_logs').insert(newLog).select().single();
    if (data) {
        setActivityLogs(prevLogs => [data as ActivityLog, ...prevLogs]);
    }
    if (error) {
        console.error("Error adding activity log:", error);
    }
  };

  const handlePasswordUpdate = async (userId: string, newPass: string): Promise<{ success: boolean; message: string }> => {
    const { error } = await supabase.auth.updateUser({ password: newPass });

    if (error) {
        return { success: false, message: `Gagal memperbarui: ${error.message}` };
    }
    
    const user = users.find(u => u.id === userId);
    if(user) addActivityLog('Mengubah password.', user);
    
    return { success: true, message: 'Password berhasil diperbarui!' };
  };

  const renderContent = () => {
    if (!currentUser) return null;

    const managementViews = ['users', 'packages', 'logs', 'settings'];

    if ((currentUser.role === Role.SUPER_ADMIN || currentUser.role === Role.ADMIN) && managementViews.includes(activeView)) {
        if (currentUser.role === Role.ADMIN && activeView === 'settings') {
            return <div className="text-white p-6 bg-slate-800 rounded-lg">Akses ditolak. Hanya Super Admin yang dapat mengakses halaman ini.</div>;
        }
        return <ManagementDashboard
            user={currentUser}
            users={users}
            setUsers={setUsers}
            packages={packages}
            setPackages={setPackages}
            activityLogs={activityLogs}
            addActivityLog={addActivityLog}
            ispProfile={ispProfile!}
            setIspProfile={setIspProfile}
            waTemplates={waTemplates}
            setWaTemplates={setWaTemplates}
            activeView={activeView}
        />;
    }
    
    if ((currentUser.role === Role.SUPER_ADMIN || currentUser.role === Role.ADMIN) && activeView === 'whatsapp') {
      return <WhatsAppNotificationCenter 
        user={currentUser} 
        customers={customers} 
        packages={packages}
        waTemplates={waTemplates}
        addActivityLog={addActivityLog}
      />
    }

    switch (currentUser.role) {
      case Role.SUPER_ADMIN:
      case Role.ADMIN:
      case Role.SALES:
        return <AdminDashboard 
                    user={currentUser} 
                    packages={packages} 
                    addActivityLog={addActivityLog}
                    customers={customers}
                    setCustomers={setCustomers}
                    users={users}
                    setUsers={setUsers}
                    ispProfile={ispProfile!}
                    activeView={activeView}
                />;
      case Role.CUSTOMER:
        const customerDetails = customers.find(c => c.userId === currentUser.id);
        return <CustomerDashboard 
                    user={currentUser} 
                    customer={customerDetails}
                    packages={packages} 
                    activeView={activeView}
                />;
      default:
        return <div>Anda tidak memiliki akses ke dasbor ini.</div>;
    }
  };

  if (loading && !ispProfile) { // Show global loading only if ISP Profile isn't even loaded for the login screen
    return <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center"><div className="w-16 h-16 border-4 border-dashed rounded-full animate-spin border-blue-500"></div></div>
  }

  if (!currentUser) {
    return <Login onLogin={() => {}} ispProfile={ispProfile} />;
  }

  // If we are logged in but still loading data, show the layout with a loading spinner inside
  if(loading || !ispProfile) {
    return (
       <Layout 
        user={currentUser} 
        onLogout={handleLogout} 
        onPasswordUpdate={handlePasswordUpdate} 
        ispProfile={ispProfile!} // Can be null here, but layout handles it
        activeView={activeView}
        setActiveView={setActiveView}
      >
        <div className="w-16 h-16 border-4 border-dashed rounded-full animate-spin border-blue-500 mx-auto mt-20"></div>
      </Layout>
    )
  }

  return (
    <Layout 
      user={currentUser} 
      onLogout={handleLogout} 
      onPasswordUpdate={handlePasswordUpdate} 
      ispProfile={ispProfile!}
      activeView={activeView}
      setActiveView={setActiveView}
    >
        {renderContent()}
    </Layout>
  );
};

export default App;