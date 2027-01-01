import { useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Shield, Users, CheckCircle, AlertTriangle, Webhook, Rocket, Settings, Mail, Building2 } from 'lucide-react';
import AdminUserManagement from '@/components/admin/AdminUserManagement';
import AdminProfileApproval from '@/components/admin/AdminProfileApproval';
import AdminDisputes from '@/components/admin/AdminDisputes';
import AdminStats from '@/components/admin/AdminStats';
import AdminWebhookEvents from '@/components/admin/AdminWebhookEvents';
import AdminWebhookHealth from '@/components/admin/AdminWebhookHealth';
import AdminPaymentReconciliation from '@/components/admin/AdminPaymentReconciliation';
import AdminAlertHistory from '@/components/admin/AdminAlertHistory';
import AdminAlertRules from '@/components/admin/AdminAlertRules';
import AdminWebhookCharts from '@/components/admin/AdminWebhookCharts';
import WebhookTestingGuide from '@/components/admin/WebhookTestingGuide';
import RunStripeTestCheckout from '@/components/admin/RunStripeTestCheckout';
import { WebhookTestProvider } from '@/components/admin/WebhookTestContext';
import PrePublishChecklist from '@/components/admin/PrePublishChecklist';
import AdminDomainChecklist from '@/components/admin/AdminDomainChecklist';
import AdminVenueDirectory from '@/components/admin/AdminVenueDirectory';
import AdminSiteMode from '@/components/admin/AdminSiteMode';
import AdminWaitlist from '@/components/admin/AdminWaitlist';
import AdminBlockedAttempts from '@/components/admin/AdminBlockedAttempts';
import AdminWaitlistEmails from '@/components/admin/AdminWaitlistEmails';
import AdminEmailDelivery from '@/components/admin/AdminEmailDelivery';
import AdminSignupFunnel from '@/components/admin/AdminSignupFunnel';
import { BrandLockup } from '@/components/BrandLockup';
import { ThemeToggle } from '@/components/ThemeToggle';

const AdminDashboard = () => {
  const { user, userRole, isLoading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isLoading && (!user || userRole !== 'admin')) {
      navigate('/');
    }
  }, [user, userRole, isLoading, navigate]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (!user || userRole !== 'admin') {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <BrandLockup size="md" lazy={false} />
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <Shield className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-xl font-bold">Admin Dashboard</h1>
              <p className="text-sm text-muted-foreground">Manage users, profiles, and disputes</p>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <AdminStats />

        <Tabs defaultValue="approval" className="mt-8">
          <TabsList className="grid w-full grid-cols-8 lg:w-[1000px]">
            <TabsTrigger value="approval" className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4" />
              <span className="hidden sm:inline">Approvals</span>
            </TabsTrigger>
            <TabsTrigger value="users" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Users</span>
            </TabsTrigger>
            <TabsTrigger value="directory" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              <span className="hidden sm:inline">Directory</span>
            </TabsTrigger>
            <TabsTrigger value="waitlist" className="flex items-center gap-2">
              <Mail className="h-4 w-4" />
              <span className="hidden sm:inline">Waitlist</span>
            </TabsTrigger>
            <TabsTrigger value="disputes" className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              <span className="hidden sm:inline">Disputes</span>
            </TabsTrigger>
            <TabsTrigger value="webhooks" className="flex items-center gap-2">
              <Webhook className="h-4 w-4" />
              <span className="hidden sm:inline">Webhooks</span>
            </TabsTrigger>
            <TabsTrigger value="prepublish" className="flex items-center gap-2">
              <Rocket className="h-4 w-4" />
              <span className="hidden sm:inline">Pre-publish</span>
            </TabsTrigger>
            <TabsTrigger value="site" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Site</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="approval" className="mt-6">
            <AdminProfileApproval />
          </TabsContent>

          <TabsContent value="users" className="mt-6">
            <AdminUserManagement />
          </TabsContent>

          <TabsContent value="directory" className="mt-6">
            <AdminVenueDirectory />
          </TabsContent>

          <TabsContent value="waitlist" className="mt-6 space-y-6">
            <AdminWaitlist />
            <AdminSignupFunnel />
            <AdminEmailDelivery />
            <AdminWaitlistEmails />
            <AdminBlockedAttempts />
          </TabsContent>

          <TabsContent value="disputes" className="mt-6">
            <AdminDisputes />
          </TabsContent>

          <TabsContent value="webhooks" className="mt-6 space-y-6">
            <WebhookTestProvider>
              <AdminWebhookHealth />
              <AdminAlertRules />
              <AdminWebhookCharts />
              <AdminAlertHistory />
              <AdminPaymentReconciliation />
              <RunStripeTestCheckout />
              <AdminWebhookEvents />
              <WebhookTestingGuide />
            </WebhookTestProvider>
          </TabsContent>

          <TabsContent value="prepublish" className="mt-6 space-y-6">
            <PrePublishChecklist />
            <AdminDomainChecklist />
          </TabsContent>

          <TabsContent value="site" className="mt-6">
            <AdminSiteMode />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default AdminDashboard;