
'use client';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { LayoutDashboard, Palmtree, Handshake } from 'lucide-react';
import HeroEditor from './components/hero-editor';
import WhyChooseUsEditor from './components/why-choose-us-editor';
import HiringSectionEditor from './components/hiring-section-editor';
import { DashboardPageHeader } from '@/components/shared/dashboard-page-header';

export default function AdminContentPage() {
  return (
    <div className="flex flex-col gap-4">
      <DashboardPageHeader
        title="Website Content Management"
        description="Edit content for various sections of the public-facing website."
      />

      <Tabs defaultValue="hero" className="flex flex-col gap-4">
        <TabsList>
          <TabsTrigger value="hero">
            <Palmtree className="mr-2 h-4 w-4" /> Hero Section
          </TabsTrigger>
          <TabsTrigger value="why-choose-us">
            <LayoutDashboard className="mr-2 h-4 w-4" /> 'Why Choose Us' Section
          </TabsTrigger>
          <TabsTrigger value="hiring-section">
            <Handshake className="mr-2 h-4 w-4" /> Hiring Section
          </TabsTrigger>
        </TabsList>
        <TabsContent value="hero">
          <HeroEditor />
        </TabsContent>
        <TabsContent value="why-choose-us">
          <WhyChooseUsEditor />
        </TabsContent>
        <TabsContent value="hiring-section">
          <HiringSectionEditor />
        </TabsContent>
      </Tabs>
    </div>
  );
}
