"use client";

import Layout from "@/components/layout/Layout";
import DedicatedPlantAssistant from "@/components/chatbot/DedicatedPlantAssistant";

export default function PlantAssistantPage() {
  return (
    <Layout noBreadcrumb="d-none">
      <DedicatedPlantAssistant />
    </Layout>
  );
}
