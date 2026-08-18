"use client";

import { use } from "react";

import { AdminHospitalDetailPanel } from "@/components/admin/admin-hospital-detail-panel";

export default function AdminHospitalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const hospitalId = Number(id);

  return (
    <AdminHospitalDetailPanel
      hospitalId={Number.isFinite(hospitalId) ? hospitalId : -1}
    />
  );
}
