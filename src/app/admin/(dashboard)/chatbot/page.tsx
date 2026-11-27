"use client";

import { Suspense } from "react";
import PageTitle from "@/components/admin/shared/PageTitle";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/admin/ui/tabs";
import ChatbotOverviewTab from "./_components/ChatbotOverviewTab";
import ChatbotConfigTab from "./_components/ChatbotConfigTab";
import ChatbotHandoffsTab from "./_components/ChatbotHandoffsTab";
import NetpsPurgeTab from "./_components/NetpsPurgeTab";

export default function AdminChatbotPage() {
  return (
    <section className="space-y-6">
      <PageTitle>AI Chatbot Operations</PageTitle>

      <Tabs defaultValue="overview" className="space-y-6">
        <TabsList className="flex-wrap">
          <TabsTrigger value="overview">Overview &amp; Metrics</TabsTrigger>
          <TabsTrigger value="config">Configuration</TabsTrigger>
          <TabsTrigger value="handoffs">Customer Handoffs</TabsTrigger>
          <TabsTrigger value="purge">NetPS Compliance Purge</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <ChatbotOverviewTab />
        </TabsContent>

        <TabsContent value="config">
          <ChatbotConfigTab />
        </TabsContent>

        <TabsContent value="handoffs">
          <Suspense fallback={<div className="p-6 text-sm">Loading handoffs...</div>}>
            <ChatbotHandoffsTab />
          </Suspense>
        </TabsContent>

        <TabsContent value="purge">
          <NetpsPurgeTab />
        </TabsContent>
      </Tabs>
    </section>
  );
}
